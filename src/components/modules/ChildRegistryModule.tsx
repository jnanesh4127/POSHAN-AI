import React, { useMemo, useState } from 'react';
import { Search, UserPlus, Eye, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useData } from '../../contexts/DataContext.tsx';
import { calculateAgeInDays, formatAgeDisplay } from '../../utils/whoGrowthStandards.ts';
import { makeSafeId, registerChild } from '../../services/firestoreService.ts';
import { GrowthCharts } from '../charts/GrowthCharts.tsx';
import type { ChildProfile, ConsentStatus, Sex } from '../../types/index.ts';

export function ChildRegistryModule({ readOnly = false }: { readOnly?: boolean }) {
  const { firebaseUser, profile, isSandboxMode } = useAuth();
  const {
    childrenList,
    centres,
    growthRecords,
    mealPlans,
    foodAnalyses,
    alerts,
    followUps,
    learningProgress,
    setLocalChildren,
    refreshData,
  } = useData();

  const [search, setSearch] = useState('');
  const [sexFilter, setSexFilter] = useState<'all' | Sex>('all');
  const [sortBy, setSortBy] = useState<'name' | 'age'>('name');
  const [showForm, setShowForm] = useState(false);
  const [selectedChild, setSelectedChild] = useState<ChildProfile | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    name: '',
    dateOfBirth: '',
    sex: 'female' as Sex,
    parentName: '',
    parentContact: '',
    parentEmail: '',
    centreId: centres[0]?.centreId || 'demo_centre_nelamangala_04',
    locality: '',
    dietaryPreferences: 'Vegetarian',
    allergies: '',
    dietaryRestrictions: '',
    consentStatus: 'granted' as ConsentStatus,
  });

  const computedPreviewAge = form.dateOfBirth
    ? formatAgeDisplay(calculateAgeInDays(form.dateOfBirth))
    : 'Enter DOB';

  const filteredChildren = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = childrenList.filter((c) => {
      if (sexFilter !== 'all' && c.sex !== sexFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.childId.toLowerCase().includes(q) ||
        c.parentName.toLowerCase().includes(q) ||
        c.locality.toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.dateOfBirth.localeCompare(a.dateOfBirth);
    });
  }, [childrenList, search, sexFilter, sortBy]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.name.trim() || !form.dateOfBirth || !form.parentName.trim() || !form.parentContact.trim()) {
      setFeedback({ type: 'err', text: 'Please fill in all required child and guardian fields.' });
      return;
    }

    setSubmitting(true);
    const childId = makeSafeId('ch');
    const creatorUid = firebaseUser?.uid || 'demo_worker_lakshmi';
    const selectedCentre = centres.find((c) => c.centreId === form.centreId);
    const workerIds = Array.from(new Set([...(selectedCentre?.workerIds || []), creatorUid]));

    const newChild: Omit<ChildProfile, 'createdAt' | 'updatedAt'> = {
      childId,
      name: form.name.trim(),
      dateOfBirth: form.dateOfBirth,
      sex: form.sex,
      parentId: '',
      parentName: form.parentName.trim(),
      parentContact: form.parentContact.trim(),
      parentEmail: form.parentEmail.trim(),
      centreId: form.centreId || centres[0]?.centreId || 'demo_centre_nelamangala_04',
      workerIds,
      locality: form.locality.trim() || 'Karnataka Ward',
      dietaryPreferences: form.dietaryPreferences
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
      allergies: form.allergies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
      dietaryRestrictions: form.dietaryRestrictions
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
      consentStatus: form.consentStatus,
      isDemo: isSandboxMode,
      createdBy: creatorUid,
    };

    try {
      if (isSandboxMode) {
        setLocalChildren((prev) => [newChild as ChildProfile, ...prev]);
      } else {
        await registerChild(newChild, profile?.role || 'worker');
        await refreshData();
      }
      setFeedback({ type: 'ok', text: `Registered ${newChild.name} (ID: ${childId}).` });
      setShowForm(false);
      setForm({
        name: '',
        dateOfBirth: '',
        sex: 'female',
        parentName: '',
        parentContact: '',
        parentEmail: '',
        centreId: centres[0]?.centreId || 'demo_centre_nelamangala_04',
        locality: '',
        dietaryPreferences: 'Vegetarian',
        allergies: '',
        dietaryRestrictions: '',
        consentStatus: 'granted',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to register child.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Child Profiles & Registry</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Confidential Anganwadi beneficiary profiles protected by guardian consent and role checks.
          </p>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A] transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Register Child'}
          </button>
        )}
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

      {showForm && !readOnly && (
        <form
          onSubmit={(e) => void handleRegister(e)}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">New Child Registration</h3>
            <span className="text-xs text-slate-500">Calculated Age: {computedPreviewAge}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Child Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Kavya M"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth *</label>
              <input
                type="date"
                required
                max={new Date().toISOString().split('T')[0]}
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sex *</label>
              <select
                value={form.sex}
                onChange={(e) => setForm({ ...form, sex: e.target.value as Sex })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Parent / Guardian Name *</label>
              <input
                type="text"
                required
                value={form.parentName}
                onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Parent Contact *</label>
              <input
                type="tel"
                required
                value={form.parentContact}
                onChange={(e) => setForm({ ...form, parentContact: e.target.value })}
                placeholder="+91 98450 XXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Parent Email (for Account Link)</label>
              <input
                type="email"
                value={form.parentEmail}
                onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                placeholder="parent@example.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Anganwadi Centre *</label>
              <select
                value={form.centreId}
                onChange={(e) => setForm({ ...form, centreId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              >
                {centres.map((c) => (
                  <option key={c.centreId} value={c.centreId}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Locality / Address *</label>
              <input
                type="text"
                required
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                placeholder="Ward / Village"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Guardian Consent Status *</label>
              <select
                value={form.consentStatus}
                onChange={(e) => setForm({ ...form, consentStatus: e.target.value as ConsentStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              >
                <option value="granted">Granted</option>
                <option value="pending">Pending</option>
                <option value="declined">Declined</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dietary Preferences</label>
              <input
                type="text"
                value={form.dietaryPreferences}
                onChange={(e) => setForm({ ...form, dietaryPreferences: e.target.value })}
                placeholder="Vegetarian, Egg, etc."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Known Food Allergies</label>
              <input
                type="text"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="Comma separated (e.g., Peanuts, Cow Milk)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dietary Restrictions</label>
              <input
                type="text"
                value={form.dietaryRestrictions}
                onChange={(e) => setForm({ ...form, dietaryRestrictions: e.target.value })}
                placeholder="Low spice, lactose-free, etc."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-[#176B45] rounded-lg hover:bg-[#228B5A] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Child Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by child name, ID, parent, or locality..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#228B5A]"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'female', 'male'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSexFilter(s)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize ${
                  sexFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'age')}
            className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
          >
            <option value="name">Sort: Name</option>
            <option value="age">Sort: Youngest First</option>
          </select>
        </div>
      </div>

      {/* Children Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredChildren.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600">No children match your current filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Child</th>
                  <th className="py-3 px-4">Age / Sex</th>
                  <th className="py-3 px-4">Parent & Locality</th>
                  <th className="py-3 px-4">Allergies / Consent</th>
                  <th className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredChildren.map((child) => {
                  const ageDays = calculateAgeInDays(child.dateOfBirth);
                  return (
                    <tr key={child.childId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{child.name}</p>
                        <p className="text-xs text-slate-500 font-mono-tabular">
                          {child.childId}
                          {child.isDemo ? ' · Demo Record' : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <p className="text-slate-900">{formatAgeDisplay(ageDays)}</p>
                        <p className="text-xs text-slate-500 capitalize">
                          {child.sex} · DOB {child.dateOfBirth}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-900">{child.parentName}</p>
                        <p className="text-xs text-slate-500">
                          {child.locality} · {child.parentContact}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="text-slate-700">
                          Allergies:{' '}
                          <span className="font-medium">
                            {child.allergies.length ? child.allergies.join(', ') : 'None'}
                          </span>
                        </p>
                        <p
                          className={`mt-0.5 font-medium ${
                            child.consentStatus === 'granted' ? 'text-[#176B45]' : 'text-amber-700'
                          }`}
                        >
                          Consent: {child.consentStatus}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedChild(child)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#176B45] bg-[#DDF5E7] rounded-lg hover:bg-[#c8edd8]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Profile
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Comprehensive Child Profile Detail View */}
      {selectedChild && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{selectedChild.name}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  ID: {selectedChild.childId} · Age {formatAgeDisplay(calculateAgeInDays(selectedChild.dateOfBirth))} ·{' '}
                  <span className="capitalize">{selectedChild.sex}</span> · Parent: {selectedChild.parentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedChild(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close profile modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Dietary & Allergies</p>
                <p className="font-semibold text-slate-900 mt-1">
                  {selectedChild.dietaryPreferences.join(', ') || 'Standard'}
                </p>
                <p className="text-xs text-red-700 mt-1">
                  Allergies: {selectedChild.allergies.join(', ') || 'None recorded'}
                </p>
              </div>
              <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Latest Measurement</p>
                {(() => {
                  const recs = growthRecords
                    .filter((g) => g.childId === selectedChild.childId)
                    .sort((a, b) => b.measurementDate.localeCompare(a.measurementDate));
                  const latest = recs[0];
                  return latest ? (
                    <>
                      <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                        {latest.weightKg} kg · {latest.heightCm} cm
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        {latest.measurementDate} · {latest.calculatedIndicators.summaryNote.slice(0, 65)}...
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 mt-1">No measurements yet</p>
                  );
                })()}
              </div>
              <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Guardian Consent & Learning</p>
                <p className="font-semibold text-[#176B45] mt-1 inline-flex items-center gap-1 capitalize">
                  <ShieldCheck className="w-4 h-4" />
                  Consent {selectedChild.consentStatus}
                </p>
                <p className="text-xs text-slate-600 mt-1 tabular-nums">
                  {(() => {
                    const lp = learningProgress.find((p) => p.childId === selectedChild.childId);
                    return lp ? `Stars: ${lp.stars} · Level ${lp.level}` : 'No game progress logged yet';
                  })()}
                </p>
              </div>
            </div>

            <GrowthCharts
              sex={selectedChild.sex}
              records={growthRecords.filter((g) => g.childId === selectedChild.childId)}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200 rounded-xl p-4">
                <h4 className="font-semibold text-slate-900 text-sm mb-2">
                  Meal Plan & Food Photo History
                </h4>
                <p className="text-slate-600">
                  Saved Meal Plans: {mealPlans.filter((m) => m.childId === selectedChild.childId).length} ·
                  Food Photo Analyses: {foodAnalyses.filter((f) => f.childId === selectedChild.childId).length}
                </p>
              </div>
              <div className="border border-slate-200 rounded-xl p-4">
                <h4 className="font-semibold text-slate-900 text-sm mb-2">
                  Screening Flags & Follow-Ups
                </h4>
                <p className="text-slate-600">
                  Alerts: {alerts.filter((a) => a.childId === selectedChild.childId).length} ·
                  Scheduled Follow-Ups: {followUps.filter((f) => f.childId === selectedChild.childId).length}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
