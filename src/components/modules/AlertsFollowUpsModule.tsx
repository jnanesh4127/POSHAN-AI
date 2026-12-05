import React, { useState } from 'react';
import { AlertTriangle, CalendarPlus, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useData } from '../../contexts/DataContext.tsx';
import {
  makeSafeId,
  saveFollowUp,
  updateNutritionAlertStatus,
} from '../../services/firestoreService.ts';
import type { AlertStatus, FollowUpActionType, FollowUpRecord, FollowUpStatus } from '../../types/index.ts';

export function AlertsFollowUpsModule({ mode = 'alerts' }: { mode?: 'alerts' | 'follow_ups' }) {
  const { firebaseUser, profile, isSandboxMode } = useAuth();
  const { alerts, followUps, childrenList, setLocalAlerts, setLocalFollowUps, refreshData } =
    useData();

  const [statusFilter, setStatusFilter] = useState<'all' | AlertStatus>('all');
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [fuForm, setFuForm] = useState({
    childId: childrenList[0]?.childId || '',
    alertId: '',
    scheduledDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    actionType: 'home_visit' as FollowUpActionType,
    notes: '',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredAlerts = alerts.filter((a) =>
    statusFilter === 'all' ? true : a.status === statusFilter,
  );

  const handleAlertStatusChange = async (alertId: string, nextStatus: AlertStatus) => {
    const uid = firebaseUser?.uid || 'demo_worker_lakshmi';
    setLocalAlerts((prev) =>
      prev.map((a) => (a.alertId === alertId ? { ...a, status: nextStatus } : a)),
    );
    if (!isSandboxMode) {
      await updateNutritionAlertStatus(alertId, { status: nextStatus }, uid, profile?.role || 'worker');
      await refreshData();
    }
    setFeedback(`Updated screening alert status to "${nextStatus.replace('_', ' ')}".`);
  };

  const handleCreateFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const child = childrenList.find((c) => c.childId === fuForm.childId) || childrenList[0];
    if (!child) return;

    const uid = firebaseUser?.uid || 'demo_worker_lakshmi';
    const followUp: Omit<FollowUpRecord, 'createdAt' | 'updatedAt'> = {
      followUpId: makeSafeId('fu'),
      childId: child.childId,
      childName: child.name,
      centreId: child.centreId,
      parentId: child.parentId || '',
      workerIds: child.workerIds || [uid],
      alertId: fuForm.alertId || '',
      scheduledDate: fuForm.scheduledDate,
      assignedWorker: uid,
      actionType: fuForm.actionType,
      notes: fuForm.notes.trim(),
      outcome: '',
      status: 'scheduled',
      isDemo: isSandboxMode,
    };

    if (isSandboxMode) {
      setLocalFollowUps((prev) => [followUp as FollowUpRecord, ...prev]);
    } else {
      await saveFollowUp(followUp, true, uid, profile?.role || 'worker');
      await refreshData();
    }

    if (fuForm.alertId) {
      await handleAlertStatusChange(fuForm.alertId, 'follow_up_scheduled');
    }

    setShowFollowUpModal(false);
    setFuForm({ ...fuForm, alertId: '', notes: '' });
    setFeedback(`Scheduled ${followUp.actionType.replace('_', ' ')} for ${child.name}.`);
  };

  const handleFollowUpStatus = async (fu: FollowUpRecord, nextStatus: FollowUpStatus) => {
    const uid = firebaseUser?.uid || 'demo_worker_lakshmi';
    const updated: Omit<FollowUpRecord, 'createdAt' | 'updatedAt'> = {
      ...fu,
      status: nextStatus,
      outcome: nextStatus === 'completed' ? 'Completed by Anganwadi worker' : fu.outcome || '',
    };
    setLocalFollowUps((prev) =>
      prev.map((item) => (item.followUpId === fu.followUpId ? { ...item, status: nextStatus } : item)),
    );
    if (!isSandboxMode) {
      await saveFollowUp(updated, false, uid, profile?.role || 'worker');
      await refreshData();
    }
    setFeedback(`Follow-up marked ${nextStatus}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {mode === 'alerts' ? 'Malnutrition Screening Alerts' : 'Follow-Up Appointments & Visits'}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Deterministic WHO growth screening flags. Every alert is a screening flag, not a medical diagnosis—refer concerning findings to a PHC/ANM professional.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowFollowUpModal((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A]"
        >
          <CalendarPlus className="w-4 h-4" />
          Schedule Follow-Up
        </button>
      </div>

      {feedback && (
        <div className="p-3 bg-[#DDF5E7] border border-[#228B5A]/30 rounded-xl text-sm text-[#176B45]">
          {feedback}
        </div>
      )}

      {showFollowUpModal && (
        <form
          onSubmit={(e) => void handleCreateFollowUp(e)}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <select
            value={fuForm.childId}
            onChange={(e) => setFuForm({ ...fuForm, childId: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {childrenList.map((c) => (
              <option key={c.childId} value={c.childId}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            required
            value={fuForm.scheduledDate}
            onChange={(e) => setFuForm({ ...fuForm, scheduledDate: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={fuForm.actionType}
            onChange={(e) => setFuForm({ ...fuForm, actionType: e.target.value as FollowUpActionType })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="home_visit">Home Visit</option>
            <option value="reweighing">Re-weighing Check</option>
            <option value="phc_referral">PHC / Doctor Referral</option>
            <option value="parent_counselling">Parent Counselling</option>
          </select>
          <input
            type="text"
            placeholder="Follow-up notes"
            value={fuForm.notes}
            onChange={(e) => setFuForm({ ...fuForm, notes: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="md:col-span-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowFollowUpModal(false)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs bg-[#176B45] text-white font-medium rounded-lg"
            >
              Save Follow-Up
            </button>
          </div>
        </form>
      )}

      {mode === 'alerts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(['all', 'new', 'reviewed', 'referred', 'follow_up_scheduled', 'resolved'] as const).map(
              (s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize ${
                    statusFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {s.replace('_', ' ')}
                </button>
              ),
            )}
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
              No alerts in this filter category.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAlerts.map((alert) => (
                <div
                  key={alert.alertId}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <AlertTriangle
                        className={`w-4 h-4 ${
                          alert.severity === 'high' ? 'text-red-600' : 'text-amber-600'
                        }`}
                      />
                      <span>{alert.childName}</span>
                      <span className="text-xs font-medium text-slate-500 capitalize">
                        · {alert.alertType.replace('_', ' ')} ({alert.severity} screening flag)
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">{alert.reason}</p>
                    {alert.measurementReference && (
                      <p className="text-xs font-mono-tabular text-slate-500">
                        Measurement: {alert.measurementReference}
                      </p>
                    )}
                    {alert.suggestedNextAction && (
                      <p className="text-xs text-[#176B45] font-medium">
                        Next Action: {alert.suggestedNextAction}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={alert.status}
                      disabled={alert.status === 'resolved' && profile?.role !== 'admin'}
                      onChange={(e) =>
                        void handleAlertStatusChange(alert.alertId, e.target.value as AlertStatus)
                      }
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="new">New</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="referred">Referred to PHC</option>
                      <option value="follow_up_scheduled">Follow-Up Scheduled</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Follow-up Records Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ClipboardCheck className="w-4 h-4 text-[#176B45]" />
          Follow-Up Schedule & Outcomes
        </div>
        {followUps.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No follow-ups scheduled yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {followUps.map((fu) => (
              <div
                key={fu.followUpId}
                className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {fu.childName} · <span className="capitalize">{fu.actionType.replace('_', ' ')}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Scheduled: {fu.scheduledDate} · Status: {fu.status}
                    {fu.notes ? ` · ${fu.notes}` : ''}
                  </p>
                </div>
                {fu.status !== 'completed' ? (
                  <button
                    type="button"
                    onClick={() => void handleFollowUpStatus(fu, 'completed')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#DDF5E7] text-[#176B45] rounded-lg hover:bg-[#c8edd8]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Completed
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#176B45]">Completed</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
