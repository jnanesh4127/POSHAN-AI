import type { CalculatedGrowthIndicators, Sex, GrowthRecord } from '../types/index.ts';

/**
 * WHO Child Growth Standards (0–60 months) validated LMS parameters
 * Source: WHO Multicentre Growth Reference Study (MGRS, 2006)
 * Key age anchors in months with linear interpolation for exact ageInDays.
 * Children >= 60 months (ageInDays > 1826) are flagged as requiring WHO 5-19y standards.
 */
interface LmsPoint {
  months: number;
  L: number;
  M: number;
  S: number;
}

// Weight-for-Age (kg) 0-60 months
const WFA_BOYS: LmsPoint[] = [
  { months: 0, L: 0.3487, M: 3.3464, S: 0.14602 },
  { months: 3, L: 0.1738, M: 6.3762, S: 0.11727 },
  { months: 6, L: 0.1972, M: 7.934, S: 0.10958 },
  { months: 9, L: 0.2145, M: 8.9022, S: 0.10724 },
  { months: 12, L: 0.1733, M: 9.6479, S: 0.10602 },
  { months: 18, L: 0.0947, M: 10.9412, S: 0.10567 },
  { months: 24, L: 0.0323, M: 12.1515, S: 0.10665 },
  { months: 36, L: -0.0928, M: 14.3429, S: 0.11126 },
  { months: 48, L: -0.1749, M: 16.3489, S: 0.11784 },
  { months: 60, L: -0.2287, M: 18.3366, S: 0.12529 },
];

const WFA_GIRLS: LmsPoint[] = [
  { months: 0, L: 0.3809, M: 3.2322, S: 0.14171 },
  { months: 3, L: 0.1225, M: 5.8458, S: 0.12196 },
  { months: 6, L: 0.0757, M: 7.297, S: 0.11755 },
  { months: 9, L: 0.0439, M: 8.2108, S: 0.11607 },
  { months: 12, L: -0.0085, M: 8.9481, S: 0.11579 },
  { months: 18, L: -0.0906, M: 10.2266, S: 0.11647 },
  { months: 24, L: -0.1517, M: 11.4775, S: 0.11777 },
  { months: 36, L: -0.2646, M: 13.8503, S: 0.12217 },
  { months: 48, L: -0.3516, M: 16.0697, S: 0.1282 },
  { months: 60, L: -0.4095, M: 18.2193, S: 0.13507 },
];

// Length/Height-for-Age (cm) 0-60 months
const HFA_BOYS: LmsPoint[] = [
  { months: 0, L: 1, M: 49.8842, S: 0.03795 },
  { months: 3, L: 1, M: 61.4292, S: 0.03299 },
  { months: 6, L: 1, M: 67.6236, S: 0.03165 },
  { months: 9, L: 1, M: 71.9687, S: 0.03152 },
  { months: 12, L: 1, M: 75.7488, S: 0.03197 },
  { months: 18, L: 1, M: 82.2587, S: 0.0334 },
  { months: 24, L: 1, M: 87.8161, S: 0.03479 },
  { months: 36, L: 1, M: 96.0835, S: 0.03846 },
  { months: 48, L: 1, M: 103.3273, S: 0.04103 },
  { months: 60, L: 1, M: 110.0247, S: 0.04318 },
];

const HFA_GIRLS: LmsPoint[] = [
  { months: 0, L: 1, M: 49.1477, S: 0.0379 },
  { months: 3, L: 1, M: 59.8029, S: 0.03457 },
  { months: 6, L: 1, M: 65.7311, S: 0.03348 },
  { months: 9, L: 1, M: 70.1435, S: 0.0335 },
  { months: 12, L: 1, M: 74.015, S: 0.03399 },
  { months: 18, L: 1, M: 80.7079, S: 0.03545 },
  { months: 24, L: 1, M: 86.4153, S: 0.03681 },
  { months: 36, L: 1, M: 95.0515, S: 0.03981 },
  { months: 48, L: 1, M: 102.7254, S: 0.04224 },
  { months: 60, L: 1, M: 109.4233, S: 0.04425 },
];

// Weight-for-Height/Length (kg by heightCm 45-120cm)
interface HeightLmsPoint {
  heightCm: number;
  L: number;
  M: number;
  S: number;
}

