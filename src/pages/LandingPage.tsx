import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChefHat,
  Ruler,
  IndianRupee,
  Mic,
  Camera,
  AlertTriangle,
  Gamepad2,
  CheckCircle2,
} from 'lucide-react';
import { PoshanLogo } from '../components/common/Logo.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';

const SEVEN_FEATURES = [
  {
    num: '01',
    title: 'AI-Powered Local Meal Planner',
    desc: 'Generates Karnataka meals using ragi, green gram, palak, and banana grounded in verified nutrient data and child allergies.',
    icon: ChefHat,
  },
  {
    num: '02',
    title: 'WHO Child Growth Monitoring',
    desc: 'Tracks height-for-age, weight-for-age, and weight-for-height Z-scores against WHO 0–60 month standards.',
    icon: Ruler,
  },
  {
    num: '03',
    title: 'Affordable Food Recommender',
    desc: 'Compares nutrition density against illustrative Karnataka prices with daily and weekly household budget matching.',
    icon: IndianRupee,
  },
  {
    num: '04',
    title: 'POSHAN Mitra Kannada Assistant',
    desc: 'Voice and text child-nutrition guidance in simple Kannada and English, with browser speech synthesis.',
    icon: Mic,
  },
  {
    num: '05',
    title: 'Food Image Nutrition Analyzer',
    desc: 'Analyzes meal photographs to identify visible food groups and suggest affordable local additions.',
    icon: Camera,
  },
  {
    num: '06',
    title: 'Malnutrition Screening Alerts',
    desc: 'Deterministic WHO Z-score screening flags with structured follow-up scheduling and PHC referral tracking.',
    icon: AlertTriangle,
  },
  {
    num: '07',
    title: 'Gamified Nutrition Learning',
    desc: 'Five joyful interactive games teaching fruits, vegetables, and balanced rainbow plates with stars and badges.',
    icon: Gamepad2,
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { enterSandboxMode } = useAuth();

  const handleOpenDemo = () => {
    enterSandboxMode('worker');
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F7FAF7] text-[#1E293B]">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-[#176B45] whitespace-nowrap shrink-0"
          >
            <PoshanLogo className="w-8 h-8" />
            <span>POSHAN AI</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#mission" className="hover:text-[#176B45] transition-colors whitespace-nowrap shrink-0">
              Our Mission
            </a>
            <a href="#features" className="hover:text-[#176B45] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#176B45] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#awareness" className="hover:text-[#176B45] transition-colors whitespace-nowrap shrink-0">
              Awareness
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#176B45] rounded-lg hover:bg-[#228B5A] transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* 1-4. Hero Section */}
      <section id="top" className="max-w-7xl mx-auto px-6 pt-12 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-semibold text-[#176B45]">
              Healthy Food. Healthy Growth. Brighter Future.
            </p>
            <h1 className="font-display font-extrabold text-slate-900 tracking-tight leading-[1.08] text-[clamp(2.25rem,4vw,3.6rem)] max-w-xl">
              Smart Nutrition for Every Child.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              POSHAN AI supports Anganwadi workers and parents across Karnataka with WHO growth monitoring, budget-friendly local meal planning, food photo insights, and bilingual Kannada nutrition guidance.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#176B45] text-white font-semibold rounded-xl hover:bg-[#228B5A] transition-colors"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleOpenDemo}
                className="px-5 py-3 bg-white border border-slate-300 text-slate-800 font-semibold rounded-xl hover:bg-slate-50 transition-colors"
              >
                Try Interactive Demo
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Built for Karnataka Anganwadi Centres · Complements India&rsquo;s POSHAN Tracker without replacing government records
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full rounded-2xl overflow-hidden border border-slate-200 bg-white">
              <img
                src="/src/assets/images/hero_anganwadi_nutrition_1796364591089.jpg"
                alt="Karnataka Anganwadi worker serving nutritious ragi and dal meals to children"
                referrerPolicy="no-referrer"
                className="w-full h-full min-h-[320px] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Our Mission */}
      <section id="mission" className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <img
              src="/src/assets/images/karnataka_thali_nutrition_1796364591075.jpg"
              alt="Balanced Karnataka child meal with ragi malt, moong dal, spinach, carrot, and banana"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded-2xl border border-slate-200"
            />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <p className="text-sm font-semibold text-[#176B45]">Our Mission</p>
            <h2 className="font-display text-3xl font-bold text-slate-900">
              Practical Nutrition Intelligence Rooted in Local Karnataka Kitchens
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Every child under six deserves timely growth screening and nourishing daily meals made from affordable local staples like finger millet (ragi), green gram, leafy greens, and seasonal fruit. POSHAN AI equips frontline workers and families with clear, actionable nutrition support while respecting medical boundaries and complementing India&rsquo;s POSHAN Tracker.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3">
              <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                <p className="font-bold text-slate-900">WHO 0–60m Standards</p>
                <p className="text-xs text-slate-600 mt-1">Validated Z-score screening flags with PHC referral pathways.</p>
              </div>
              <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                <p className="font-bold text-slate-900">Kannada &amp; English</p>
                <p className="text-xs text-slate-600 mt-1">Voice-friendly answers and readable recipes for every family.</p>
              </div>
              <div className="p-4 bg-[#F7FAF7] rounded-xl border border-slate-200">
                <p className="font-bold text-slate-900">Consent-First Privacy</p>
                <p className="text-xs text-slate-600 mt-1">Role-locked Firestore rules protecting sensitive child records.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Seven Main Features */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-16 space-y-10">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#176B45]">Seven Core Modules</p>
          <h2 className="font-display text-3xl font-bold text-slate-900 mt-1">
            Built for Frontline Screening, Meal Planning, and Family Learning
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SEVEN_FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.num}
                className={`bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between ${
                  idx === 0 ? 'md:col-span-2 lg:col-span-2' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-mono-tabular font-semibold text-[#176B45]">
                      {feat.num}.
                    </span>
                    <Icon className="w-5 h-5 text-[#176B45]" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{feat.title}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. How It Works */}
      <section id="how-it-works" className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#176B45]">How It Works</p>
            <h2 className="font-display text-3xl font-bold text-slate-900 mt-1">
              From Monthly Measurement to Daily Plate Action
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01. Register & Measure',
                body: 'Anganwadi workers register children with guardian consent and record height and weight. WHO LMS equations compute screening Z-scores automatically.',
              },
              {
                step: '02. Plan Affordable Local Meals',
                body: 'AI meal planning respects child allergies, age safety (including exclusive breastfeeding under 6 months), and daily Karnataka ingredient budgets.',
              },
              {
                step: '03. Follow Up & Learn Together',
                body: 'Screening flags guide follow-up visits and PHC referrals, while parents explore recipes, POSHAN Mitra in Kannada, and kids nutrition games.',
              },
            ].map((item) => (
              <div key={item.step} className="p-6 rounded-2xl bg-[#F7FAF7] border border-slate-200 space-y-2">
                <h3 className="text-base font-bold text-[#176B45]">{item.step}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8 & 9. Benefits for Workers & Parents */}
      <section className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="text-xl font-bold text-slate-900">Benefits for Anganwadi Workers</h3>
            <ul className="space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#176B45] shrink-0 mt-0.5" />
                Instant WHO Z-score calculation with duplicate measurement alerts and offline entry queue.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#176B45] shrink-0 mt-0.5" />
                Clear follow-up queues, pending measurement lists, and downloadable CSV centre reports.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#176B45] shrink-0 mt-0.5" />
                Printable age-safe meal plans grounded in Karnataka market staples.
              </li>
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="text-xl font-bold text-slate-900">Benefits for Parents &amp; Caregivers</h3>
            <ul className="space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#176B45] shrink-0 mt-0.5" />
                Speak or type in Kannada to POSHAN Mitra for clear home-cooking guidance.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#176B45] shrink-0 mt-0.5" />
                Snap a meal photo to spot missing food groups and affordable local additions.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#176B45] shrink-0 mt-0.5" />
                Play five interactive games with children to encourage colourful everyday eating.
              </li>
            </ul>
          </div>
        </div>

        <div className="space-y-5">
          <img
            src="/src/assets/images/parent_child_kitchen_1796364592612.jpg"
            alt="Mother in Karnataka preparing nutritious porridge for her child"
            referrerPolicy="no-referrer"
            className="w-full aspect-[4/3] object-cover rounded-2xl border border-slate-200"
          />
        </div>
      </section>

      {/* 10. Nutrition Awareness Section */}
      <section id="awareness" className="bg-[#176B45] text-white py-16">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-sm font-semibold text-[#DDF5E7]">Nutrition Awareness</p>
            <h2 className="font-display text-3xl font-bold">
              Every Spoon of Ragi, Dal, and Greens Builds Lifelong Strength
            </h2>
            <p className="text-[#DDF5E7]/90 leading-relaxed text-sm sm:text-base">
              The first 1,000 days and preschool years shape physical growth, immunity, and school readiness. POSHAN AI promotes safe complementary feeding after 6 months, exclusive breastfeeding before 6 months, and timely referral to Primary Health Centres whenever screening flags appear.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-6 py-3 bg-white text-[#176B45] font-semibold rounded-xl hover:bg-[#DDF5E7] transition-colors"
              >
                Open POSHAN AI Portal
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <img
              src="/src/assets/images/fresh_produce_basket_1796364591050.jpg"
              alt="Ragi, moong dal, bananas, spinach, carrots, and groundnuts"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded-xl"
            />
            <img
              src="/src/assets/images/indian_child_learning_1796364591502.jpg"
              alt="Indian children learning healthy nutrition"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded-xl"
            />
          </div>
        </div>
      </section>

      {/* 11. Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-sm text-slate-600">
          <div className="flex items-center gap-3">
            <PoshanLogo className="w-8 h-8" />
            <div>
              <p className="font-bold text-slate-900">POSHAN AI</p>
              <p className="text-xs text-slate-500">
                Healthy Food. Healthy Growth. Brighter Future. · Karnataka Anganwadi Nutrition Support
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500 space-y-1">
            <p>Educational &amp; Screening Support Platform — Complements India&rsquo;s POSHAN Tracker.</p>
            <p>Screening indicators do not replace clinical diagnosis by a qualified physician or PHC.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
