import React, { useState } from 'react';
import { Award, Star, Sparkles, CheckCircle2, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useData } from '../../contexts/DataContext.tsx';
import { makeSafeId, saveLearningProgress } from '../../services/firestoreService.ts';
import type { LearningProgress } from '../../types/index.ts';

type GameId =
  | 'healthy_vs_unhealthy'
  | 'fruit_veg_id'
  | 'food_group_match'
  | 'balanced_plate'
  | 'nutrition_quiz';

export function NutritionGamesModule() {
  const { firebaseUser, isSandboxMode } = useAuth();
  const { childrenList, learningProgress, setLocalLearningProgress, refreshData } = useData();

  const [activeGame, setActiveGame] = useState<GameId>('healthy_vs_unhealthy');
  const [celebration, setCelebration] = useState<string | null>(null);

  const currentProgress = learningProgress[0] || {
    progressId: 'lp_local',
    childId: childrenList[0]?.childId || 'demo_child_aarav',
    userId: firebaseUser?.uid || 'demo_user',
    totalPoints: 0,
    stars: 0,
    level: 1,
    badges: [],
    gamesCompleted: {},
  };

  const awardPoints = async (gameId: GameId, pts: number, badgeName?: string) => {
    const newTotal = (currentProgress.totalPoints || 0) + pts;
    const newStars = (currentProgress.stars || 0) + Math.max(1, Math.round(pts / 10));
    const newLevel = Math.max(1, Math.floor(newTotal / 100) + 1);
    const nextBadges =
      badgeName && !currentProgress.badges.includes(badgeName)
        ? [...currentProgress.badges, badgeName]
        : currentProgress.badges;
    const nextCompleted = {
      ...(currentProgress.gamesCompleted || {}),
      [gameId]: ((currentProgress.gamesCompleted || {})[gameId] || 0) + 1,
    };

    const updated: Omit<LearningProgress, 'updatedAt'> = {
      progressId:
        currentProgress.progressId === 'lp_local'
          ? makeSafeId('lp')
          : currentProgress.progressId,
      childId: childrenList[0]?.childId || currentProgress.childId,
      parentId: childrenList[0]?.parentId || firebaseUser?.uid || '',
      userId: firebaseUser?.uid || currentProgress.userId,
      totalPoints: newTotal,
      stars: newStars,
      level: newLevel,
      badges: nextBadges,
      gamesCompleted: nextCompleted,
      lastPlayedGame: gameId,
      isDemo: isSandboxMode,
    };

    setLocalLearningProgress([updated as LearningProgress]);
    setCelebration(`Great job! Earned +${pts} points${badgeName ? ` & "${badgeName}" badge` : ''}!`);
    setTimeout(() => setCelebration(null), 3500);

    if (!isSandboxMode && firebaseUser) {
      await saveLearningProgress(updated);
      await refreshData();
    }
  };

  return (
    <div className="space-y-6">
      {/* Gamification Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/indian_child_learning_1796364591502.jpg"
            alt="Children learning healthy eating"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Kids Nutrition Learning &amp; Games
            </h2>
            <p className="text-sm text-slate-600">
              Joyful games teaching colourful foods, energy grains, and growing strong!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5 tabular-nums">
          <div className="text-center">
            <p className="text-xs text-slate-500">Points</p>
            <p className="text-lg font-bold text-[#176B45]">{currentProgress.totalPoints}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-500">Stars</p>
            <p className="text-lg font-bold text-amber-600 inline-flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
              {currentProgress.stars}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-500">Level</p>
            <p className="text-lg font-bold text-slate-900">{currentProgress.level}</p>
          </div>
        </div>
      </div>

      {celebration && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-[#DDF5E7] border border-[#228B5A] rounded-xl text-[#176B45] font-semibold text-sm flex items-center gap-2"
        >
          <Sparkles className="w-5 h-5" />
          {celebration}
        </motion.div>
      )}

      {/* Badges Strip */}
      {currentProgress.badges.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
          <Award className="w-4 h-4 text-[#176B45]" />
          <span className="font-semibold">Earned Badges:</span>
          <span>{currentProgress.badges.join(' · ')}</span>
        </div>
      )}

      {/* 5 Game Selector Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl">
        {(
          [
            ['healthy_vs_unhealthy', '1. Everyday vs Occasional'],
            ['fruit_veg_id', '2. Fruit & Veg Finder'],
            ['food_group_match', '3. Food Group Match'],
            ['balanced_plate', '4. Build Balanced Plate'],
            ['nutrition_quiz', '5. Nutrition Quiz'],
          ] as Array<[GameId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveGame(id)}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeGame === id
                ? 'bg-[#176B45] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        {activeGame === 'healthy_vs_unhealthy' && (
          <HealthyVsUnhealthyGame onComplete={(pts) => void awardPoints('healthy_vs_unhealthy', pts, 'Smart Food Chooser')} />
        )}
        {activeGame === 'fruit_veg_id' && (
          <FruitVegIdGame onComplete={(pts) => void awardPoints('fruit_veg_id', pts, 'Fruit Finder')} />
        )}
        {activeGame === 'food_group_match' && (
          <FoodGroupMatchGame onComplete={(pts) => void awardPoints('food_group_match', pts, 'Food Group Master')} />
        )}
        {activeGame === 'balanced_plate' && (
          <BalancedPlateGame onComplete={(pts) => void awardPoints('balanced_plate', pts, 'Rainbow Plate Explorer')} />
        )}
        {activeGame === 'nutrition_quiz' && (
          <NutritionQuizGame onComplete={(pts) => void awardPoints('nutrition_quiz', pts, 'Ragi Champion')} />
        )}
      </div>
    </div>
  );
}

// GAME 1
function HealthyVsUnhealthyGame({ onComplete }: { onComplete: (pts: number) => void }) {
  const pairs = [
    { a: 'Warm Ragi Malt + Banana', b: 'Sugary Packaged Soda', correct: 'a', tip: 'Ragi gives calcium and steady energy for play!' },
    { a: 'Deep-Fried Chips Packet', b: 'Moong Dal Khichdi + Carrot', correct: 'b', tip: 'Moong dal helps muscles grow strong!' },
    { a: 'Fresh Papaya Cubes', b: 'Artificial Candy Lollipop', correct: 'a', tip: 'Papaya protects eyes with Vitamin A!' },
  ];
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  const pick = (choice: 'a' | 'b') => {
    const cur = pairs[step];
    if (choice === cur.correct) {
      setMsg(`Correct! ${cur.tip}`);
      if (step + 1 < pairs.length) {
        setTimeout(() => {
          setMsg(null);
          setStep(step + 1);
        }, 1200);
      } else {
        onComplete(30);
        setStep(0);
      }
    } else {
      setMsg('Try the fresher everyday food option!');
    }
  };

  const cur = pairs[step];
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-slate-900">
        Game 1: Pick the Better Everyday Growing Food ({step + 1}/{pairs.length})
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => pick('a')}
          className="p-6 border-2 border-slate-200 rounded-xl hover:border-[#228B5A] text-base font-bold text-slate-900 bg-[#F7FAF7]"
        >
          {cur.a}
        </button>
        <button
          type="button"
          onClick={() => pick('b')}
          className="p-6 border-2 border-slate-200 rounded-xl hover:border-[#228B5A] text-base font-bold text-slate-900 bg-[#F7FAF7]"
        >
          {cur.b}
        </button>
      </div>
      {msg && <p className="text-sm font-medium text-[#176B45]">{msg}</p>}
    </div>
  );
}

// GAME 2
function FruitVegIdGame({ onComplete }: { onComplete: (pts: number) => void }) {
  const items = [
    { clue: 'Orange crunchy root that helps our eyes shine in the dark', kannada: 'ಕ್ಯಾರೆಟ್', answer: 'Carrot', options: ['Carrot', 'Rice', 'Milk'] },
    { clue: 'Soft yellow curved fruit full of quick play energy', kannada: 'ಬಾಳೆಹಣ್ಣು', answer: 'Banana', options: ['Spinach', 'Banana', 'Bengal Gram'] },
    { clue: 'Dark green leafy vegetable rich in iron for strong blood', kannada: 'ಪಾಲಕ್ ಸೊಪ್ಪು', answer: 'Spinach (Palak)', options: ['Jaggery', 'Banana', 'Spinach (Palak)'] },
  ];
  const [idx, setIdx] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const cur = items[idx];

  const handleGuess = (opt: string) => {
    if (opt === cur.answer) {
      setMsg(`Yes! ${cur.answer} (${cur.kannada})!`);
      if (idx + 1 < items.length) {
        setTimeout(() => {
          setMsg(null);
          setIdx(idx + 1);
        }, 1000);
      } else {
        onComplete(30);
        setIdx(0);
      }
    } else {
      setMsg('Not quite — read the colour and shape clue again!');
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-slate-900">Game 2: Fruit &amp; Vegetable Finder</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        <img
          src="/src/assets/images/fresh_produce_basket_1796364591050.jpg"
          alt="Fresh Karnataka fruits and vegetables"
          referrerPolicy="no-referrer"
          className="w-full h-48 object-cover rounded-xl border border-slate-200"
        />
        <div className="space-y-3">
          <p className="text-base font-semibold text-slate-800">{cur.clue}</p>
          <p className="text-sm text-[#176B45]">Kannada hint: {cur.kannada}</p>
          <div className="flex flex-wrap gap-2">
            {cur.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleGuess(opt)}
                className="px-4 py-2 bg-[#F7FAF7] border border-slate-300 rounded-lg text-sm font-semibold hover:border-[#176B45]"
              >
                {opt}
              </button>
            ))}
          </div>
          {msg && <p className="text-sm font-medium text-[#176B45]">{msg}</p>}
        </div>
      </div>
    </div>
  );
}

// GAME 3
function FoodGroupMatchGame({ onComplete }: { onComplete: (pts: number) => void }) {
  const foods = [
    { name: 'Ragi & Rice', group: 'Energy Foods' },
    { name: 'Moong Dal & Egg', group: 'Body-Building Foods' },
    { name: 'Palak & Papaya', group: 'Protective Foods' },
  ];
  const [selectedFood, setSelectedFood] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const handleGroupClick = (group: string) => {
    if (!selectedFood) {
      setMsg('Tap a food on the left first, then tap its group!');
      return;
    }
    const target = foods.find((f) => f.name === selectedFood);
    if (target && target.group === group) {
      const next = [...matched, selectedFood];
      setMatched(next);
      setSelectedFood(null);
      setMsg(`Matched ${target.name} with ${group}!`);
      if (next.length === foods.length) {
        onComplete(40);
        setTimeout(() => setMatched([]), 1200);
      }
    } else {
      setMsg('Oops, try another food group!');
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-slate-900">Game 3: Food Group Matching</h3>
      <p className="text-sm text-slate-600">Select a food card, then match it to its nutrition superpower.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          {foods.map((f) => {
            const isDone = matched.includes(f.name);
            return (
              <button
                key={f.name}
                type="button"
                disabled={isDone}
                onClick={() => setSelectedFood(f.name)}
                className={`w-full p-3.5 text-left rounded-xl border text-sm font-semibold ${
                  isDone
                    ? 'bg-[#DDF5E7] border-[#228B5A] text-[#176B45]'
                    : selectedFood === f.name
                      ? 'border-[#176B45] bg-[#F7FAF7]'
                      : 'border-slate-200 bg-white'
                }`}
              >
                {f.name} {isDone ? '✓' : ''}
              </button>
            );
          })}
        </div>
        <div className="space-y-2">
          {['Energy Foods', 'Body-Building Foods', 'Protective Foods'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => handleGroupClick(g)}
              className="w-full p-3.5 text-left rounded-xl border border-slate-200 bg-[#F7FAF7] hover:border-[#176B45] text-sm font-semibold text-slate-800"
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      {msg && <p className="text-sm font-medium text-[#176B45]">{msg}</p>}
    </div>
  );
}

// GAME 4
function BalancedPlateGame({ onComplete }: { onComplete: (pts: number) => void }) {
  const pantry = [
    { id: 'ragi', label: 'Ragi / Rice (Grain)', group: 'grain' },
    { id: 'dal', label: 'Moong Dal / Egg (Protein)', group: 'protein' },
    { id: 'palak', label: 'Palak / Carrot (Veggie)', group: 'veg' },
    { id: 'banana', label: 'Banana / Papaya (Fruit)', group: 'fruit' },
  ];
  const [plate, setPlate] = useState<Record<string, string>>({});
  const [dragged, setDragged] = useState<string | null>(null);

  const placeItem = (id: string) => {
    const found = pantry.find((p) => p.id === id);
    if (!found) return;
    const next = { ...plate, [found.group]: found.label };
    setPlate(next);
    if (Object.keys(next).length === 4) {
      onComplete(50);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Game 4: Build a Balanced Rainbow Plate</h3>
          <p className="text-sm text-slate-600">
            Drag foods (or tap to place) into all 4 sections of the plate!
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPlate({})}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Plate
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-600">Available Karnataka Foods:</p>
          {pantry.map((item) => (
            <div
              key={item.id}
              draggable
              onDragStart={() => setDragged(item.id)}
              onClick={() => placeItem(item.id)}
              className="p-3 bg-[#F7FAF7] border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 cursor-pointer hover:border-[#176B45]"
            >
              {item.label}
            </div>
          ))}
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => dragged && placeItem(dragged)}
          className="grid grid-cols-2 gap-3 p-5 bg-[#DDF5E7]/50 border-2 border-dashed border-[#228B5A] rounded-2xl"
        >
          {(['grain', 'protein', 'veg', 'fruit'] as const).map((slot) => (
            <div
              key={slot}
              className="p-4 bg-white border border-slate-200 rounded-xl text-center min-h-[84px] flex flex-col items-center justify-center"
            >
              <p className="text-xs uppercase font-semibold text-slate-400">{slot}</p>
              {plate[slot] ? (
                <p className="text-xs font-bold text-[#176B45] mt-1 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {plate[slot]}
                </p>
              ) : (
                <p className="text-xs text-slate-400 mt-1">Drop or tap food</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// GAME 5
function NutritionQuizGame({ onComplete }: { onComplete: (pts: number) => void }) {
  const questions = [
    {
      q: 'Why is Ragi (Finger Millet) great for growing children?',
      options: ['Rich in calcium for strong bones', 'Contains zero nutrients', 'Should only be eaten raw'],
      correct: 0,
      explanation: 'Ragi is one of Karnataka’s richest local plant sources of calcium and iron.',
    },
    {
      q: 'What should a baby under 6 months receive?',
      options: ['Exclusive breast milk only', 'Water and honey', 'Biscuits and cow milk'],
      correct: 0,
      explanation: 'WHO guidelines recommend exclusive breastfeeding for the first 6 completed months.',
    },
    {
      q: 'How should groundnuts be served to a 2-year-old (with no nut allergy)?',
      options: ['Finely powdered inside porridge', 'Whole roasted peanuts', 'Uncooked in shells'],
      correct: 0,
      explanation: 'Whole nuts are a choking risk under age 4; always grind into fine powder or smooth paste.',
    },
  ];
  const [idx, setIdx] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const cur = questions[idx];

  const answer = (choiceIdx: number) => {
    if (choiceIdx === cur.correct) {
      setFeedback(`Correct! ${cur.explanation}`);
      if (idx + 1 < questions.length) {
        setTimeout(() => {
          setFeedback(null);
          setIdx(idx + 1);
        }, 1600);
      } else {
        onComplete(40);
        setIdx(0);
      }
    } else {
      setFeedback(`Not quite: ${cur.explanation}`);
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-slate-900">
        Game 5: Nutrition Quiz ({idx + 1}/{questions.length})
      </h3>
      <p className="text-base font-semibold text-slate-800">{cur.q}</p>
      <div className="space-y-2">
        {cur.options.map((opt, i) => (
          <button
            key={i}
            type="button"
            onClick={() => answer(i)}
            className="w-full text-left p-3.5 rounded-xl border border-slate-200 bg-[#F7FAF7] hover:border-[#176B45] text-sm font-medium text-slate-800"
          >
            {opt}
          </button>
        ))}
      </div>
      {feedback && <p className="text-sm font-medium text-[#176B45]">{feedback}</p>}
    </div>
  );
}
