import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { getWhoReferenceBands } from '../../utils/whoGrowthStandards.ts';
import type { GrowthRecord, Sex } from '../../types/index.ts';

interface GrowthChartsProps {
  sex: Sex;
  records: GrowthRecord[];
}

export function GrowthCharts({ sex, records }: GrowthChartsProps) {
  const bands = getWhoReferenceBands(sex);
  const sorted = [...records].sort((a, b) => a.ageInDays - b.ageInDays);

  const hasOverFive = sorted.some((r) => r.ageInDays / 30.4375 >= 60);

  // Merge WHO reference bands with child's measurements by rounded month
  const weightData = bands.map((b) => {
    const match = sorted.find((r) => Math.abs(r.ageInDays / 30.4375 - b.months) <= 2.5);
    return {
      months: b.months,
      label: `${b.months}m`,
      bandRange: [b.weightMinus2SD, b.weightPlus2SD],
      median: b.weightMedian,
      minus2SD: b.weightMinus2SD,
      plus2SD: b.weightPlus2SD,
      childWeight: match ? match.weightKg : null,
    };
  });

  const heightData = bands.map((b) => {
    const match = sorted.find((r) => Math.abs(r.ageInDays / 30.4375 - b.months) <= 2.5);
    return {
      months: b.months,
      label: `${b.months}m`,
      bandRange: [b.heightMinus2SD, b.heightPlus2SD],
      median: b.heightMedian,
      minus2SD: b.heightMinus2SD,
      plus2SD: b.heightPlus2SD,
      childHeight: match ? match.heightCm : null,
    };
  });

  return (
    <div className="space-y-6">
      {hasOverFive && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
          One or more records belong to a child aged 5 years or older (60+ months). Under-5 WHO reference curves below are shown for 0–60 months only; a WHO 5–19 year standard must be configured for children aged 5+.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h4 className="text-sm font-semibold text-slate-900">
              Weight-for-Age Chart ({sex === 'male' ? 'Boys' : 'Girls'}, 0–60m)
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Shaded WHO -2 SD to +2 SD reference band vs child weight (kg)
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weightData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="kg" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="bandRange"
                  name="WHO -2SD to +2SD"
                  fill="#DDF5E7"
                  stroke="none"
                />
                <Line
                  type="monotone"
                  dataKey="median"
                  name="WHO Median"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="childWeight"
                  name="Child Weight (kg)"
                  stroke="#176B45"
                  strokeWidth={2.5}
                  connectNulls
                  dot={{ r: 5, fill: '#176B45' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h4 className="text-sm font-semibold text-slate-900">
              Length / Height-for-Age Chart ({sex === 'male' ? 'Boys' : 'Girls'}, 0–60m)
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Shaded WHO -2 SD to +2 SD reference band vs child height (cm)
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={heightData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[40, 125]} tick={{ fontSize: 11, fill: '#64748B' }} unit="cm" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="bandRange"
                  name="WHO -2SD to +2SD"
                  fill="#DDF5E7"
                  stroke="none"
                />
                <Line
                  type="monotone"
                  dataKey="median"
                  name="WHO Median"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="childHeight"
                  name="Child Height (cm)"
                  stroke="#228B5A"
                  strokeWidth={2.5}
                  connectNulls
                  dot={{ r: 5, fill: '#228B5A' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