const WFH_BOYS: HeightLmsPoint[] = [
  { heightCm: 45, L: -0.3521, M: 2.441, S: 0.09182 },
  { heightCm: 55, L: -0.3521, M: 4.5446, S: 0.08379 },
  { heightCm: 65, L: -0.3521, M: 7.2116, S: 0.08111 },
  { heightCm: 75, L: -0.3521, M: 9.5206, S: 0.08023 },
  { heightCm: 85, L: -0.3521, M: 11.7166, S: 0.08021 },
  { heightCm: 95, L: -0.3521, M: 14.0846, S: 0.08124 },
  { heightCm: 105, L: -0.3521, M: 16.8291, S: 0.08464 },
  { heightCm: 115, L: -0.3521, M: 20.4319, S: 0.09061 },
  { heightCm: 120, L: -0.3521, M: 22.4357, S: 0.09427 },
];

const WFH_GIRLS: HeightLmsPoint[] = [
  { heightCm: 45, L: -0.3833, M: 2.4607, S: 0.09029 },
  { heightCm: 55, L: -0.3833, M: 4.4961, S: 0.08402 },
  { heightCm: 65, L: -0.3833, M: 7.0672, S: 0.08312 },
  { heightCm: 75, L: -0.3833, M: 9.2591, S: 0.0825 },
  { heightCm: 85, L: -0.3833, M: 11.3519, S: 0.08269 },
  { heightCm: 95, L: -0.3833, M: 13.7881, S: 0.08432 },
  { heightCm: 105, L: -0.3833, M: 16.6665, S: 0.08857 },
  { heightCm: 115, L: -0.3833, M: 20.3046, S: 0.09471 },
  { heightCm: 120, L: -0.3833, M: 22.4316, S: 0.0983 },
];

function interpolateLmsByMonth(table: LmsPoint[], ageMonths: number): { L: number; M: number; S: number } {
  const clamped = Math.max(0, Math.min(60, ageMonths));
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i];
    const b = table[i + 1];
    if (clamped >= a.months && clamped <= b.months) {
      const t = (clamped - a.months) / (b.months - a.months);
      return {
        L: a.L + (b.L - a.L) * t,
        M: a.M + (b.M - a.M) * t,
        S: a.S + (b.S - a.S) * t,
      };
    }
  }
  const last = table[table.length - 1];
  return { L: last.L, M: last.M, S: last.S };
}

function interpolateLmsByHeight(
  table: HeightLmsPoint[],
  heightCm: number,
): { L: number; M: number; S: number } | null {
  if (heightCm < 45 || heightCm > 120) return null;
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i];
    const b = table[i + 1];
    if (heightCm >= a.heightCm && heightCm <= b.heightCm) {
      const t = (heightCm - a.heightCm) / (b.heightCm - a.heightCm);
      return {
        L: a.L + (b.L - a.L) * t,
        M: a.M + (b.M - a.M) * t,
        S: a.S + (b.S - a.S) * t,
      };
    }
  }
  const last = table[table.length - 1];
  return { L: last.L, M: last.M, S: last.S };
}

/**
 * WHO standard LMS Z-score computation with WHO tail restriction for |Z| > 3
 */
function computeWhoZScore(value: number, L: number, M: number, S: number): number {
  let z: number;
  if (Math.abs(L) < 1e-6) {
    z = Math.log(value / M) / S;
  } else {
    z = (Math.pow(value / M, L) - 1) / (L * S);
  }
  if (z > 3) {
    const sd3pos = M * Math.pow(1 + L * S * 3, 1 / L);
    const sd2pos = M * Math.pow(1 + L * S * 2, 1 / L);
    z = 3 + (value - sd3pos) / (sd3pos - sd2pos);
  } else if (z < -3) {
    const sd3neg = M * Math.pow(1 + L * S * -3, 1 / L);
    const sd2neg = M * Math.pow(1 + L * S * -2, 1 / L);
    z = -3 + (value - sd3neg) / (sd2neg - sd3neg);
  }
  return Math.round(z * 100) / 100;
}

function classifyZScore(z: number | null, lowLabel: string, severeLabel: string): string {
  if (z === null) return 'Reference standard not configured';
  if (z < -3) return `${severeLabel} (Z < -3)`;
  if (z < -2) return `${lowLabel} (-3 ≤ Z < -2)`;
  if (z > 2) return 'Above +2 SD';
  return 'Within expected WHO range (-2 to +2 SD)';
}

