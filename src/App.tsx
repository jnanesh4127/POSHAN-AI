import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { DataProvider } from './contexts/DataContext.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { WorkerPortal } from './pages/WorkerPortal.tsx';
import { ParentPortal } from './pages/ParentPortal.tsx';
import { AdminPortal } from './pages/AdminPortal.tsx';

function PortalRouter() {
  const { firebaseUser, profile, loading, isSandboxMode, activePortalRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7FAF7] flex items-center justify-center">
        <p className="text-sm font-medium text-slate-600">Loading POSHAN AI workspace...</p>
      </div>
    );
  }

  if (!isSandboxMode && (!firebaseUser || !firebaseUser.emailVerified || !profile)) {
    return <Navigate to="/login" replace />;
  }

  const effectiveRole = isSandboxMode
    ? activePortalRole
    : profile?.role === 'admin'
      ? activePortalRole
      : profile?.role || 'parent';

  if (effectiveRole === 'admin') return <AdminPortal />;
  if (effectiveRole === 'worker') return <WorkerPortal />;
  return <ParentPortal />;
}

function RoleGuard({
  allowed,
  children,
}: {
  allowed: Array<'admin' | 'worker' | 'parent'>;
  children: React.ReactNode;
}) {
  const { firebaseUser, profile, loading, isSandboxMode, activePortalRole } = useAuth();
  if (loading) return null;
  if (!isSandboxMode && (!firebaseUser || !firebaseUser.emailVerified || !profile)) {
    return <Navigate to="/login" replace />;
  }
  const role = isSandboxMode ? activePortalRole : profile?.role || 'parent';
  if (!allowed.includes(role) && profile?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/dashboard" element={<PortalRouter />} />
              <Route
                path="/worker"
                element={
                  <RoleGuard allowed={['worker', 'admin']}>
                    <WorkerPortal />
                  </RoleGuard>
                }
              />
              <Route
                path="/parent"
                element={
                  <RoleGuard allowed={['parent', 'admin']}>
                    <ParentPortal />
                  </RoleGuard>
                }
              />
              <Route
                path="/admin"
                element={
                  <RoleGuard allowed={['admin']}>
                    <AdminPortal />
                  </RoleGuard>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
