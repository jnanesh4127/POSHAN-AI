import { useState } from 'react';
import {
  Home,
  Baby,
  ChefHat,
  Camera,
  Mic,
  Gamepad2,
  BookOpen,
  UserCircle,
  CheckCircle2,
} from 'lucide-react';
import { DashboardLayout, type NavItem } from '../layouts/DashboardLayout.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useData } from '../contexts/DataContext.tsx';
import { calculateAgeInDays, formatAgeDisplay } from '../utils/whoGrowthStandards.ts';
import { updateMealPlanCompletion } from '../services/firestoreService.ts';
import { GrowthCharts } from '../components/charts/GrowthCharts.tsx';
import { AiMealPlannerModule } from '../components/modules/AiMealPlannerModule.tsx';
import { FoodAnalyzerModule } from '../components/modules/FoodAnalyzerModule.tsx';
import { PoshanMitraModule } from '../components/modules/PoshanMitraModule.tsx';
import { NutritionGamesModule } from '../components/games/NutritionGamesModule.tsx';
import { LearningCentreModule } from '../components/modules/LearningCentreModule.tsx';
import { ProfileSettingsModule } from '../components/modules/ProfileSettingsModule.tsx';
import { AffordableFoodsModule } from '../components/modules/AffordableFoodsModule.tsx';

const PARENT_NAV: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'my_child', label: 'My Child', icon: Baby },
  { id: 'meal_plans', label: 'Meal Plans', icon: ChefHat },
  { id: 'food_analyzer', label: 'Food Analyzer', icon: Camera },
  { id: 'poshan_mitra', label: 'POSHAN Mitra', icon: Mic },
  { id: 'games', label: 'Nutrition Games', icon: Gamepad2 },
  { id: 'learning', label: 'Learning Centre', icon: BookOpen },
  { id: 'profile', label: 'Profile', icon: UserCircle },
];

