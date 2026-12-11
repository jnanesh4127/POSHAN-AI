import { BookOpen, Clock, IndianRupee } from 'lucide-react';
import { useData } from '../../contexts/DataContext.tsx';

export function LearningCentreModule() {
  const { recipes, learningContent } = useData();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Nutrition Learning Centre &amp; Karnataka Recipes
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Practical feeding lessons in Kannada and English alongside affordable home recipes.
        </p>
      </div>

      {/* Educational Lessons */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {learningContent.map((item) => (
          <div key={item.contentId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <p className="text-xs font-semibold text-[#176B45] uppercase">
              {item.category.replace('_', ' ')} {item.ageGroup ? `· ${item.ageGroup}` : ''}
            </p>
            <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
            <p className="text-sm font-medium text-[#176B45]">{item.kannadaTitle}</p>
            <p className="text-sm text-slate-600">{item.summary}</p>
            {item.kannadaSummary && (
              <p className="text-xs text-slate-500 pt-1 border-t border-slate-100">
                {item.kannadaSummary}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Affordable Recipes */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#176B45]" />
          Affordable Karnataka Child-Safe Recipes
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {recipes.map((r) => (
            <div key={r.recipeId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-bold text-slate-900">{r.title}</h4>
                  <p className="text-sm text-[#176B45] font-medium">{r.kannadaTitle}</p>
                </div>
                <span className="text-xs font-semibold text-slate-600 tabular-nums">
                  Age {r.ageGroup}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {r.prepTimeMinutes} min
                </span>
                <span className="inline-flex items-center gap-1">
                  <IndianRupee className="w-3.5 h-3.5" />
                  Est. ₹{r.estimatedCostInr} (illustrative)
                </span>
              </div>

              <div className="text-xs space-y-1.5">
                <p className="font-semibold text-slate-800">Ingredients:</p>
                <p className="text-slate-600">{r.ingredients.join(' · ')}</p>
                <p className="font-semibold text-slate-800 pt-1">Steps:</p>
                <ol className="list-decimal pl-4 text-slate-600 space-y-0.5">
                  {r.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </div>

              {r.safetyNote && (
                <p className="text-xs bg-amber-50 border border-amber-200 text-amber-900 p-2.5 rounded-lg">
                  <strong>Safety Note:</strong> {r.safetyNote}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
