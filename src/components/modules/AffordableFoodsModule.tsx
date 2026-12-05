import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { IndianRupee, Edit3, Plus, Check } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useData } from '../../contexts/DataContext.tsx';
import { makeSafeId, saveFoodItem, updateFoodPriceOnly } from '../../services/firestoreService.ts';
import type { FoodCategory, FoodDatabaseItem } from '../../types/index.ts';

export function AffordableFoodsModule() {
  const { firebaseUser, profile, isSandboxMode } = useAuth();
  const { foodDatabase, setLocalFoodDatabase, refreshData } = useData();

  const [dailyBudget, setDailyBudget] = useState(40);
  const [period, setPeriod] = useState<'daily' | 'weekly'>('daily');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FoodCategory>('all');
  const [seasonFilter, setSeasonFilter] = useState<string>('All');
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [newPrice, setNewPrice] = useState('');
  const [showAddFood, setShowAddFood] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [newFood, setNewFood] = useState({
    name: '',
    kannadaName: '',
    category: 'grain' as FoodCategory,
    servingSizeGrams: 30,
    calories: 100,
    proteinG: 3,
    illustrativeUnitPriceInr: 3,
    minAgeMonths: 6,
    preparationTip: '',
  });

  const canEditPrices = profile?.role === 'admin' || profile?.role === 'worker' || isSandboxMode;
  const isAdmin = profile?.role === 'admin' || isSandboxMode;

  const effectiveBudget = period === 'weekly' ? dailyBudget * 7 : dailyBudget;

  const filteredFoods = useMemo(() => {
    return foodDatabase.filter((f) => {
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (
        seasonFilter !== 'All' &&
        !f.seasonalMonths.some((m) => m.toLowerCase().includes(seasonFilter.toLowerCase()) || m === 'All Year')
      ) {
        return false;
      }
      return true;
    });
  }, [foodDatabase, categoryFilter, seasonFilter]);

  const chartData = useMemo(() => {
    return filteredFoods.slice(0, 8).map((f) => ({
      name: f.name.split(' ')[0],
      proteinPer10Rs: Math.round(((f.proteinG / Math.max(0.5, f.illustrativeUnitPriceInr)) * 10) * 10) / 10,
      caloriesPer10Rs: Math.round((f.calories / Math.max(0.5, f.illustrativeUnitPriceInr)) * 10),
    }));
  }, [filteredFoods]);

  const recommendedBasket = useMemo(() => {
    // Pick highest protein+calorie value within daily budget
    const sorted = [...foodDatabase].sort(
      (a, b) =>
        (b.proteinG * 12 + b.calories) / Math.max(1, b.illustrativeUnitPriceInr) -
        (a.proteinG * 12 + a.calories) / Math.max(1, a.illustrativeUnitPriceInr),
    );
    const chosen: FoodDatabaseItem[] = [];
    let spent = 0;
    for (const item of sorted) {
      if (spent + item.illustrativeUnitPriceInr <= dailyBudget) {
        chosen.push(item);
        spent += item.illustrativeUnitPriceInr;
      }
      if (chosen.length >= 6) break;
    }
    return { chosen, spent: Math.round(spent * 10) / 10 };
  }, [foodDatabase, dailyBudget]);

  const handleSavePrice = async (food: FoodDatabaseItem) => {
    const val = Number(newPrice);
    if (!Number.isFinite(val) || val < 0) return;
    setLocalFoodDatabase((prev) =>
      prev.map((item) =>
        item.foodId === food.foodId ? { ...item, illustrativeUnitPriceInr: val } : item,
      ),
    );
    setEditingPriceId(null);
    if (!isSandboxMode && firebaseUser) {
      await updateFoodPriceOnly(
        food.foodId,
        val,
        food.priceUnitLabel || 'local updated price',
        firebaseUser.uid,
      );
      setFeedback(`Updated illustrative price for ${food.name} to ₹${val}.`);
    }
  };

  const handleCreateFood = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = firebaseUser?.uid || 'demo_admin';
    const item: Omit<FoodDatabaseItem, 'updatedAt'> = {
      foodId: makeSafeId('food'),
      name: newFood.name.trim(),
      kannadaName: newFood.kannadaName.trim(),
      category: newFood.category,
      servingSizeGrams: Number(newFood.servingSizeGrams),
      calories: Number(newFood.calories),
      proteinG: Number(newFood.proteinG),
      illustrativeUnitPriceInr: Number(newFood.illustrativeUnitPriceInr),
      priceUnitLabel: `per ${newFood.servingSizeGrams}g serving (illustrative)`,
      isSamplePrice: true,
      seasonalMonths: ['All Year'],
      minAgeMonths: Number(newFood.minAgeMonths),
      preparationTip: newFood.preparationTip.trim(),
      isActive: true,
      isDemo: isSandboxMode,
    };

    if (isSandboxMode) {
      setLocalFoodDatabase((prev) => [item as FoodDatabaseItem, ...prev]);
    } else {
      await saveFoodItem(item, true, uid);
      await refreshData();
    }
    setShowAddFood(false);
    setFeedback(`Added ${item.name} to Karnataka food reference database.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Affordable Karnataka Food Recommendations
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Compare nutrition density vs illustrative sample market prices. Local workers and admins can update prices to match village rates.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAddFood((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A]"
          >
            <Plus className="w-4 h-4" />
            Add Food Entry
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3 bg-[#DDF5E7] border border-[#228B5A]/30 rounded-xl text-sm text-[#176B45]">
          {feedback}
        </div>
      )}

      {showAddFood && isAdmin && (
        <form
          onSubmit={(e) => void handleCreateFood(e)}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            placeholder="Food Name (English)"
            value={newFood.name}
            onChange={(e) => setNewFood({ ...newFood, name: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            required
            placeholder="Kannada Name (ಕನ್ನಡ)"
            value={newFood.kannadaName}
            onChange={(e) => setNewFood({ ...newFood, kannadaName: e.target.value })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={newFood.category}
            onChange={(e) => setNewFood({ ...newFood, category: e.target.value as FoodCategory })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="grain">Grain / Millet</option>
            <option value="pulse">Pulse / Dal</option>
            <option value="vegetable">Vegetable</option>
            <option value="fruit">Fruit</option>
            <option value="dairy_egg">Dairy / Egg</option>
            <option value="nuts_oil">Nuts / Oil / Jaggery</option>
          </select>
          <input
            type="number"
            step="0.5"
            required
            placeholder="Illustrative Price ₹"
            value={newFood.illustrativeUnitPriceInr}
            onChange={(e) => setNewFood({ ...newFood, illustrativeUnitPriceInr: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            required
            placeholder="Serving (g)"
            value={newFood.servingSizeGrams}
            onChange={(e) => setNewFood({ ...newFood, servingSizeGrams: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            required
            placeholder="Calories (kcal)"
            value={newFood.calories}
            onChange={(e) => setNewFood({ ...newFood, calories: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            step="0.1"
            required
            placeholder="Protein (g)"
            value={newFood.proteinG}
            onChange={(e) => setNewFood({ ...newFood, proteinG: Number(e.target.value) })}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#176B45] text-white text-sm font-medium rounded-lg hover:bg-[#228B5A]"
          >
            Save Food Item
          </button>
        </form>
      )}

      {/* Budget Planner + Value Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-[#176B45]" />
              Budget Basket Recommender
            </h3>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['daily', 'weekly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize ${
                    period === p ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <span>Target Daily Food Budget (Illustrative)</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                ₹{dailyBudget}/day (₹{effectiveBudget} / {period})
              </span>
            </div>
            <input
              type="range"
              min="15"
              max="100"
              step="5"
              value={dailyBudget}
              onChange={(e) => setDailyBudget(Number(e.target.value))}
              className="w-full accent-[#176B45]"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              High-Value Karnataka Combination (~₹{recommendedBasket.spent}/day illustrative):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {recommendedBasket.chosen.map((item) => (
                <div
                  key={item.foodId}
                  className="p-2.5 rounded-lg bg-[#F7FAF7] border border-slate-200 text-xs"
                >
                  <p className="font-semibold text-slate-900">
                    {item.name} ({item.kannadaName})
                  </p>
                  <p className="text-slate-600 tabular-nums mt-0.5">
                    ₹{item.illustrativeUnitPriceInr} · {item.calories} kcal · {item.proteinG}g protein
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            Protein Value per ₹10 (Illustrative Price Comparison)
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            Grams of protein obtained per ₹10 spent based on sample Karnataka prices
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="proteinPer10Rs" name="Protein (g / ₹10)" fill="#176B45" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filters & Database Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'grain', 'pulse', 'vegetable', 'fruit', 'dairy_egg', 'nuts_oil'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize ${
                    categoryFilter === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {cat.replace('_', ' / ')}
                </button>
              ),
            )}
          </div>
          <select
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Seasons</option>
            <option value="Summer">Summer</option>
            <option value="Monsoon">Monsoon</option>
            <option value="Winter">Winter</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Ingredient (English & Kannada)</th>
                <th className="py-3 px-4">Serving & Nutrition</th>
                <th className="py-3 px-4">Sample Price (Illustrative)</th>
                <th className="py-3 px-4">Age & Prep Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredFoods.map((food) => (
                <tr key={food.foodId} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{food.name}</p>
                    <p className="text-xs text-[#176B45]">{food.kannadaName}</p>
                  </td>
                  <td className="py-3 px-4 tabular-nums text-xs">
                    <p className="font-medium text-slate-900">
                      {food.servingSizeGrams}g: {food.calories} kcal · {food.proteinG}g protein
                    </p>
                    <p className="text-slate-500">
                      Iron {food.ironMg ?? 0}mg · Ca {food.calciumMg ?? 0}mg
                    </p>
                  </td>
                  <td className="py-3 px-4 tabular-nums text-xs">
                    {editingPriceId === food.foodId ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.5"
                          value={newPrice}
                          onChange={(e) => setNewPrice(e.target.value)}
                          className="w-20 px-2 py-1 border border-slate-300 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSavePrice(food)}
                          className="p-1 bg-[#176B45] text-white rounded"
                          aria-label="Save price"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          ₹{food.illustrativeUnitPriceInr}
                        </span>
                        <span className="text-slate-500">{food.priceUnitLabel || '(illustrative)'}</span>
                        {canEditPrices && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPriceId(food.foodId);
                              setNewPrice(String(food.illustrativeUnitPriceInr));
                            }}
                            className="text-[#176B45] hover:underline inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                    <p className="font-medium text-slate-800">Min Age: {food.minAgeMonths}m</p>
                    <p>{food.chokingNote || food.preparationTip}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