export function ParentPortal() {
  const [activeTab, setActiveTab] = useState('home');
  const [uiLang, setUiLang] = useState<'en' | 'kn'>('en');
  const { isSandboxMode } = useAuth();
  const { childrenList, growthRecords, mealPlans, centres, setLocalMealPlans } = useData();

  const myChild = childrenList[0] || null;
  const activeCentre = centres[0];
  const childGrowth = myChild
    ? growthRecords.filter((g) => g.childId === myChild.childId)
    : [];
  const latestPlan = myChild
    ? mealPlans.find((m) => m.childId === myChild.childId) || mealPlans[0]
    : null;

  const togglePrepared = async (slot: string) => {
    if (!latestPlan) return;
    const exists = latestPlan.completedMeals?.includes(slot);
    const next = exists
      ? latestPlan.completedMeals.filter((s) => s !== slot)
      : [...(latestPlan.completedMeals || []), slot];
    const nextStatus = next.length >= latestPlan.meals.length ? 'completed' : 'active';
    setLocalMealPlans((prev) =>
      prev.map((p) =>
        p.planId === latestPlan.planId
          ? { ...p, completedMeals: next, status: nextStatus }
          : p,
      ),
    );
    if (!isSandboxMode) {
      await updateMealPlanCompletion(latestPlan.planId, next, nextStatus);
    }
  };

  return (
    <DashboardLayout
      navItems={PARENT_NAV}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      portalTitle="Parent Family Portal"
      headerTitle={uiLang === 'kn' ? 'ಪೋಷಕರ ಕುಟುಂಬ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Parent Family Dashboard'}
      headerSubtitle={
        activeCentre
          ? `${activeCentre.name} · ${activeCentre.district}`
          : 'Karnataka Child Growth & Meal Hub'
      }
      uiLang={uiLang}
      onChangeUiLang={setUiLang}
      onOpenVoiceAssistant={() => setActiveTab('poshan_mitra')}
      onOpenSettings={() => setActiveTab('profile')}
    >
      {activeTab === 'home' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="md:col-span-2 space-y-2">
              <h1 className="text-2xl font-bold text-slate-900">
                Welcome to Your Family Nutrition Hub
              </h1>
              <p className="text-sm text-slate-600">
                Track your child&rsquo;s healthy growth, view affordable daily Karnataka meals, ask POSHAN Mitra in Kannada, and play nutrition games together.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('poshan_mitra')}
                  className="px-4 py-2 bg-[#176B45] text-white text-xs font-semibold rounded-lg hover:bg-[#228B5A]"
                >
                  Ask POSHAN Mitra (ಕನ್ನಡ / English)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('games')}
                  className="px-4 py-2 bg-[#DDF5E7] text-[#176B45] text-xs font-semibold rounded-lg hover:bg-[#c8edd8]"
                >
                  Play Kids Games
                </button>
              </div>
            </div>
            <img
              src="/src/assets/images/parent_child_kitchen_1796364592612.jpg"
              alt="Parent cooking nutritious Karnataka meal"
              referrerPolicy="no-referrer"
              className="w-full h-44 object-cover rounded-xl border border-slate-200"
            />
          </div>

          {!myChild ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
              No child profile is linked to your account yet. Ask your Anganwadi Worker to register your child using your email address, or explore our Learning Centre, POSHAN Mitra, and Affordable Food tips from the sidebar.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Registered Child: {myChild.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('my_child')}
                    className="text-xs font-semibold text-[#176B45] hover:underline"
                  >
                    Growth Progress &rarr;
                  </button>
                </div>
                <p className="text-xs text-slate-600">
                  Age: {formatAgeDisplay(calculateAgeInDays(myChild.dateOfBirth))} · Allergies:{' '}
                  {myChild.allergies.length ? myChild.allergies.join(', ') : 'None'}
                </p>
                {childGrowth[0] && (
                  <p className="text-sm font-semibold text-slate-800 tabular-nums">
                    Latest Measurement: {childGrowth[0].weightKg} kg · {childGrowth[0].heightCm} cm ({childGrowth[0].measurementDate})
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Today&rsquo;s Recommended Meals
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('meal_plans')}
                    className="text-xs font-semibold text-[#176B45] hover:underline"
                  >
                    Full Planner &rarr;
                  </button>
                </div>
                {!latestPlan ? (
                  <p className="text-xs text-slate-500">No active meal plan yet.</p>
                ) : (
                  <div className="space-y-2">
                    {latestPlan.meals.slice(0, 3).map((m, i) => {
                      const done = latestPlan.completedMeals?.includes(m.slot);
                      return (
                        <div
                          key={i}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-[#F7FAF7] border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[#176B45]">{m.slot}:</span>{' '}
                            <span className="font-medium text-slate-900">{m.mealName}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void togglePrepared(m.slot)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded ${
                              done ? 'bg-[#176B45] text-white' : 'border border-slate-300 text-slate-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {done ? 'Consumed' : 'Mark Done'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <AffordableFoodsModule />
        </div>
      )}

      {activeTab === 'my_child' && (
        <div className="space-y-6">
          {!myChild ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
              No linked child record found for your account.
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-xl font-bold text-slate-900">{myChild.name}</h2>
                <p className="text-sm text-slate-600 mt-1">
                  DOB: {myChild.dateOfBirth} ({formatAgeDisplay(calculateAgeInDays(myChild.dateOfBirth))}) ·{' '}
                  Locality: {myChild.locality} · Consent: {myChild.consentStatus}
                </p>
              </div>
              <GrowthCharts sex={myChild.sex} records={childGrowth} />
            </>
          )}
        </div>
      )}

      {activeTab === 'meal_plans' && <AiMealPlannerModule allowGenerate={Boolean(myChild)} />}
      {activeTab === 'food_analyzer' && <FoodAnalyzerModule />}
      {activeTab === 'poshan_mitra' && <PoshanMitraModule />}
      {activeTab === 'games' && <NutritionGamesModule />}
      {activeTab === 'learning' && <LearningCentreModule />}
      {activeTab === 'profile' && <ProfileSettingsModule />}
    </DashboardLayout>
  );
}
