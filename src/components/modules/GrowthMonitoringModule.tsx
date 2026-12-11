import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Ruler, WifiOff, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useData } from '../../contexts/DataContext.tsx';
import {
  calculateAgeInDays,
  computeGrowthIndicators,
  evaluateDeterministicAlerts,
  formatAgeDisplay,
} from '../../utils/whoGrowthStandards.ts';
import {
  OFFLINE_GROWTH_QUEUE_KEY,
  createNutritionAlert,
  makeSafeId,
  saveGrowthRecord,
} from '../../services/firestoreService.ts';
import { GrowthCharts } from '../charts/GrowthCharts.tsx';
import type { GrowthRecord, MeasurementMethod, MeasurementSource, NutritionAlert } from '../../types/index.ts';

const OFFLINE_QUEUE_KEY = OFFLINE_GROWTH_QUEUE_KEY;

export function GrowthMonitoringModule({ readOnly = false }: { readOnly?: boolean }) {
  const { firebaseUser, profile, isSandboxMode } = useAuth();
  const {
    childrenList,
    growthRecords,
    setLocalGrowthRecords,
    setLocalAlerts,
    refreshData,
  } = useData();

  const [selectedChildId, setSelectedChildId] = useState(childrenList[0]?.childId || '');
  const activeChild = useMemo(
    () => childrenList.find((c) => c.childId === selectedChildId) || childrenList[0] || null,
    [childrenList, selectedChildId],
  );

  const [measurementDate, setMeasurementDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [method, setMethod] = useState<MeasurementMethod>('standing_height');
  const [source, setSource] = useState<MeasurementSource>('anganwadi_centre');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<Array<Omit<GrowthRecord, 'createdAt'>>>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const childRecords = useMemo(() => {
    if (!activeChild) return [];
    return growthRecords
      .filter((r) => r.childId === activeChild.childId)
      .sort((a, b) => b.measurementDate.localeCompare(a.measurementDate));
  }, [growthRecords, activeChild]);

  const handleRecordGrowth = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!activeChild) {
      setFeedback({ type: 'err', text: 'Select a child first.' });
      return;
    }

    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!Number.isFinite(h) || h < 35 || h > 160 || !Number.isFinite(w) || w < 1 || w > 60) {
      setFeedback({
        type: 'err',
        text: 'Measurement validation: Height must be 35–160 cm and weight 1–60 kg.',
      });
      return;
    }

    const duplicate = childRecords.some((r) => r.measurementDate === measurementDate);
    if (duplicate) {
      setFeedback({
        type: 'err',
        text: `Duplicate measurement detected for ${activeChild.name} on ${measurementDate}. Choose a different date or review existing history.`,
      });
      return;
    }

    const ageInDays = calculateAgeInDays(activeChild.dateOfBirth, measurementDate);
    const { referenceStandard, calculatedIndicators } = computeGrowthIndicators({
      sex: activeChild.sex,
      ageInDays,
      heightCm: h,
      weightKg: w,
    });

    const uid = firebaseUser?.uid || 'demo_worker_lakshmi';
    const recordId = makeSafeId('gr');
    const newRecord: Omit<GrowthRecord, 'createdAt'> = {
      recordId,
      childId: activeChild.childId,
      centreId: activeChild.centreId,
      parentId: activeChild.parentId || '',
      workerIds: activeChild.workerIds || [uid],
      measurementDate,
      ageInDays,
      heightCm: h,
      weightKg: w,
      measurementMethod: method,
      measurementSource: source,
      recordedBy: uid,
      referenceStandard,
      calculatedIndicators,
      isDemo: isSandboxMode,
    };

    // Offline-friendly capture if browser is offline
    if (!isSandboxMode && typeof navigator !== 'undefined' && !navigator.onLine) {
      const updated = [newRecord, ...offlineQueue];
      setOfflineQueue(updated);
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(updated));
      setFeedback({
        type: 'ok',
        text: 'Device offline: Measurement saved locally in offline queue and ready to sync when online.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const alertCandidates = evaluateDeterministicAlerts(newRecord, childRecords);

      if (isSandboxMode) {
        setLocalGrowthRecords((prev) => [newRecord as GrowthRecord, ...prev]);
        if (alertCandidates.length > 0) {
          const createdAlerts: NutritionAlert[] = alertCandidates.map((cand) => ({
            alertId: makeSafeId('al'),
            childId: activeChild.childId,
            childName: activeChild.name,
            centreId: activeChild.centreId,
            parentId: activeChild.parentId || '',
            workerIds: activeChild.workerIds || [uid],
            alertType: cand.alertType,
            severity: cand.severity,
            reason: cand.reason,
            measurementReference: cand.measurementReference,
            suggestedNextAction: cand.suggestedNextAction,
            status: 'new',
            assignedWorker: uid,
            isDemo: true,
          }));
          setLocalAlerts((prev) => [...createdAlerts, ...prev]);
        }
      } else {
        await saveGrowthRecord(newRecord, profile?.role || 'worker');
        for (const cand of alertCandidates) {
          await createNutritionAlert(
            {
              alertId: makeSafeId('al'),
              childId: activeChild.childId,
              childName: activeChild.name,
              centreId: activeChild.centreId,
              parentId: activeChild.parentId || '',
              workerIds: activeChild.workerIds || [uid],
              alertType: cand.alertType,
              severity: cand.severity,
              reason: cand.reason,
              measurementReference: cand.measurementReference,
              suggestedNextAction: cand.suggestedNextAction,
              status: 'new',
              assignedWorker: uid,
              isDemo: false,
            },
            uid,
            profile?.role || 'worker',
          );
        }
        await refreshData();
      }

      setFeedback({
        type: 'ok',
        text:
          alertCandidates.length > 0
            ? `Measurement saved. ${alertCandidates.length} deterministic screening flag(s) generated for review.`
            : 'Measurement saved and evaluated against WHO Child Growth Standards.',
      });
      setHeightCm('');
      setWeightKg('');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save growth record.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const syncOfflineQueue = async () => {
    if (offlineQueue.length === 0 || isSandboxMode) return;
    setSubmitting(true);
    try {
      for (const rec of offlineQueue) {
        await saveGrowthRecord(rec, profile?.role || 'worker');
      }
      setOfflineQueue([]);
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
      await refreshData();
      setFeedback({ type: 'ok', text: 'All offline measurements synced to Firestore.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to sync offline queue.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Child Growth Monitoring</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            WHO Child Growth Standards (0–60 months) Z-score screening. BMI alone is never used to diagnose malnutrition.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={() => void syncOfflineQueue()}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium bg-amber-100 text-amber-900 rounded-lg hover:bg-amber-200"
            >
              <WifiOff className="w-3.5 h-3.5" />
              Sync {offlineQueue.length} Offline Record(s)
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
          <select
            value={activeChild?.childId || ''}
            onChange={(e) => setSelectedChildId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-medium"
          >
            {childrenList.map((c) => (
              <option key={c.childId} value={c.childId}>
                {c.name} ({formatAgeDisplay(calculateAgeInDays(c.dateOfBirth))})
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-sm ${
            feedback.type === 'ok'
              ? 'bg-[#DDF5E7] border-[#228B5A]/30 text-[#176B45]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!activeChild ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
          No children available in your scope. Register a child first to monitor growth.
        </div>
      ) : (
        <>
          {!readOnly && (
            <form
              onSubmit={(e) => void handleRecordGrowth(e)}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Ruler className="w-4 h-4 text-[#176B45]" />
                Log New Anthropometric Measurement for {activeChild.name}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Measurement Date
                  </label>
                  <input
                    type="date"
                    required
                    max={new Date().toISOString().split('T')[0]}
                    value={measurementDate}
                    onChange={(e) => setMeasurementDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Height / Length (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="35"
                    max="160"
                    required
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="e.g., 88.5"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="1"
                    max="60"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="e.g., 11.8"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Method
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as MeasurementMethod)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="standing_height">Standing Height (&ge;2y)</option>
                    <option value="recumbent_length">Recumbent Length (&lt;2y)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Source
                  </label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as MeasurementSource)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="anganwadi_centre">Anganwadi Centre</option>
                    <option value="home_visit">Home Visit</option>
                    <option value="phc_referral">PHC Referral</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 pt-1">
                <p className="text-xs text-slate-500">
                  Age on date: {formatAgeDisplay(calculateAgeInDays(activeChild.dateOfBirth, measurementDate))} (
                  {calculateAgeInDays(activeChild.dateOfBirth, measurementDate)} days)
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#176B45] rounded-lg hover:bg-[#228B5A] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Measurement'}
                </button>
              </div>
            </form>
          )}

          {/* Growth Charts */}
          <GrowthCharts sex={activeChild.sex} records={childRecords} />

          {/* Measurement History Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Activity className="w-4 h-4 text-[#176B45]" />
                Measurement & Z-Score History
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {childRecords.length} record(s)
              </span>
            </div>
            {childRecords.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No measurements recorded for this child yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Date & Age</th>
                      <th className="py-3 px-4">Height / Weight</th>
                      <th className="py-3 px-4">WFA / HFA / WFH Z-Scores</th>
                      <th className="py-3 px-4">Screening Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {childRecords.map((r) => {
                      const ind = r.calculatedIndicators;
                      return (
                        <tr key={r.recordId}>
                          <td className="py-3 px-4 tabular-nums">
                            <p className="font-medium text-slate-900">{r.measurementDate}</p>
                            <p className="text-xs text-slate-500">
                              {formatAgeDisplay(r.ageInDays)} ({r.ageInDays}d)
                            </p>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <p className="font-medium text-slate-900">
                              {r.heightCm} cm · {r.weightKg} kg
                            </p>
                            <p className="text-xs text-slate-500 capitalize">
                              {r.measurementMethod.replace('_', ' ')}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs">
                            {ind.hasUnderFiveStandard ? (
                              <div className="space-y-0.5">
                                <p>WFA: {ind.wfaZ} ({ind.wfaCategory})</p>
                                <p>HFA: {ind.hfaZ} ({ind.hfaCategory})</p>
                                <p>WFH: {ind.wfhZ ?? 'N/A'} ({ind.wfhCategory})</p>
                              </div>
                            ) : (
                              <p className="text-amber-800">{r.referenceStandard}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {ind.screeningFlag === 'none' ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[#176B45]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Within WHO Band
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {ind.screeningFlag === 'reference_unavailable'
                                  ? '5+ Std Required'
                                  : 'Screening Flag (Non-Diagnostic)'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
