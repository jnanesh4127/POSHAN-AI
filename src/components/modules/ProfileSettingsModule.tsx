import React, { useState } from 'react';
import { UserCheck, Shield } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { updateUserSelfProfile } from '../../services/firestoreService.ts';
import type { LanguageCode } from '../../types/index.ts';

export function ProfileSettingsModule() {
  const { firebaseUser, profile, isSandboxMode, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    profile?.preferredLanguage || 'en',
  );
  const [requestWorker, setRequestWorker] = useState(profile?.requestedRole === 'worker');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSandboxMode || !firebaseUser) {
      setMsg('Sign in with a verified account to persist profile settings.');
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      await updateUserSelfProfile(firebaseUser.uid, {
        name: name.trim(),
        phone: phone.trim(),
        preferredLanguage,
        requestedRole: profile?.role === 'parent' && requestWorker ? 'worker' : 'none',
      });
      await refreshProfile();
      setMsg('Profile updated in Firestore.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Account &amp; Profile Settings</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage your contact details and language preference. Role assignments are verified by Administrators.
        </p>
      </div>

      {msg && (
        <div className="p-3 bg-[#DDF5E7] border border-[#228B5A]/30 rounded-xl text-sm text-[#176B45]">
          {msg}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 text-sm">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-[#176B45]" />
            Verified Role: <span className="uppercase text-[#176B45]">{profile?.role || 'sandbox'}</span>
          </div>
          <span className="text-xs text-slate-500">{profile?.email || 'Demo Sandbox'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 XXXXX"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Preferred Language
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="en">English</option>
              <option value="kn">Kannada (ಕನ್ನಡ)</option>
            </select>
          </div>
        </div>

        {profile?.role === 'parent' && (
          <label className="flex items-center gap-2.5 text-sm text-slate-700 pt-2">
            <input
              type="checkbox"
              checked={requestWorker}
              onChange={(e) => setRequestWorker(e.target.checked)}
              className="rounded border-slate-300 accent-[#176B45]"
            />
            Request Anganwadi Worker access (requires Administrator approval)
          </label>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A] disabled:opacity-60"
          >
            <UserCheck className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
