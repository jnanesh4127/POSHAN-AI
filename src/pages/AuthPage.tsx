import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, ShieldCheck, RefreshCw } from 'lucide-react';
import { PoshanLogo } from '../components/common/Logo.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { UserRole } from '../types/index.ts';

export function AuthPage() {
  const navigate = useNavigate();
  const {
    firebaseUser,
    authError,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resetPassword,
    resendVerificationEmail,
    refreshProfile,
    clearAuthError,
    enterSandboxMode,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [localErr, setLocalErr] = useState<string | null>(null);

  const handleGoogle = async () => {
    setLocalErr(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      navigate('/dashboard');
    } catch {
      // handled in AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode: 'login' | 'register' | 'reset') => {
    setMode(nextMode);
    setLocalErr(null);
    setInfoMsg(null);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        navigate('/dashboard');
      } else if (mode === 'register') {
        if (password.length < 6) {
          setLocalErr('Password must be at least 6 characters.');
          return;
        }
        const res = await registerWithEmail(name, email, password);
        if (res.needsVerification) {
          setInfoMsg(
            'Account created! Please check your inbox and click the email verification link, then click "I Verified My Email" below.',
          );
        } else {
          navigate('/dashboard');
        }
      } else {
        await resetPassword(email);
        setInfoMsg('Password reset link sent to your email address.');
        setMode('login');
      }
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSandbox = (role: UserRole) => {
    enterSandboxMode(role);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F7FAF7] flex flex-col justify-center items-center p-6">
      <div className="max-w-md w-full space-y-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#176B45]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to POSHAN AI Home
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <PoshanLogo className="w-10 h-10" />
            <div>
              <h1 className="text-xl font-bold text-slate-900">Sign in to POSHAN AI</h1>
              <p className="text-xs text-slate-500">
                Healthy Food. Healthy Growth. Brighter Future.
              </p>
            </div>
          </div>

          {firebaseUser && !firebaseUser.emailVerified && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3 text-xs text-amber-900">
              <p className="font-semibold">Email Verification Required</p>
              <p>
                Signed in as {firebaseUser.email}. Please click the verification link in your email to unlock Firestore access.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void refreshProfile().then(() => {
                      navigate('/dashboard');
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#176B45] text-white font-semibold rounded-lg"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  I Verified My Email
                </button>
                <button
                  type="button"
                  onClick={() => void resendVerificationEmail()}
                  className="px-3 py-1.5 border border-amber-400 rounded-lg font-medium"
                >
                  Resend Link
                </button>
              </div>
            </div>
          )}

          {(authError || localErr) && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 leading-relaxed">
              {authError || localErr}
            </div>
          )}

          {infoMsg && (
            <div className="p-3.5 bg-[#DDF5E7] border border-[#228B5A]/30 rounded-xl text-xs text-[#176B45]">
              {infoMsg}
            </div>
          )}

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleGoogle()}
            className="w-full py-2.5 px-4 border border-slate-300 rounded-xl bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 flex items-center justify-center gap-2 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#176B45]" />
            Continue with Google
          </button>

          <div className="relative text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <span className="relative bg-white px-3 text-xs text-slate-500">
              or use Email &amp; Password
            </span>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#176B45] text-white text-sm font-semibold rounded-xl hover:bg-[#228B5A] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <Mail className="w-4 h-4" />
              {mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Parent Account'
                  : 'Send Password Reset Email'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-[#176B45] hover:underline"
                >
                  New Parent? Register
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="hover:underline"
                >
                  Forgot Password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-semibold text-[#176B45] hover:underline"
              >
                Back to Sign In
              </button>
            )}
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Security note: New self-registrations default to the Parent role. Administrators assign Anganwadi Worker privileges after verification.
          </p>
        </div>

        {/* Interactive Demo Sandbox Launcher */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <p className="text-xs font-semibold text-slate-900">
            Explore Interactive Demo Sandbox (Clearly-Labelled Sample Data)
          </p>
          <p className="text-xs text-slate-500">
            Preview any portal immediately with 6 fictional Karnataka children, WHO charts, and all 5 learning games.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(['worker', 'parent', 'admin'] as UserRole[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => handleSandbox(role)}
                className="py-2 px-3 bg-[#DDF5E7] text-[#176B45] text-xs font-semibold rounded-lg capitalize hover:bg-[#c8edd8]"
              >
                {role} Demo
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
