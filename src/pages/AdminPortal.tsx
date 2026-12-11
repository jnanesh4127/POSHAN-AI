import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  Baby,
  Database,
  BookOpen,
  BarChart3,
  AlertTriangle,
  GraduationCap,
  Settings,
  Plus,
  Trash2,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { DashboardLayout, type NavItem } from '../layouts/DashboardLayout.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import {
  adminUpdateUserRole,
  deleteRecipeItem,
  makeSafeId,
  saveCentre,
  saveLearningContentItem,
  saveRecipeItem,
} from '../services/firestoreService.ts';
import { ChildRegistryModule } from '../components/modules/ChildRegistryModule.tsx';
import { AffordableFoodsModule } from '../components/modules/AffordableFoodsModule.tsx';
import { AlertsFollowUpsModule } from '../components/modules/AlertsFollowUpsModule.tsx';
import type { AnganwadiCentre, LearningContentItem, RecipeItem, UserRole } from '../types/index.ts';

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'centres', label: 'Centres', icon: Building2 },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'children', label: 'Children', icon: Baby },
  { id: 'food_db', label: 'Food Database', icon: Database },
  { id: 'recipes', label: 'Recipes', icon: BookOpen },
  { id: 'analytics', label: 'Nutrition Analytics', icon: BarChart3 },
  { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
  { id: 'learning_content', label: 'Learning Content', icon: GraduationCap },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PIE_COLORS = ['#176B45', '#228B5A', '#D97706', '#DC2626', '#64748B'];

export function AdminPortal() {
  const [activeTab, setActiveTab] = useState('overview');
  const { firebaseUser, isSandboxMode } = useAuth();
  const {
    centres,
    users,
    childrenList,
    growthRecords,
    mealPlans,
    alerts,
    recipes,
    learningContent,
    learningProgress,
    auditLogs,
    seedDemo,
    refreshData,
  } = useData();

  const [centreFilter, setCentreFilter] = useState('all');
  const [seeding, setSeeding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [newCentre, setNewCentre] = useState({
    name: '',
    code: '',
    district: 'Bengaluru Rural',
    taluk: '',
    villageOrWard: '',
    address: '',
  });

  const [newRecipe, setNewRecipe] = useState({
    title: '',
    kannadaTitle: '',
    ageGroup: '1-3y' as RecipeItem['ageGroup'],
    prepTimeMinutes: 15,
    estimatedCostInr: 10,
    ingredients: '',
    steps: '',
    safetyNote: '',
  });

  const [newLesson, setNewLesson] = useState({
    title: '',
    kannadaTitle: '',
    category: 'lesson' as LearningContentItem['category'],
    summary: '',
    kannadaSummary: '',
    ageGroup: '1-6 years',
  });

  const filteredChildren = useMemo(
    () =>
      centreFilter === 'all'
        ? childrenList
        : childrenList.filter((c) => c.centreId === centreFilter),
    [childrenList, centreFilter],
  );

  const filteredAlerts = useMemo(
    () =>
      centreFilter === 'all'
        ? alerts
        : alerts.filter((a) => a.centreId === centreFilter),
    [alerts, centreFilter],
  );

  const workerCount = users.filter((u) => u.role === 'worker').length;

  const alertStatusDist = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of filteredAlerts) {
      counts[a.status] = (counts[a.status] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name: name.replace('_', ' '), value }));
  }, [filteredAlerts]);

  const moduleUsageData = useMemo(() => {
    return [
      { name: 'Children', count: filteredChildren.length },
      { name: 'Growth Logs', count: growthRecords.length },
      { name: 'Meal Plans', count: mealPlans.length },
      { name: 'Alerts', count: filteredAlerts.length },
      { name: 'Learners', count: learningProgress.length },
    ];
  }, [filteredChildren, growthRecords, mealPlans, filteredAlerts, learningProgress]);

  const handleSeedDemo = async () => {
    if (isSandboxMode) {
      setMsg('Demo dataset is already active in Sandbox Mode.');
      return;
    }
    setSeeding(true);
    setMsg(null);
    try {
      await seedDemo();
      setMsg('Successfully seeded clearly labelled demonstration dataset into Cloud Firestore.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Demo seeding failed.');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSandboxMode || !firebaseUser) return;
    const c: Omit<AnganwadiCentre, 'createdAt' | 'updatedAt'> = {
      centreId: makeSafeId('centre'),
      name: newCentre.name.trim(),
      code: newCentre.code.trim(),
      district: newCentre.district.trim(),
      taluk: newCentre.taluk.trim(),
      villageOrWard: newCentre.villageOrWard.trim(),
      address: newCentre.address.trim(),
      workerIds: [],
      isActive: true,
      isDemo: false,
    };
    await saveCentre(c, true, firebaseUser.uid);
    await refreshData();
    setNewCentre({ name: '', code: '', district: 'Bengaluru Rural', taluk: '', villageOrWard: '', address: '' });
    setMsg(`Created centre ${c.name}.`);
  };

  const handleRoleUpdate = async (uid: string, role: UserRole, centreId: string) => {
    if (isSandboxMode || !firebaseUser) return;
    await adminUpdateUserRole(uid, { role, centreId, requestedRole: 'none' }, firebaseUser.uid);
    await refreshData();
    setMsg(`Updated user role to ${role}.`);
  };

  const handleAddRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSandboxMode || !firebaseUser) return;
    const item: Omit<RecipeItem, 'updatedAt'> = {
      recipeId: makeSafeId('rec'),
      title: newRecipe.title.trim(),
      kannadaTitle: newRecipe.kannadaTitle.trim(),
      ageGroup: newRecipe.ageGroup,
      prepTimeMinutes: Number(newRecipe.prepTimeMinutes),
      estimatedCostInr: Number(newRecipe.estimatedCostInr),
      ingredients: newRecipe.ingredients.split(',').map((s) => s.trim()).filter(Boolean),
      steps: newRecipe.steps.split('.').map((s) => s.trim()).filter(Boolean),
      safetyNote: newRecipe.safetyNote.trim(),
      isActive: true,
      isDemo: false,
    };
    await saveRecipeItem(item, true, firebaseUser.uid);
    await refreshData();
    setMsg(`Saved recipe ${item.title}.`);
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSandboxMode || !firebaseUser) return;
    const item: Omit<LearningContentItem, 'updatedAt'> = {
      contentId: makeSafeId('lc'),
      title: newLesson.title.trim(),
      kannadaTitle: newLesson.kannadaTitle.trim(),
      category: newLesson.category,
      summary: newLesson.summary.trim(),
      kannadaSummary: newLesson.kannadaSummary.trim(),
      ageGroup: newLesson.ageGroup.trim(),
      isActive: true,
      isDemo: false,
    };
    await saveLearningContentItem(item);
    await refreshData();
    setMsg(`Saved educational content: ${item.title}.`);
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      portalTitle="System Administrator Portal"
      headerTitle="System Administrator Dashboard"
      headerSubtitle={`Managing ${centres.length} Anganwadi Centre${centres.length === 1 ? '' : 's'} · Karnataka`}
      onOpenSettings={() => setActiveTab('settings')}
    >
      {msg && (
        <div className="mb-5 p-3.5 bg-[#DDF5E7] border border-[#228B5A]/30 rounded-xl text-sm text-[#176B45]">
          {msg}
        </div>
      )}

      {(activeTab === 'overview' || activeTab === 'analytics') && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {activeTab === 'overview' ? 'Administrator Overview' : 'System Nutrition Analytics'}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                System-wide monitoring across Karnataka Anganwadi centres, workers, and child health records.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={centreFilter}
                onChange={(e) => setCentreFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">All Centres ({centres.length})</option>
                {centres.map((c) => (
                  <option key={c.centreId} value={c.centreId}>
                    {c.name}
                  </option>
                ))}
              </select>
              {!isSandboxMode && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedDemo()}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B45] text-white text-xs font-semibold rounded-lg hover:bg-[#228B5A] disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {seeding ? 'Seeding Demo Data...' : 'Seed Demo Dataset'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Centres', value: centres.length },
              { label: 'Workers', value: workerCount },
              { label: 'Children', value: filteredChildren.length },
              { label: 'Growth Logs', value: growthRecords.length },
              { label: 'Meal Plans', value: mealPlans.length },
              { label: 'Alerts', value: filteredAlerts.length },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Platform Activity Across Modules
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={moduleUsageData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Records" fill="#176B45" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Screening Alert Status Distribution
              </h3>
              <div className="h-64">
                {alertStatusDist.length === 0 ? (
                  <p className="text-sm text-slate-500 pt-16 text-center">No alerts recorded yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={alertStatusDist}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={80}
                        label
                      >
                        {alertStatusDist.map((_entry, index) => (
                          <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'centres' && (
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-slate-900">Manage Anganwadi Centres</h2>
          {!isSandboxMode && (
            <form
              onSubmit={(e) => void handleCreateCentre(e)}
              className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                placeholder="Centre Name"
                value={newCentre.name}
                onChange={(e) => setNewCentre({ ...newCentre, name: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Centre Code (e.g., KA-BLR-009)"
                value={newCentre.code}
                onChange={(e) => setNewCentre({ ...newCentre, code: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="District"
                value={newCentre.district}
                onChange={(e) => setNewCentre({ ...newCentre, district: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Taluk"
                value={newCentre.taluk}
                onChange={(e) => setNewCentre({ ...newCentre, taluk: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Village / Ward"
                value={newCentre.villageOrWard}
                onChange={(e) => setNewCentre({ ...newCentre, villageOrWard: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg"
              >
                <Plus className="w-4 h-4" />
                Add Centre
              </button>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {centres.map((c) => (
              <div key={c.centreId} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="font-bold text-slate-900">{c.name}</p>
                <p className="text-xs text-[#176B45] font-mono-tabular mt-0.5">{c.code}</p>
                <p className="text-xs text-slate-600 mt-2">
                  {c.villageOrWard}, {c.taluk}, {c.district}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">User &amp; Role Management</h2>
            <p className="text-xs text-slate-500">
              Only Administrators may assign Worker or Admin roles.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Current Role</th>
                  <th className="py-3 px-4">Assigned Centre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">
                        {u.email} {u.requestedRole === 'worker' ? '· Requested Worker Access' : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        disabled={isSandboxMode}
                        onChange={(e) =>
                          void handleRoleUpdate(
                            u.uid,
                            e.target.value as UserRole,
                            u.centreId || centres[0]?.centreId || '',
                          )
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="parent">Parent</option>
                        <option value="worker">Anganwadi Worker</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {u.centreId || 'Unassigned'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'children' && <ChildRegistryModule />}
      {activeTab === 'food_db' && <AffordableFoodsModule />}

      {activeTab === 'recipes' && (
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-slate-900">Manage Nutrition Recipes</h2>
          {!isSandboxMode && (
            <form
              onSubmit={(e) => void handleAddRecipe(e)}
              className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                placeholder="Recipe Title"
                value={newRecipe.title}
                onChange={(e) => setNewRecipe({ ...newRecipe, title: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Kannada Title"
                value={newRecipe.kannadaTitle}
                onChange={(e) => setNewRecipe({ ...newRecipe, kannadaTitle: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <select
                value={newRecipe.ageGroup}
                onChange={(e) =>
                  setNewRecipe({ ...newRecipe, ageGroup: e.target.value as RecipeItem['ageGroup'] })
                }
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="6-12m">6–12 Months</option>
                <option value="1-3y">1–3 Years</option>
                <option value="3-6y">3–6 Years</option>
              </select>
              <input
                type="text"
                required
                placeholder="Ingredients (comma separated)"
                value={newRecipe.ingredients}
                onChange={(e) => setNewRecipe({ ...newRecipe, ingredients: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg md:col-span-2"
              />
              <input
                type="number"
                required
                placeholder="Est. Cost ₹"
                value={newRecipe.estimatedCostInr}
                onChange={(e) => setNewRecipe({ ...newRecipe, estimatedCostInr: Number(e.target.value) })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Preparation steps (period separated)"
                value={newRecipe.steps}
                onChange={(e) => setNewRecipe({ ...newRecipe, steps: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg md:col-span-2"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg"
              >
                Save Recipe
              </button>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recipes.map((r) => (
              <div key={r.recipeId} className="bg-white border border-slate-200 rounded-xl p-4 flex justify-between items-start gap-3">
                <div>
                  <p className="font-bold text-slate-900">{r.title}</p>
                  <p className="text-xs text-[#176B45]">{r.kannadaTitle}</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Age {r.ageGroup} · ₹{r.estimatedCostInr} (illustrative)
                  </p>
                </div>
                {!isSandboxMode && (
                  <button
                    type="button"
                    onClick={() => void deleteRecipeItem(r.recipeId).then(() => refreshData())}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                    title="Delete recipe"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'alerts' && <AlertsFollowUpsModule mode="alerts" />}

      {activeTab === 'learning_content' && (
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-slate-900">Manage Educational Content</h2>
          {!isSandboxMode && (
            <form
              onSubmit={(e) => void handleAddLesson(e)}
              className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-3"
            >
              <input
                type="text"
                required
                placeholder="Lesson Title (English)"
                value={newLesson.title}
                onChange={(e) => setNewLesson({ ...newLesson, title: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Kannada Title (ಕನ್ನಡ)"
                value={newLesson.kannadaTitle}
                onChange={(e) => setNewLesson({ ...newLesson, kannadaTitle: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Summary (English)"
                value={newLesson.summary}
                onChange={(e) => setNewLesson({ ...newLesson, summary: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Kannada Summary"
                value={newLesson.kannadaSummary}
                onChange={(e) => setNewLesson({ ...newLesson, kannadaSummary: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg w-fit"
              >
                Publish Learning Card
              </button>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {learningContent.map((lc) => (
              <div key={lc.contentId} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                <p className="font-bold text-slate-900">{lc.title}</p>
                <p className="text-xs text-[#176B45]">{lc.kannadaTitle}</p>
                <p className="text-xs text-slate-600">{lc.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-2">System Audit Logs (Immutable)</h2>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No audit entries logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {auditLogs.slice(0, 20).map((log) => (
                  <div key={log.logId} className="py-2.5 flex justify-between gap-4">
                    <div>
                      <span className="font-semibold text-slate-900">{log.action}</span>{' '}
                      <span className="text-slate-500">
                        ({log.targetCollection}/{log.targetId})
                      </span>
                      {log.summary && <p className="text-slate-600">{log.summary}</p>}
                    </div>
                    <span className="text-slate-500 uppercase">{log.actorRole}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
