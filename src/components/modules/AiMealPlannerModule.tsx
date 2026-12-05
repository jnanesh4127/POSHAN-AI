import React, { useMemo, useState } from 'react';
import {
  ChefHat,
  RefreshCw,
  Save,
  Printer,
  CheckCircle2,
  BookOpen,
  Baby,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useData } from '../../contexts/DataContext.tsx';
import { calculateAgeInDays, formatAgeDisplay } from '../../utils/whoGrowthStandards.ts';
import { requestAiMealPlan, type GeneratedMealPlanResponse } from '../../services/apiClient.ts';
import { makeSafeId, saveMealPlan, updateMealPlanCompletion } from '../../services/firestoreService.ts';
import type { MealPlan, MealSlotItem } from '../../types/index.ts';

export function AiMealPlannerModule({ allowGenerate = true }: { allowGenerate?: boolean }) {
  const { firebaseUser, profile, isSandboxMode } = useAuth();
  const { childrenList, mealPlans, setLocalMealPlans, refreshData } = useData();

  const [selectedChildId, setSelectedChildId] = useState(childrenList[0]?.childId || '');
  const activeChild = useMemo(
    () => childrenList.find((c) => c.childId === selectedChildId) || childrenList[0] || null,
    [childrenList, selectedChildId],
  );

  const [budgetInr, setBudgetInr] = useState(45);
  const [budgetPeriod, setBudgetPeriod] = useState<'daily' | 'weekly'>('daily');
  const [availableIngredients, setAvailableIngredients] = useState(
    'Ragi flour, Sona Masoori rice, Green gram, Palak, Carrot, Banana',
  );
  const [region, setRegion] = useState('Karnataka (Rural & Urban Anganwadi)');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedMealPlanResponse | null>(null);
  const [recipeModal, setRecipeModal] = useState<MealSlotItem | null>(null);

  const ageMonths = activeChild
    ? Math.floor(calculateAgeInDays(activeChild.dateOfBirth) / 30.4375)
    : 24;

  const childPlans = useMemo(
    () => mealPlans.filter((m) => !activeChild || m.childId === activeChild.childId),
    [mealPlans, activeChild],
  );

  const handleGenerate = async () => {
    if (!activeChild) return;
    setError(null);
    setSuccessMsg(null);

    if (isSandboxMode || !firebaseUser) {
      setError(
        'Please sign in with a verified Google or Email account to run live Gemini AI meal plan generation grounded in our Karnataka food database.',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await requestAiMealPlan({
        childId: activeChild.childId,
        childName: activeChild.name,
        ageMonths,
        sex: activeChild.sex,
        dietaryPreferences: activeChild.dietaryPreferences,
        allergies: activeChild.allergies,
        dietaryRestrictions: activeChild.dietaryRestrictions,
        availableIngredients: availableIngredients
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        budgetInr,
        budgetPeriod,
        region,
        language: profile?.preferredLanguage || 'en',
      });
      setGenerated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate meal plan.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePlan = async () => {
    if (!generated || !activeChild) return;
    setSaving(true);
    setError(null);
    const uid = firebaseUser?.uid || 'demo_worker_lakshmi';
    const planId = makeSafeId('mp');
    const newPlan: Omit<MealPlan, 'createdAt' | 'updatedAt'> = {
      planId,
      childId: activeChild.childId,
      centreId: activeChild.centreId,
      parentId: activeChild.parentId || '',
      workerIds: activeChild.workerIds || [uid],
      generatedBy: uid,
      planType: generated.planType,
      date: new Date().toISOString().split('T')[0],
      dailyBudgetInr: budgetPeriod === 'weekly' ? Math.round(budgetInr / 7) : budgetInr,
      meals: generated.meals,
      completedMeals: [],
      estimatedDailyCost: generated.estimatedDailyCost,
      nutritionReference: generated.nutritionReference,
      safetyPrecautions: generated.safetyPrecautions,
      status: 'active',
      isDemo: isSandboxMode,
    };

    try {
      if (isSandboxMode) {
        setLocalMealPlans((prev) => [newPlan as MealPlan, ...prev]);
      } else {
        await saveMealPlan(newPlan, profile?.role || 'worker');
        await refreshData();
      }
      setSuccessMsg('Meal plan saved to Firestore.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save meal plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMealCompleted = async (plan: MealPlan, slot: string) => {
    const exists = plan.completedMeals?.includes(slot);
    const nextCompleted = exists
      ? (plan.completedMeals || []).filter((s) => s !== slot)
      : [...(plan.completedMeals || []), slot];
    const nextStatus =
      nextCompleted.length >= plan.meals.length && plan.meals.length > 0 ? 'completed' : 'active';

    setLocalMealPlans((prev) =>
      prev.map((p) =>
        p.planId === plan.planId
          ? { ...p, completedMeals: nextCompleted, status: nextStatus }
          : p,
      ),
    );
    if (!isSandboxMode) {
      try {
        await updateMealPlanCompletion(plan.planId, nextCompleted, nextStatus);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update meal status.');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">AI-Powered Local Meal Planner</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Age-appropriate Karnataka meals grounded in verified food nutrition data, allergy safeguards, and family budgets.
          </p>
        </div>
        <select
          value={activeChild?.childId || ''}
          onChange={(e) => {
            setSelectedChildId(e.target.value);
            setGenerated(null);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-medium"
        >
          {childrenList.map((c) => (
            <option key={c.childId} value={c.childId}>
              {c.name} · {formatAgeDisplay(calculateAgeInDays(c.dateOfBirth))}
            </option>
          ))}
        </select>
      </div>

      {activeChild && allowGenerate && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="text-sm">
              <span className="font-semibold text-slate-900">{activeChild.name}</span>
              <span className="text-slate-500">
                {' '}· Age {ageMonths} months · Allergies:{' '}
                <strong className="text-red-700">
                  {activeChild.allergies.length ? activeChild.allergies.join(', ') : 'None'}
                </strong>
              </span>
            </div>
            <span className="text-xs text-[#176B45] font-medium">
              {ageMonths < 6
                ? 'Under 6 months: Breastfeeding guidance mode'
                : ageMonths <= 24
                  ? '6–24 months: Soft complementary feeding mode'
                  : '25–72 months: Preschool balanced meal mode'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Budget (INR, Illustrative)
              </label>
              <input
                type="number"
                min="10"
                max="3000"
                value={budgetInr}
                onChange={(e) => setBudgetInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Period</label>
              <select
                value={budgetPeriod}
                onChange={(e) => setBudgetPeriod(e.target.value as 'daily' | 'weekly')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="daily">Daily Budget</option>
                <option value="weekly">Weekly Budget</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Region</label>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Available Local Ingredients
              </label>
              <input
                type="text"
                value={availableIngredients}
                onChange={(e) => setAvailableIngredients(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A] disabled:opacity-60"
            >
              <ChefHat className="w-4 h-4" />
              {loading ? 'Generating Plan...' : 'Generate Meal Plan'}
            </button>

            {generated && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGenerate()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
                >
                  <RefreshCw className="w-4 h-4" />
                  Regenerate
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSavePlan()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#DDF5E7] text-[#176B45] text-sm font-medium rounded-lg hover:bg-[#c8edd8]"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Meal Plan'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 ml-auto"
            >
              <Printer className="w-4 h-4" />
              Print Meal Plan
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-4 bg-[#DDF5E7] border border-[#228B5A]/30 rounded-xl text-sm text-[#176B45]">
          {successMsg}
        </div>
      )}

      {/* Generated Preview */}
      {generated && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {generated.isInfantUnderSixMonths && generated.breastfeedingGuidance ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#176B45]">
                <Baby className="w-5 h-5" />
                <h3 className="text-lg font-bold">{generated.breastfeedingGuidance.headline}</h3>
              </div>
              <p className="text-sm font-medium text-slate-700">
                {generated.breastfeedingGuidance.kannadaHeadline}
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                {generated.breastfeedingGuidance.keyPoints.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                {generated.safetyPrecautions}
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Generated Meal Plan for {activeChild?.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{generated.nutritionReference}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-xs text-slate-500">Illustrative Daily Cost</p>
                  <p className="text-lg font-bold text-[#176B45]">
                    ₹{generated.estimatedDailyCost}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {generated.meals.map((meal, idx) => (
                  <div
                    key={idx}
                    className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-[#F7FAF7]"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#176B45]">{meal.slot}</p>
                      <h4 className="font-bold text-slate-900 mt-0.5">{meal.mealName}</h4>
                      {meal.kannadaMealName && (
                        <p className="text-xs text-slate-600">{meal.kannadaMealName}</p>
                      )}
                      <p className="text-xs text-slate-600 mt-2">
                        <strong>Serving:</strong> {meal.servingQuantity}
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        <strong>Ingredients:</strong> {meal.ingredients.join(', ')}
                      </p>
                      <p className="text-xs text-slate-500 mt-2">{meal.safetyTextureNote}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                      <span className="tabular-nums font-medium text-slate-700">
                        ~{meal.approxCalories} kcal · {meal.approxProteinG}g P · ₹{meal.estimatedCostInr}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRecipeModal(meal)}
                        className="inline-flex items-center gap-1 text-[#176B45] font-semibold hover:underline"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        View Recipe
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                <strong>Safety & Texture Note:</strong> {generated.safetyPrecautions}
              </div>
            </>
          )}
        </div>
      )}

      {/* Saved Meal Plans */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-slate-900">Saved Meal Plans</h3>
        {childPlans.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
            No saved meal plans yet for this child. Click &ldquo;Generate Meal Plan&rdquo; above to create one.
          </div>
        ) : (
          childPlans.map((plan) => (
            <div key={plan.planId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    Plan Date: {plan.date} · {plan.planType.toUpperCase()}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {plan.nutritionReference} · Est. Daily Cost: ₹{plan.estimatedDailyCost} (illustrative)
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#176B45] tabular-nums">
                  {plan.completedMeals?.length || 0} / {plan.meals.length} Meals Completed
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {plan.meals.map((meal, idx) => {
                  const done = plan.completedMeals?.includes(meal.slot);
                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border ${
                        done ? 'bg-[#DDF5E7]/50 border-[#228B5A]/40' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#176B45]">{meal.slot}</p>
                          <p className="text-sm font-bold text-slate-900">{meal.mealName}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleToggleMealCompleted(plan, meal.slot)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${
                            done
                              ? 'bg-[#176B45] text-white'
                              : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {done ? 'Completed' : 'Mark Done'}
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5">{meal.servingQuantity}</p>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span className="tabular-nums">
                          ~{meal.approxCalories} kcal · {meal.approxProteinG}g P
                        </span>
                        <button
                          type="button"
                          onClick={() => setRecipeModal(meal)}
                          className="text-[#176B45] font-medium hover:underline"
                        >
                          View Recipe
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Recipe Modal */}
      {recipeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#176B45]">{recipeModal.slot}</p>
                <h4 className="text-lg font-bold text-slate-900">{recipeModal.mealName}</h4>
                {recipeModal.kannadaMealName && (
                  <p className="text-sm text-slate-600">{recipeModal.kannadaMealName}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRecipeModal(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm space-y-2">
              <p>
                <strong>Ingredients:</strong> {recipeModal.ingredients.join(', ')}
              </p>
              <p>
                <strong>Serving Size:</strong> {recipeModal.servingQuantity}
              </p>
              <p>
                <strong>Preparation Method:</strong> {recipeModal.preparationMethod}
              </p>
              <p className="text-xs text-amber-800 bg-amber-50 p-3 rounded-lg border border-amber-200">
                <strong>Safety & Texture:</strong> {recipeModal.safetyTextureNote}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
