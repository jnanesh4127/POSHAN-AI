import { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  TrendingUp,
  Utensils,
  Camera,
  Gamepad2,
  Bell,
  Building2,
  Settings,
  Mic,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  HeartPulse,
  Leaf,
  Zap,
  UserPlus,
  Ruler,
  FileText,
  CalendarCheck,
  Package,
  Download,
  ArrowRight,
  Sprout,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { DashboardLayout, type NavItem } from '../layouts/DashboardLayout.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { calculateAgeInDays, formatAgeDisplay } from '../utils/whoGrowthStandards.ts';
import { ChildRegistryModule } from '../components/modules/ChildRegistryModule.tsx';
import { GrowthMonitoringModule } from '../components/modules/GrowthMonitoringModule.tsx';
import { AiMealPlannerModule } from '../components/modules/AiMealPlannerModule.tsx';
import { AffordableFoodsModule } from '../components/modules/AffordableFoodsModule.tsx';
import { FoodAnalyzerModule } from '../components/modules/FoodAnalyzerModule.tsx';
import { AlertsFollowUpsModule } from '../components/modules/AlertsFollowUpsModule.tsx';
import { ProfileSettingsModule } from '../components/modules/ProfileSettingsModule.tsx';
import { PoshanMitraModule } from '../components/modules/PoshanMitraModule.tsx';
import { NutritionGamesModule } from '../components/games/NutritionGamesModule.tsx';
import { LearningCentreModule } from '../components/modules/LearningCentreModule.tsx';
import type { LanguageCode } from '../types/index.ts';

const WORKER_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'children', label: 'Children', icon: Users },
  { id: 'growth', label: 'Growth Monitoring', icon: TrendingUp },
  { id: 'meal_planner', label: 'AI Meal Planner', icon: Utensils },
  { id: 'food_analyzer', label: 'Food Analyzer', icon: Camera },
  { id: 'learning', label: 'Nutrition Learning', icon: Gamepad2 },
  { id: 'alerts', label: 'Alerts & Reports', icon: Bell },
  { id: 'centre', label: 'Anganwadi Centre', icon: Building2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const STATUS_COLORS = {
  healthy: '#16A34A',
  atRisk: '#EAB308',
  malnourished: '#EF4444',
};

function formatMonthShort(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (idx >= 0 && idx < 12) return `${names[idx]} '${y.slice(2)}`;
  return ym;
}

export function WorkerPortal() {
  const { profile, isSandboxMode } = useAuth();
  const {
    centres,
    childrenList,
    growthRecords,
    mealPlans,
    alerts,
    followUps,
    foodDatabase,
    loading,
    syncing,
    seedDemo,
  } = useData();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [uiLang, setUiLang] = useState<LanguageCode>('en');
  const [growthRange, setGrowthRange] = useState<'6m' | '3m' | 'all'>('6m');
  const [alertsSubTab, setAlertsSubTab] = useState<'alerts' | 'follow_ups' | 'reports'>('alerts');
  const [learningSubTab, setLearningSubTab] = useState<'games' | 'lessons'>('games');
  const [seedErr, setSeedErr] = useState<string | null>(null);

  const activeCentre = centres[0];

  const workerDisplayName = useMemo(() => {
    const raw = isSandboxMode ? 'Lakshmi Devi' : profile?.name || 'Anganwadi Worker';
    return raw.replace(/\s*\(Demo.*\)/i, '').trim();
  }, [isSandboxMode, profile?.name]);

  // Deterministic classification per child from latest WHO growth record + active alerts
  const childStatusSummary = useMemo(() => {
    let healthy = 0;
    let atRisk = 0;
    let malnourished = 0;

    for (const child of childrenList) {
      const latest = growthRecords
        .filter((g) => g.childId === child.childId)
        .sort((a, b) => b.measurementDate.localeCompare(a.measurementDate))[0];

      const openChildAlerts = alerts.filter(
        (a) => a.childId === child.childId && a.status !== 'resolved',
      );
      const hasHighAlert = openChildAlerts.some((a) => a.severity === 'high');
      const hasModAlert = openChildAlerts.some((a) => a.severity === 'moderate');

      if (!latest) {
        if (hasHighAlert) malnourished += 1;
        else if (hasModAlert) atRisk += 1;
        else healthy += 1;
        continue;
      }

      const ind = latest.calculatedIndicators;
      const zVals = [ind.wfaZ, ind.hfaZ, ind.wfhZ].filter(
        (z): z is number => typeof z === 'number',
      );
      const minZ = zVals.length ? Math.min(...zVals) : 0;

      if (minZ < -2.5 || hasHighAlert) {
        malnourished += 1;
      } else if (minZ < -1.5 || hasModAlert) {
        atRisk += 1;
      } else {
        healthy += 1;
      }
    }

    const total = childrenList.length;
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

    return {
      total,
      healthy,
      atRisk,
      malnourished,
      healthyPct: pct(healthy),
      atRiskPct: pct(atRisk),
      malnourishedPct: pct(malnourished),
    };
  }, [childrenList, growthRecords, alerts]);

  // Monthly line trend computed from real growthRecords
  const monthlyTrendData = useMemo(() => {
    const byMonth: Record<string, { healthy: number; atRisk: number; malnourished: number }> = {};

    for (const rec of growthRecords) {
      const ym = rec.measurementDate.slice(0, 7);
      if (!byMonth[ym]) {
        byMonth[ym] = { healthy: 0, atRisk: 0, malnourished: 0 };
      }
      const ind = rec.calculatedIndicators;
      const zVals = [ind.wfaZ, ind.hfaZ, ind.wfhZ].filter(
        (z): z is number => typeof z === 'number',
      );
      const minZ = zVals.length ? Math.min(...zVals) : 0;
      if (minZ < -2.5) byMonth[ym].malnourished += 1;
      else if (minZ < -1.5) byMonth[ym].atRisk += 1;
      else byMonth[ym].healthy += 1;
    }

    const sorted = Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ym, counts]) => ({
        month: formatMonthShort(ym),
        ...counts,
      }));

    if (growthRange === '3m') return sorted.slice(-3);
    if (growthRange === '6m') return sorted.slice(-6);
    return sorted;
  }, [growthRecords, growthRange]);

  const donutData = useMemo(() => {
    if (childStatusSummary.total === 0) return [];
    return [
      { name: 'Healthy', value: childStatusSummary.healthy, color: STATUS_COLORS.healthy },
      { name: 'At Risk', value: childStatusSummary.atRisk, color: STATUS_COLORS.atRisk },
      { name: 'Malnourished', value: childStatusSummary.malnourished, color: STATUS_COLORS.malnourished },
    ].filter((d) => d.value > 0);
  }, [childStatusSummary]);

  const openAlerts = useMemo(() => alerts.filter((a) => a.status !== 'resolved'), [alerts]);
  const upcomingFollowUps = useMemo(
    () => followUps.filter((f) => f.status === 'scheduled'),
    [followUps],
  );

  const pendingMeasurements = useMemo(() => {
    const now = Date.now();
    return childrenList.filter((c) => {
      const recs = growthRecords
        .filter((g) => g.childId === c.childId)
        .sort((a, b) => b.measurementDate.localeCompare(a.measurementDate));
      if (recs.length === 0) return true;
      const lastMs = new Date(recs[0].measurementDate).getTime();
      return now - lastMs > 30 * 86400000;
    });
  }, [childrenList, growthRecords]);

  // Extract Today's 3 Highlight Meals from latest saved MealPlan (or fallback standard menu)
  const todaysMealSlots = useMemo(() => {
    const plan = mealPlans[0];
    const thumbs = [
      '/src/assets/images/karnataka_thali_nutrition_1796364591075.jpg',
      '/src/assets/images/fresh_produce_basket_1796364591050.jpg',
      '/src/assets/images/parent_child_kitchen_1796364592612.jpg',
    ];
    if (plan && plan.meals.length > 0) {
      const wanted = ['Breakfast', 'Lunch', 'Evening Snack'];
      const picked = wanted.map(
        (slotName, idx) =>
          plan.meals.find((m) => m.slot.toLowerCase().includes(slotName.toLowerCase())) ||
          plan.meals[idx],
      );
      return picked.filter(Boolean).slice(0, 3).map((m, idx) => ({
        slot: m!.slot,
        mealName: uiLang === 'kn' && m!.kannadaMealName ? m!.kannadaMealName : m!.mealName,
        thumb: thumbs[idx % thumbs.length],
      }));
    }
    return [
      {
        slot: uiLang === 'kn' ? 'ಬೆಳಗಿನ ತಿಂಡಿ' : 'Breakfast',
        mealName: uiLang === 'kn' ? 'ರಾಗಿ ಗಂಜಿ ಮತ್ತು ಬಾಳೆಹಣ್ಣು' : 'Ragi Porridge + Banana',
        thumb: thumbs[0],
      },
      {
        slot: uiLang === 'kn' ? 'ಮಧ್ಯಾಹ್ನದ ಊಟ' : 'Lunch',
        mealName:
          uiLang === 'kn' ? 'ಅನ್ನ + ತೊಗರಿ ಬೇಳೆ + ಪಾಲಕ್ + ಮೊಟ್ಟೆ' : 'Rice + Dal + Palak + Egg/Chana',
        thumb: thumbs[1],
      },
      {
        slot: uiLang === 'kn' ? 'ಸಂಜೆ ತಿಂಡಿ' : 'Evening Snack',
        mealName:
          uiLang === 'kn' ? 'ಮೊಳಕೆ ಕಾಳು + ಕಡಲೆ ಮಿಠಾಯಿ' : 'Sprouted Gram + Groundnut Powder',
        thumb: thumbs[2],
      },
    ];
  }, [mealPlans, uiLang]);

  const exportCsvReport = () => {
    const rows = [
      [
        'Child ID',
        'Child Name',
        'DOB',
        'Sex',
        'Locality',
        'Consent',
        'Latest Weight (kg)',
        'Latest Height (cm)',
      ],
      ...childrenList.map((c) => {
        const latest = growthRecords
          .filter((g) => g.childId === c.childId)
          .sort((a, b) => b.measurementDate.localeCompare(a.measurementDate))[0];
        return [
          c.childId,
          c.name,
          c.dateOfBirth,
          c.sex,
          c.locality,
          c.consentStatus,
          latest ? String(latest.weightKg) : '',
          latest ? String(latest.heightCm) : '',
        ];
      }),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `poshan_ai_centre_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout
      navItems={WORKER_NAV}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      portalTitle="Anganwadi Worker Portal"
      headerTitle={uiLang === 'kn' ? 'ಅಂಗನವಾಡಿ ಕಾರ್ಯಕರ್ತೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Anganwadi Worker Dashboard'}
      headerSubtitle={
        activeCentre
          ? `${activeCentre.name} · ${activeCentre.district}`
          : 'Karnataka Child Nutrition Intelligence'
      }
      uiLang={uiLang}
      onChangeUiLang={setUiLang}
      onOpenVoiceAssistant={() => setActiveTab('poshan_mitra')}
      onOpenSettings={() => setActiveTab('settings')}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* ROW 1: Welcome Hero Banner */}
          <section className="relative overflow-hidden rounded-2xl border border-[#CBE8D4] bg-gradient-to-r from-[#EBF8EF] via-[#F5FBF7] to-[#E2F4E8] px-6 py-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-6 space-y-1.5">
                <h2 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight">
                  {uiLang === 'kn'
                    ? `ನಮಸ್ಕಾರ, ${workerDisplayName}!`
                    : `Namaste, ${workerDisplayName}!`}
                </h2>
                <p className="text-sm text-slate-700 max-w-xl">
                  {uiLang === 'kn'
                    ? 'ಪ್ರತಿ ಮಗುವೂ ಉತ್ತಮ ಪೌಷ್ಟಿಕಾಂಶ ಪಡೆದು ಆರೋಗ್ಯಕರವಾಗಿ ಬೆಳೆಯುವುದನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳೋಣ.'
                    : "Let's ensure every child is well-nourished, healthy and growing strong."}
                </p>
              </div>

              <div className="lg:col-span-3 flex items-center justify-center">
                <div className="relative flex items-center gap-3">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-4 border-white shadow-sm bg-[#DDF5E7] shrink-0">
                    <img
                      src="/src/assets/images/hero_anganwadi_nutrition_1796364591089.jpg"
                      alt="Smiling child enjoying nutritious Karnataka food"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <Leaf className="w-10 h-10 text-[#228B5A]/40 hidden sm:block shrink-0" />
                </div>
              </div>

              <div className="lg:col-span-3 flex items-center lg:justify-end gap-3">
                <div className="w-11 h-11 rounded-xl bg-white border border-[#CBE8D4] flex items-center justify-center shrink-0">
                  <Sprout className="w-6 h-6 text-[#176B45]" />
                </div>
                <div>
                  <p className="font-display font-extrabold text-base text-[#176B45]">POSHAN AI</p>
                  <p className="text-xs text-slate-600 leading-snug">
                    AI-powered nutrition support for Anganwadi children
                  </p>
                </div>
              </div>
            </div>
          </section>

          {profile?.role === 'admin' &&
            !isSandboxMode &&
            centres.length === 0 &&
            childrenList.length === 0 &&
            !loading && (
              <section className="rounded-2xl border border-[#CBE8D4] bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-slate-900">
                    Initialize Firebase Workspace
                  </h3>
                  <p className="text-xs text-slate-600">
                    No Anganwadi centres or child profiles are saved in Cloud Firestore yet. Seed the demonstration Karnataka dataset to get started.
                  </p>
                  {seedErr && <p className="text-xs text-red-600 pt-1">{seedErr}</p>}
                </div>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => {
                    setSeedErr(null);
                    void seedDemo().catch((err) =>
                      setSeedErr(err instanceof Error ? err.message : 'Failed to seed demo dataset.'),
                    );
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#176B45] text-white text-xs font-semibold hover:bg-[#228B5A] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {syncing ? 'Seeding Firebase...' : 'Seed Demo Dataset to Firebase'}
                </button>
              </section>
            )}

          {/* ROW 2: 4 KPI Status Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('children')}
              className="text-left rounded-2xl bg-[#EAF7EF] border border-[#CDEBD8] p-4 flex items-center gap-4 hover:border-[#228B5A] transition-colors"
            >
              <span className="w-11 h-11 rounded-full bg-[#D1F0DC] text-[#176B45] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-slate-600">
                  {uiLang === 'kn' ? 'ಒಟ್ಟು ಮಕ್ಕಳು' : 'Total Children'}
                </p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {loading ? '—' : childStatusSummary.total}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('growth')}
              className="text-left rounded-2xl bg-[#EBF9F0] border border-[#C6ECD4] p-4 flex items-center gap-4 hover:border-[#16A34A] transition-colors"
            >
              <span className="w-11 h-11 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-slate-600">
                  {uiLang === 'kn' ? 'ಆರೋಗ್ಯಕರ (ಸಾಮಾನ್ಯ)' : 'Healthy (Normal)'}
                </p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {loading ? '—' : childStatusSummary.healthy}{' '}
                  <span className="text-sm font-semibold text-slate-600">
                    ({childStatusSummary.healthyPct}%)
                  </span>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setAlertsSubTab('alerts');
                setActiveTab('alerts');
              }}
              className="text-left rounded-2xl bg-[#FEF9E3] border border-[#F5E49E] p-4 flex items-center gap-4 hover:border-amber-500 transition-colors"
            >
              <span className="w-11 h-11 rounded-full bg-[#FDE68A] text-amber-800 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-slate-600">
                  {uiLang === 'kn' ? 'ನಿಗಾ ಅಗತ್ಯ' : 'At Risk'}
                </p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {loading ? '—' : childStatusSummary.atRisk}{' '}
                  <span className="text-sm font-semibold text-slate-600">
                    ({childStatusSummary.atRiskPct}%)
                  </span>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setAlertsSubTab('alerts');
                setActiveTab('alerts');
              }}
              className="text-left rounded-2xl bg-[#FDECEC] border border-[#F8C9C9] p-4 flex items-center gap-4 hover:border-red-500 transition-colors"
            >
              <span className="w-11 h-11 rounded-full bg-[#FCA5A5] text-red-800 flex items-center justify-center shrink-0">
                <HeartPulse className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-slate-600">
                  {uiLang === 'kn' ? 'ಅಪೌಷ್ಟಿಕತೆ ಚಿಹ್ನೆ' : 'Malnourished Flag'}
                </p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {loading ? '—' : childStatusSummary.malnourished}{' '}
                  <span className="text-sm font-semibold text-slate-600">
                    ({childStatusSummary.malnourishedPct}%)
                  </span>
                </p>
              </div>
            </button>
          </section>

          {/* ROW 3: Growth Overview Chart + Current Status Donut + AI Features */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Child Growth Overview */}
            <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <TrendingUp className="w-4 h-4 text-[#176B45] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    Child Growth Overview
                  </h3>
                </div>
                <select
                  aria-label="Growth chart range"
                  value={growthRange}
                  onChange={(e) => setGrowthRange(e.target.value as '6m' | '3m' | 'all')}
                  className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-slate-50 text-slate-700 shrink-0"
                >
                  <option value="6m">Last 6 Months</option>
                  <option value="3m">Last 3 Months</option>
                  <option value="all">All Records</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mb-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                  Normal (Healthy)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EAB308]" />
                  At Risk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
                  Malnourished
                </span>
              </div>

              <div className="h-52">
                {monthlyTrendData.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500">
                    <p>No growth measurements logged yet.</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('growth')}
                      className="mt-2 font-semibold text-[#176B45] hover:underline"
                    >
                      Record First Measurement &rarr;
                    </button>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyTrendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="healthy"
                        name="Normal (Healthy)"
                        stroke={STATUS_COLORS.healthy}
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#fff', strokeWidth: 2 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="atRisk"
                        name="At Risk"
                        stroke={STATUS_COLORS.atRisk}
                        strokeWidth={2.2}
                        dot={{ r: 4, fill: '#fff', strokeWidth: 2 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="malnourished"
                        name="Malnourished"
                        stroke={STATUS_COLORS.malnourished}
                        strokeWidth={2.2}
                        dot={{ r: 4, fill: '#fff', strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Nutrition Status (Current) Donut */}
            <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-2">
                <Leaf className="w-4 h-4 text-[#176B45] shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Nutrition Status (Current)
                </h3>
              </div>

              {donutData.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-xs text-slate-500 text-center">
                  <p>Register children to view current nutrition status distribution.</p>
                </div>
              ) : (
                <div className="grid grid-cols-12 gap-2 items-center my-auto">
                  <div className="col-span-7 h-52 relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={2}
                          stroke="#ffffff"
                          strokeWidth={2}
                        >
                          {donutData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
                        {childStatusSummary.total}
                      </span>
                      <span className="text-[11px] text-slate-500 mt-0.5">Children</span>
                    </div>
                  </div>

                  <div className="col-span-5 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm bg-[#16A34A] shrink-0" />
                      <span className="text-slate-700 font-medium tabular-nums">
                        Healthy – {childStatusSummary.healthy}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm bg-[#EAB308] shrink-0" />
                      <span className="text-slate-700 font-medium tabular-nums">
                        At Risk – {childStatusSummary.atRisk}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm bg-[#EF4444] shrink-0" />
                      <span className="text-slate-700 font-medium tabular-nums">
                        Malnourished – {childStatusSummary.malnourished}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* AI Features Card */}
            <div className="lg:col-span-3 bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-[#176B45] shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-slate-900">AI Features</h3>
              </div>

              <div className="space-y-2.5 my-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('meal_planner')}
                  className="w-full p-3 rounded-xl bg-[#F7FAF7] border border-slate-200 hover:border-[#228B5A] flex items-center justify-between gap-2.5 text-left transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#DDF5E7] text-[#176B45] flex items-center justify-center shrink-0">
                    <Utensils className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-slate-900">AI Meal Planner</span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      Balanced, local &amp; seasonal plans
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('food_analyzer')}
                  className="w-full p-3 rounded-xl bg-[#F7FAF7] border border-slate-200 hover:border-[#228B5A] flex items-center justify-between gap-2.5 text-left transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#DDF5E7] text-[#176B45] flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-slate-900">
                      Food Image Analyzer
                    </span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      Upload meal photo for insights
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('poshan_mitra')}
                  className="w-full p-3 rounded-xl bg-[#F7FAF7] border border-slate-200 hover:border-[#228B5A] flex items-center justify-between gap-2.5 text-left transition-colors"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#DDF5E7] text-[#176B45] flex items-center justify-center shrink-0">
                    <Mic className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-slate-900">
                      Kannada Voice Assistant
                    </span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      ಆಹಾರ ಮತ್ತು ಆರೈಕೆ ಬಗ್ಗೆ ಕೇಳಿ
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>
          </section>

          {/* ROW 4: Today's Meal Plan + Malnutrition Risk Alerts + Gamified Nutrition Learning */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Today's Meal Plan */}
            <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-[#176B45]" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Today&rsquo;s Meal Plan
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('meal_planner')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#176B45] hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Suggested (Local)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {todaysMealSlots.map((slot, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveTab('meal_planner')}
                    className="p-3 rounded-xl bg-[#F8FBF8] border border-slate-200/90 hover:border-[#228B5A] text-left flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 transition-colors"
                  >
                    <img
                      src={slot.thumb}
                      alt={slot.mealName}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">{slot.slot}</p>
                      <p className="text-[11px] text-slate-600 leading-snug line-clamp-2 mt-0.5">
                        {slot.mealName}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Malnutrition Risk Alerts */}
            <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-4 h-4 text-red-600 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-red-700 truncate">
                    Malnutrition Risk Alerts ({openAlerts.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAlertsSubTab('alerts');
                    setActiveTab('alerts');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#176B45] whitespace-nowrap shrink-0"
                >
                  View All
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {openAlerts.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No open screening flags right now.
                </div>
              ) : (
                <div className="space-y-2">
                  {openAlerts.slice(0, 3).map((alert) => {
                    const child = childrenList.find((c) => c.childId === alert.childId);
                    const ageLabel = child
                      ? formatAgeDisplay(calculateAgeInDays(child.dateOfBirth))
                      : '';
                    return (
                      <button
                        key={alert.alertId}
                        type="button"
                        onClick={() => {
                          setAlertsSubTab('alerts');
                          setActiveTab('alerts');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#FDFBF9] border border-slate-200/80 hover:border-red-300 flex items-center justify-between gap-2 text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-7 h-7 rounded-full bg-[#DDF5E7] text-[#176B45] text-xs font-bold flex items-center justify-center shrink-0">
                            {alert.childName.charAt(0)}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {alert.childName}{' '}
                              {ageLabel && (
                                <span className="font-normal text-slate-500">({ageLabel})</span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-600 truncate">
                              {alert.alertType.replace('_', ' ')}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded whitespace-nowrap shrink-0 ${
                            alert.severity === 'high'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {alert.severity === 'high' ? 'High Risk' : 'At Risk'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-[10px] text-slate-500 mt-2">
                Screening indicators support ANM/PHC follow-up and are not a medical diagnosis.
              </p>
            </div>

            {/* Gamified Nutrition Learning */}
            <div className="lg:col-span-3 bg-gradient-to-br from-[#F2FAF4] to-[#E3F4E8] border border-[#CBE8D4] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
              <div className="flex items-center gap-2 mb-2">
                <Gamepad2 className="w-4 h-4 text-[#176B45]" />
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Gamified Nutrition Learning
                </h3>
              </div>

              <div className="grid grid-cols-12 gap-3 items-center mt-1">
                <div className="col-span-7 space-y-3">
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Fun games, stories &amp; quizzes on healthy food!
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('learning')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#176B45] text-white text-xs font-semibold hover:bg-[#228B5A] transition-colors whitespace-nowrap"
                  >
                    Play Now
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="col-span-5">
                  <img
                    src="/src/assets/images/indian_child_learning_1796364591502.jpg"
                    alt="Children playing nutrition learning games"
                    referrerPolicy="no-referrer"
                    className="w-full h-24 object-cover rounded-xl border border-white shadow-sm"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* ROW 5: Quick Actions Strip */}
          <section className="bg-white border border-slate-200/90 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 shrink-0">
              <Zap className="w-4 h-4 text-[#176B45]" />
              <span>Quick Actions</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('children')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F8FBF8] hover:border-[#228B5A] hover:text-[#176B45] text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#176B45]" />
                Register Child
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('growth')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F8FBF8] hover:border-[#228B5A] hover:text-[#176B45] text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap"
              >
                <Ruler className="w-3.5 h-3.5 text-[#176B45]" />
                Record Growth
              </button>

              <button
                type="button"
                onClick={() => {
                  setAlertsSubTab('reports');
                  setActiveTab('alerts');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F8FBF8] hover:border-[#228B5A] hover:text-[#176B45] text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-[#176B45]" />
                Generate Report
              </button>

              <button
                type="button"
                onClick={() => {
                  setAlertsSubTab('follow_ups');
                  setActiveTab('alerts');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F8FBF8] hover:border-[#228B5A] hover:text-[#176B45] text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap"
              >
                <CalendarCheck className="w-3.5 h-3.5 text-[#176B45]" />
                Follow-up Schedule ({upcomingFollowUps.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('centre')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F8FBF8] hover:border-[#228B5A] hover:text-[#176B45] text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap"
              >
                <Package className="w-3.5 h-3.5 text-[#176B45]" />
                Food Stock &amp; Prices ({foodDatabase.length})
              </button>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'children' && <ChildRegistryModule />}
      {activeTab === 'growth' && <GrowthMonitoringModule />}
      {activeTab === 'meal_planner' && <AiMealPlannerModule />}
      {activeTab === 'food_analyzer' && <FoodAnalyzerModule />}
      {activeTab === 'poshan_mitra' && <PoshanMitraModule />}

      {activeTab === 'learning' && (
        <div className="space-y-5">
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setLearningSubTab('games')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                learningSubTab === 'games'
                  ? 'bg-[#176B45] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Interactive Nutrition Games
            </button>
            <button
              type="button"
              onClick={() => setLearningSubTab('lessons')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                learningSubTab === 'lessons'
                  ? 'bg-[#176B45] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Parent &amp; Worker Lessons
            </button>
          </div>
          {learningSubTab === 'games' ? <NutritionGamesModule /> : <LearningCentreModule />}
        </div>
      )}

      {activeTab === 'alerts' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setAlertsSubTab('alerts')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                alertsSubTab === 'alerts'
                  ? 'bg-[#176B45] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Risk Alerts ({openAlerts.length})
            </button>
            <button
              type="button"
              onClick={() => setAlertsSubTab('follow_ups')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                alertsSubTab === 'follow_ups'
                  ? 'bg-[#176B45] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Follow-Ups ({upcomingFollowUps.length})
            </button>
            <button
              type="button"
              onClick={() => setAlertsSubTab('reports')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                alertsSubTab === 'reports'
                  ? 'bg-[#176B45] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Centre Reports (CSV)
            </button>
          </div>

          {alertsSubTab === 'alerts' && <AlertsFollowUpsModule mode="alerts" />}
          {alertsSubTab === 'follow_ups' && <AlertsFollowUpsModule mode="follow_ups" />}
          {alertsSubTab === 'reports' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Centre Nutrition Reports</h2>
                  <p className="text-sm text-slate-600">
                    Export centre-scoped growth and consent records for monthly Anganwadi coordination.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportCsvReport}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-xl hover:bg-[#228B5A]"
                >
                  <Download className="w-4 h-4" />
                  Download CSV Report
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                  <p className="text-xs text-slate-500">Growth Coverage</p>
                  <p className="text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {childrenList.length - pendingMeasurements.length} / {childrenList.length} Current
                  </p>
                </div>
                <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                  <p className="text-xs text-slate-500">Open Screening Flags</p>
                  <p className="text-lg font-bold text-amber-800 tabular-nums mt-1">
                    {openAlerts.length}
                  </p>
                </div>
                <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                  <p className="text-xs text-slate-500">Scheduled Follow-Ups</p>
                  <p className="text-lg font-bold text-[#176B45] tabular-nums mt-1">
                    {upcomingFollowUps.length}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'centre' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="md:col-span-2">
              <h2 className="text-xl font-bold text-slate-900">
                {activeCentre?.name || 'Assigned Anganwadi Centre'}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {activeCentre
                  ? `${activeCentre.villageOrWard}, ${activeCentre.taluk}, ${activeCentre.district} · Code: ${activeCentre.code}`
                  : 'Centre details loaded from your assigned Anganwadi record.'}
              </p>
              {activeCentre?.address && (
                <p className="text-xs text-slate-500 mt-2">{activeCentre.address}</p>
              )}
            </div>
            <div className="p-4 bg-[#EAF7EF] border border-[#CDEBD8] rounded-xl flex flex-col justify-center">
              <p className="text-xs font-medium text-slate-600">Pending Growth Checks (&gt;30 days)</p>
              <p className="text-2xl font-extrabold text-[#176B45] tabular-nums mt-1">
                {pendingMeasurements.length} Children
              </p>
              {pendingMeasurements.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('growth')}
                  className="mt-2 text-xs font-semibold text-[#176B45] hover:underline text-left"
                >
                  Record Measurements &rarr;
                </button>
              )}
            </div>
          </div>

          <AffordableFoodsModule />
        </div>
      )}

      {activeTab === 'settings' && <ProfileSettingsModule />}
    </DashboardLayout>
  );
}