export function calculateAgeInDays(dateOfBirth: string, referenceDate?: string): number {
  const dob = new Date(dateOfBirth);
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  const diffMs = ref.getTime() - dob.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatAgeDisplay(ageInDays: number): string {
  if (ageInDays < 30) return `${ageInDays} days`;
  const totalMonths = Math.floor(ageInDays / 30.4375);
  if (totalMonths < 24) return `${totalMonths} months`;
  const years = Math.floor(totalMonths / 12);
  const remMonths = totalMonths % 12;
  return remMonths > 0 ? `${years}y ${remMonths}m` : `${years} years`;
}

export function computeGrowthIndicators(params: {
  sex: Sex;
  ageInDays: number;
  heightCm: number;
  weightKg: number;
}): { referenceStandard: string; calculatedIndicators: CalculatedGrowthIndicators } {
  const ageMonths = params.ageInDays / 30.4375;

  // CRITICAL: Do NOT apply under-5 WHO standards to children >= 60 months (5+ years)
  if (ageMonths >= 60) {
    return {
      referenceStandard: 'WHO 5–19 Years Reference Required (Not Configured for Under-5 Tool)',
      calculatedIndicators: {
        wfaZ: null,
        hfaZ: null,
        wfhZ: null,
        wfaCategory: '5+ years: configure WHO 5–19y reference standard',
        hfaCategory: '5+ years: configure WHO 5–19y reference standard',
        wfhCategory: 'Not applicable above 120cm / 60 months',
        hasUnderFiveStandard: false,
        screeningFlag: 'reference_unavailable',
        summaryNote:
          'Child is 5 years or older. Under-5 WHO standards are intentionally withheld; configure WHO 5–19 year standards or refer to PHC for age-appropriate assessment.',
      },
    };
  }

  const wfaTable = params.sex === 'male' ? WFA_BOYS : WFA_GIRLS;
  const hfaTable = params.sex === 'male' ? HFA_BOYS : HFA_GIRLS;
  const wfhTable = params.sex === 'male' ? WFH_BOYS : WFH_GIRLS;

  const wfaLms = interpolateLmsByMonth(wfaTable, ageMonths);
  const hfaLms = interpolateLmsByMonth(hfaTable, ageMonths);
  const wfhLms = interpolateLmsByHeight(wfhTable, params.heightCm);

  const wfaZ = computeWhoZScore(params.weightKg, wfaLms.L, wfaLms.M, wfaLms.S);
  const hfaZ = computeWhoZScore(params.heightCm, hfaLms.L, hfaLms.M, hfaLms.S);
  const wfhZ = wfhLms ? computeWhoZScore(params.weightKg, wfhLms.L, wfhLms.M, wfhLms.S) : null;

  const wfaCategory = classifyZScore(wfaZ, 'Moderate underweight concern', 'Severe underweight concern');
  const hfaCategory = classifyZScore(hfaZ, 'Moderate stunting concern', 'Severe stunting concern');
  const wfhCategory =
    wfhZ === null
      ? 'Height outside 45–120 cm WFH table range'
      : classifyZScore(wfhZ, 'Moderate wasting concern', 'Severe wasting concern');

  const minZ = Math.min(wfaZ, hfaZ, wfhZ ?? 0);
  let screeningFlag: CalculatedGrowthIndicators['screeningFlag'] = 'none';
  if (minZ < -3) screeningFlag = 'high_concern';
  else if (minZ < -2) screeningFlag = 'moderate_concern';

  const summaryNote =
    screeningFlag === 'none'
      ? 'Measurements fall within expected WHO 0–60 month reference bands. Continue monthly monitoring.'
      : 'Screening flag detected (not a medical diagnosis). Recommend review by Anganwadi worker and professional PHC/ANM assessment.';

  return {
    referenceStandard: 'WHO Child Growth Standards (0–60 months, MGRS 2006)',
    calculatedIndicators: {
      wfaZ,
      hfaZ,
      wfhZ,
      wfaCategory,
      hfaCategory,
      wfhCategory,
      hasUnderFiveStandard: true,
      screeningFlag,
      summaryNote,
    },
  };
}

export function getWhoReferenceBands(sex: Sex) {
  const wfaTable = sex === 'male' ? WFA_BOYS : WFA_GIRLS;
  const hfaTable = sex === 'male' ? HFA_BOYS : HFA_GIRLS;

  return wfaTable.map((w, idx) => {
    const h = hfaTable[idx];
    const wMinus2 = w.M * Math.pow(1 + w.L * w.S * -2, 1 / w.L);
    const wPlus2 = w.M * Math.pow(1 + w.L * w.S * 2, 1 / w.L);
    const hMinus2 = h.M * (1 - 2 * h.S);
    const hPlus2 = h.M * (1 + 2 * h.S);
    return {
      months: w.months,
      weightMedian: Math.round(w.M * 10) / 10,
      weightMinus2SD: Math.round(wMinus2 * 10) / 10,
      weightPlus2SD: Math.round(wPlus2 * 10) / 10,
      heightMedian: Math.round(h.M * 10) / 10,
      heightMinus2SD: Math.round(hMinus2 * 10) / 10,
      heightPlus2SD: Math.round(hPlus2 * 10) / 10,
    };
  });
}

export interface DeterministicAlertCandidate {
  alertType:
    | 'underweight_concern'
    | 'stunting_concern'
    | 'wasting_concern'
    | 'growth_faltering';
  severity: 'moderate' | 'high';
  reason: string;
  measurementReference: string;
  suggestedNextAction: string;
}

export function evaluateDeterministicAlerts(
  newRecord: {
    measurementDate: string;
    heightCm: number;
    weightKg: number;
    calculatedIndicators: CalculatedGrowthIndicators;
  },
  previousRecords: GrowthRecord[],
): DeterministicAlertCandidate[] {
  const alerts: DeterministicAlertCandidate[] = [];
  const { wfaZ, hfaZ, wfhZ, hasUnderFiveStandard } = newRecord.calculatedIndicators;
  const refText = `${newRecord.measurementDate}: ${newRecord.weightKg}kg, ${newRecord.heightCm}cm`;

  if (!hasUnderFiveStandard) return alerts;

  if (wfaZ !== null && wfaZ < -2) {
    alerts.push({
      alertType: 'underweight_concern',
      severity: wfaZ < -3 ? 'high' : 'moderate',
      reason: `Screening flag: Weight-for-Age Z-score is ${wfaZ} (below -2 SD WHO standard). This is a screening indicator, not a medical diagnosis.`,
      measurementReference: `${refText} (WFA Z: ${wfaZ})`,
      suggestedNextAction:
        'Verify weighing scale calibration, review daily protein/energy intake, and refer to PHC/ANM for professional nutrition assessment.',
    });
  }

  if (hfaZ !== null && hfaZ < -2) {
    alerts.push({
      alertType: 'stunting_concern',
      severity: hfaZ < -3 ? 'high' : 'moderate',
      reason: `Screening flag: Height-for-Age Z-score is ${hfaZ} (below -2 SD WHO standard). This is a screening indicator, not a medical diagnosis.`,
      measurementReference: `${refText} (HFA Z: ${hfaZ})`,
      suggestedNextAction:
        'Check height board technique, review long-term dietary diversity, and schedule ANM/PHC consultation.',
    });
  }

  if (wfhZ !== null && wfhZ < -2) {
    alerts.push({
      alertType: 'wasting_concern',
      severity: wfhZ < -3 ? 'high' : 'moderate',
      reason: `Screening flag: Weight-for-Height Z-score is ${wfhZ} (below -2 SD WHO standard). Requires prompt professional evaluation.`,
      measurementReference: `${refText} (WFH Z: ${wfhZ})`,
      suggestedNextAction:
        'Schedule immediate PHC/Medical Officer evaluation and home-visit counselling; do not self-prescribe therapeutic feeds.',
    });
  }

  if (previousRecords.length > 0 && wfaZ !== null) {
    const sortedPrev = [...previousRecords].sort((a, b) =>
      b.measurementDate.localeCompare(a.measurementDate),
    );
    const prevWfa = sortedPrev[0]?.calculatedIndicators?.wfaZ;
    if (prevWfa !== null && prevWfa !== undefined && prevWfa - wfaZ >= 0.6) {
      alerts.push({
        alertType: 'growth_faltering',
        severity: 'moderate',
        reason: `Screening flag: Weight-for-Age Z-score dropped from ${prevWfa} to ${wfaZ} since ${sortedPrev[0].measurementDate}.`,
        measurementReference: `${refText} (Δ WFA Z: ${(wfaZ - prevWfa).toFixed(2)})`,
        suggestedNextAction:
          'Arrange parent counselling, check recent illness history, and schedule 14-day re-weighing.',
      });
    }
  }

  return alerts;
}
