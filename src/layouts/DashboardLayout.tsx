import React, { useState } from 'react';
import {
  Bell,
  LogOut,
  Menu,
  X,
  CheckCheck,
  Mic,
  ChevronDown,
  Globe,
  Settings,
  User as UserIcon,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { PoshanLogo } from '../components/common/Logo.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { markNotificationRead } from '../services/firestoreService.ts';
import type { LanguageCode, UserRole } from '../types/index.ts';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardLayoutProps {
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  portalTitle: string;
  headerTitle?: string;
  headerSubtitle?: string;
  uiLang?: LanguageCode;
  onChangeUiLang?: (lang: LanguageCode) => void;
  onOpenVoiceAssistant?: () => void;
  onOpenSettings?: () => void;
  children: React.ReactNode;
}

function SidebarBottomIllustration() {
  return (
    <div className="relative px-4 pt-3 pb-1 overflow-hidden select-none pointer-events-none" aria-hidden="true">
      <svg viewBox="0 0 220 96" className="w-full h-24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M0 96C22 58 68 42 115 56C162 70 192 50 220 68V96H0Z" fill="#228B5A" fillOpacity="0.45" />
        <path d="M0 96C34 74 84 68 135 80C172 88 198 76 220 84V96H0Z" fill="#DDF5E7" fillOpacity="0.16" />
        {/* Left child figure */}
        <circle cx="64" cy="48" r="14" fill="#FDE2C8" />
        <path d="M50 45C51 35 58 31 66 32C73 33 78 38 78 46C73 41 58 41 50 45Z" fill="#3B251E" />
        <circle cx="59" cy="48" r="1.6" fill="#1E293B" />
        <circle cx="69" cy="48" r="1.6" fill="#1E293B" />
        <path d="M60 54C62.5 56.5 66 56.5 68.5 54" stroke="#C25E44" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M48 76C50 64 56 61 64 61C72 61 78 64 80 76H48Z" fill="#F59E0B" />
        {/* Right child figure */}
        <circle cx="146" cy="50" r="13.5" fill="#FCD5B5" />
        <path d="M132 47C133 37 140 33 148 34C155 35 160 40 160 48C154 43 139 43 132 47Z" fill="#2F1D17" />
        <circle cx="141.5" cy="50" r="1.5" fill="#1E293B" />
        <circle cx="150.5" cy="50" r="1.5" fill="#1E293B" />
        <path d="M142.5 55.5C145 58 148 58 150.5 55.5" stroke="#C25E44" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M131 76C133 65 138 62 146 62C154 62 159 65 161 76H131Z" fill="#FB7185" />
        {/* Shared healthy food bowl */}
        <path d="M84 74H126C124 86 116 92 105 92C94 92 86 86 84 74Z" fill="#FFFFFF" />
        <ellipse cx="105" cy="74" rx="21" ry="4.5" fill="#FDE68A" />
        <circle cx="98" cy="73" r="3" fill="#22C55E" />
        <circle cx="106" cy="72" r="3" fill="#F97316" />
        <circle cx="113" cy="73.5" r="2.8" fill="#16A34A" />
      </svg>
    </div>
  );
}

export function DashboardLayout({
  navItems,
  activeTab,
  onSelectTab,
  portalTitle,
  headerTitle,
  headerSubtitle,
  uiLang = 'en',
  onChangeUiLang,
  onOpenVoiceAssistant,
  onOpenSettings,
  children,
}: DashboardLayoutProps) {
  const {
    firebaseUser,
    profile,
    isSandboxMode,
    activePortalRole,
    setActivePortalRole,
    exitSandboxMode,
    logout,
  } = useAuth();
  const {
    notifications,
    setLocalNotifications,
    centres,
    syncing,
    syncNow,
    error: dataError,
  } = useData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeItem = navItems.find((n) => n.id === activeTab);

  const defaultCentre = centres[0];
  const computedTitle = headerTitle || portalTitle;
  const computedSubtitle =
    headerSubtitle ||
    (defaultCentre
      ? `${defaultCentre.name} · ${defaultCentre.district}`
      : activeItem?.label || 'Karnataka Child Nutrition Intelligence');

  const displayName = isSandboxMode
    ? activePortalRole === 'worker'
      ? 'Lakshmi Devi R.'
      : activePortalRole === 'parent'
        ? 'Anita Kumari'
        : 'Admin Demo'
    : profile?.name || 'Verified User';

  const roleBadgeLabel =
    activePortalRole === 'worker'
      ? 'Anganwadi Worker'
      : activePortalRole === 'parent'
        ? 'Parent / Guardian'
        : 'System Administrator';

  const handleMarkRead = async (id: string) => {
    setLocalNotifications((prev) =>
      prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)),
    );
    if (!isSandboxMode) {
      try {
        await markNotificationRead(id);
      } catch {
        // non-blocking
      }
    }
  };

  const canSwitchPortals = isSandboxMode || profile?.role === 'admin';

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#0E6037] via-[#12673E] to-[#0A492A] text-white">
      <div className="px-5 pt-5 pb-4 flex flex-col items-center text-center border-b border-white/15 relative">
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="absolute right-3 top-3 p-1.5 rounded-lg text-white/80 hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
        <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm mb-2.5">
          <PoshanLogo className="w-10 h-10" />
        </div>
        <span className="font-display font-extrabold text-lg tracking-tight text-white whitespace-nowrap">
          POSHAN AI
        </span>
        <p className="text-[11px] text-[#DDF5E7]/90 leading-snug mt-0.5">
          Healthy Food · Healthy Growth
          <br />
          Brighter Future
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                if (isMobile) setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white/20 text-white font-semibold shadow-sm border border-white/20'
                  : 'text-[#DDF5E7]/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <SidebarBottomIllustration />

      <div className="px-3 pb-3 pt-2 border-t border-white/15">
        <button
          type="button"
          onClick={() => (isSandboxMode ? exitSandboxMode() : void logout())}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>{isSandboxMode ? 'Exit Demo Sandbox' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F8F4] text-[#1E293B] flex">
      {/* Desktop Forest-Green Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 no-print shadow-sm z-30">
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          {/* Left: Title + Centre Subtitle */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate leading-tight">
                {computedTitle}
              </h1>
              <p className="text-xs text-slate-500 truncate mt-0.5">{computedSubtitle}</p>
            </div>
          </div>

          {/* Right: Portal Switcher + Language + Voice Assistant + Bell + User Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            {canSwitchPortals && (
              <div className="hidden xl:flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['admin', 'worker', 'parent'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setActivePortalRole(r)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                      activePortalRole === r
                        ? 'bg-white text-[#176B45] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            {!isSandboxMode && Boolean(firebaseUser?.emailVerified) && (
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={syncing}
                aria-label="Sync with Firebase"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#176B45] shrink-0 ${syncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{syncing ? 'Syncing' : 'Sync'}</span>
              </button>
            )}

            {onChangeUiLang && (
              <div className="hidden sm:flex items-center border border-slate-200 rounded-xl bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
                <Globe className="w-3.5 h-3.5 text-[#176B45] mr-1.5 shrink-0" />
                <select
                  aria-label="Select interface language"
                  value={uiLang}
                  onChange={(e) => onChangeUiLang(e.target.value as LanguageCode)}
                  className="bg-transparent focus:outline-none cursor-pointer pr-1"
                >
                  <option value="en">English / ಕನ್ನಡ</option>
                  <option value="kn">ಕನ್ನಡ / English</option>
                </select>
              </div>
            )}

            {onOpenVoiceAssistant && (
              <button
                type="button"
                onClick={onOpenVoiceAssistant}
                className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EAF7EF] border border-[#228B5A]/30 text-[#176B45] hover:bg-[#DDF5E7] transition-colors text-left shrink-0"
              >
                <span className="w-7 h-7 rounded-full bg-[#228B5A] text-white flex items-center justify-center shrink-0">
                  <Mic className="w-3.5 h-3.5" />
                </span>
                <span className="leading-tight whitespace-nowrap">
                  <span className="block text-xs font-bold text-slate-900">
                    Kannada Voice Assistant
                  </span>
                  <span className="block text-[10px] text-[#176B45]">
                    ಆಹಾರ ಮತ್ತು ಪೌಷ್ಟಿಕತೆ ಕುರಿತು ಕೇಳಿ
                  </span>
                </span>
              </button>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                aria-label="Toggle notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 text-white text-[10px] font-semibold rounded-full flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    <span className="text-xs text-slate-500 tabular-nums">{unreadCount} unread</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.notificationId}
                          className={`p-3.5 text-xs ${n.isRead ? 'bg-white' : 'bg-[#F7FAF7]'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900">{n.title}</p>
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => void handleMarkRead(n.notificationId)}
                                className="text-[#176B45] hover:underline shrink-0 inline-flex items-center gap-1"
                              >
                                <CheckCheck className="w-3.5 h-3.5" />
                                Read
                              </button>
                            )}
                          </div>
                          <p className="text-slate-600 mt-1">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill / Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-colors"
              >
                <span className="w-8 h-8 rounded-full bg-[#176B45] text-white flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </span>
                <span className="hidden sm:block text-left leading-tight">
                  <span className="block text-xs font-bold text-slate-900 max-w-[130px] truncate">
                    {displayName}
                  </span>
                  <span className="block text-[11px] text-slate-500 whitespace-nowrap">
                    {roleBadgeLabel}
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg z-40 py-1.5 text-xs">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="font-semibold text-slate-900 truncate">{displayName}</p>
                    <p className="text-slate-500 truncate">
                      {profile?.email || 'Demo Sandbox Session'}
                    </p>
                  </div>
                  {canSwitchPortals && (
                    <div className="xl:hidden px-3.5 py-2 border-b border-slate-100">
                      <p className="text-[11px] text-slate-500 mb-1.5">Switch Portal View</p>
                      <div className="flex gap-1">
                        {(['admin', 'worker', 'parent'] as UserRole[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              setActivePortalRole(r);
                              setUserMenuOpen(false);
                            }}
                            className={`px-2 py-1 rounded capitalize ${
                              activePortalRole === r
                                ? 'bg-[#176B45] text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenSettings();
                        setUserMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Account &amp; Settings
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (isSandboxMode ? exitSandboxMode() : void logout())}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {isSandboxMode ? 'Exit Demo Sandbox' : 'Sign Out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {isSandboxMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2 no-print">
            <span>
              Demo Sandbox Mode (Local Preview with sample Karnataka Anganwadi records). Sign in for Firestore persistence and live Gemini AI.
            </span>
            <button
              type="button"
              onClick={exitSandboxMode}
              className="font-semibold text-[#176B45] hover:underline whitespace-nowrap"
            >
              Sign in to Save Data
            </button>
          </div>
        )}

        {dataError && !isSandboxMode && (
          <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 py-2.5 text-xs text-red-800 flex flex-wrap items-center justify-between gap-2 no-print">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{dataError}</span>
            </span>
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={syncing}
              className="font-semibold text-red-900 hover:underline whitespace-nowrap shrink-0"
            >
              Retry Sync
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
