import { GoogleGenAI, Type } from '@google/genai';
import { KARNATAKA_FOOD_DATABASE } from '../../src/data/karnatakaFoods.ts';
import type { z } from 'zod';
import type {
  MealPlanRequestSchema,
  FoodImageAnalysisSchema,
  MitraChatSchema,
} from '../validators/schemas.ts';

const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatFoodReferenceContext(allergies: string[]): string {
  const normalizedAllergies = allergies.map((a) => a.toLowerCase().trim());
  const safeFoods = KARNATAKA_FOOD_DATABASE.filter((item) => {
    const hay = `${item.name} ${item.kannadaName} ${item.category}`.toLowerCase();
    return !normalizedAllergies.some((alg) => alg && hay.includes(alg));
  });

  return safeFoods
    .map(
      (f) =>
        `- ${f.name} (${f.kannadaName}) [${f.category}]: ${f.servingSizeGrams}g serving = ${f.calories} kcal, ${f.proteinG}g protein, ${f.ironMg ?? 0}mg iron, ${f.calciumMg ?? 0}mg Ca, illustrative ₹${f.illustrativeUnitPriceInr}, minAge=${f.minAgeMonths}m. Safety: ${f.chokingNote ?? 'Standard'}`,
    )
    .join('\n');
}

export async function generateGroundedMealPlan(
  input: z.infer<typeof MealPlanRequestSchema>,
) {
  // Hard safety guard: Under 6 months -> exclusive breastfeeding educational guidance ONLY
  if (input.ageMonths < 6) {
    return {
      isInfantUnderSixMonths: true,
      planType: 'infant_guidance' as const,
      meals: [],
      estimatedDailyCost: 0,
      nutritionReference:
        'WHO & MoHFW IYCF Guidelines: Exclusive breastfeeding for the first 6 months (0–180 days).',
      safetyPrecautions:
        'Do NOT give water, animal milk, honey, biscuits, or complementary solid foods before 6 completed months. Feed on demand day and night. Consult an Anganwadi worker or PHC doctor if feeding difficulties occur.',
      breastfeedingGuidance: {
        headline: 'Exclusive Breastfeeding Guidance (Under 6 Months)',
        kannadaHeadline: '6 ತಿಂಗಳೊಳಗಿನ ಶಿಶುಗಳಿಗೆ ತಾಯಿಯ ಎದೆಹಾಲು ಮಾತ್ರ',
        keyPoints: [
          'Provide only breast milk on demand (8–12 times in 24 hours); no extra water is needed even in warm weather.',
          'Ensure proper latching and maternal hydration/nutrition (ragi, green gram, leafy greens, and milk for the mother).',
          'Track monthly growth at the Anganwadi centre and consult a pediatrician or ANM for any feeding concerns.',
          'Prepare to introduce smooth, mashed complementary foods (like ragi porridge) only after completing 6 months.',
        ],
      },
    };
  }

  const ai = getAiClient();
  const dailyBudget =
    input.budgetPeriod === 'weekly' ? Math.round(input.budgetInr / 7) : input.budgetInr;

  const foodRef = formatFoodReferenceContext(input.allergies);
  const ageGuidance =
    input.ageMonths <= 24
      ? 'Child is 6–24 months: follow safe IYCF complementary-feeding guidance (soft, mashed/finely minced textures, small frequent meals alongside continued breastfeeding, NO whole nuts, NO honey under 12m, low salt/sugar).'
      : 'Child is 25–72 months: age-appropriate balanced preschool meals; still avoid whole hard nuts as choking hazard under 4 years.';

  const systemInstruction = `You are a pediatric child-nutrition planner supporting Karnataka Anganwadi centres.
CRITICAL SAFETY RULES:
1. Ground all nutrient values and food choices strictly in the VERIFIED KARNATAKA FOOD REFERENCE provided below. Do not invent ungrounded food nutrient numbers.
2. NEVER include any food that conflicts with these allergies: ${input.allergies.length ? input.allergies.join(', ') : 'None recorded'}.
3. Respect dietary preferences (${input.dietaryPreferences.join(', ') || 'Standard'}) and restrictions (${input.dietaryRestrictions.join(', ') || 'None'}).
4. Do NOT prescribe medical supplements, syrups, or therapeutic clinical diets.
5. ${ageGuidance}
6. Include Breakfast, Morning Snack, Lunch, Evening Snack, and Dinner. Keep total daily estimated cost near or under ₹${dailyBudget} (illustrative Karnataka prices).
7. Output concise, practical Karnataka recipes (e.g., Ragi malt, Ragi porridge, Moong dal khichdi, Soppu saaru, Mashed banana, Roasted hurigadale powder where safe).

VERIFIED KARNATAKA FOOD REFERENCE:
${foodRef}`;

  const prompt = `Create a 1-day balanced meal plan for ${input.childName} (Age: ${input.ageMonths} months, Sex: ${input.sex}).
Available ingredients at home/centre: ${input.availableIngredients.length ? input.availableIngredients.join(', ') : 'Local Karnataka staples (ragi, rice, green gram, vegetables, banana)'}.
Target daily budget: ₹${dailyBudget} (illustrative).
Region: ${input.region}.`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          meals: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                slot: {
                  type: Type.STRING,
                  description: 'One of: Breakfast, Morning Snack, Lunch, Evening Snack, Dinner',
                },
                mealName: { type: Type.STRING },
                kannadaMealName: { type: Type.STRING },
                foodItems: { type: Type.ARRAY, items: { type: Type.STRING } },
                ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                servingQuantity: { type: Type.STRING },
                preparationMethod: { type: Type.STRING },
                approxCalories: { type: Type.NUMBER },
                approxProteinG: { type: Type.NUMBER },
                estimatedCostInr: { type: Type.NUMBER },
                safetyTextureNote: { type: Type.STRING },
              },
              required: [
                'slot',
                'mealName',
                'foodItems',
                'ingredients',
                'servingQuantity',
                'preparationMethod',
                'approxCalories',
                'approxProteinG',
                'estimatedCostInr',
                'safetyTextureNote',
              ],
            },
          },
          estimatedDailyCost: { type: Type.NUMBER },
          nutritionReference: { type: Type.STRING },
          safetyPrecautions: { type: Type.STRING },
        },
        required: ['meals', 'estimatedDailyCost', 'nutritionReference', 'safetyPrecautions'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  return {
    isInfantUnderSixMonths: false,
    planType: input.budgetPeriod === 'weekly' ? ('weekly' as const) : ('daily' as const),
    meals: Array.isArray(parsed.meals) ? parsed.meals : [],
    estimatedDailyCost: Number(parsed.estimatedDailyCost ?? dailyBudget),
    nutritionReference:
      parsed.nutritionReference ||
      'Grounded in ICMR-NIN / IFCT Karnataka Food Reference Database (approximate values).',
    safetyPrecautions:
      parsed.safetyPrecautions ||
      'Serve freshly cooked warm meals, wash hands before feeding, and adapt texture to child age.',
  };
}

export async function analyzeFoodPhoto(input: z.infer<typeof FoodImageAnalysisSchema>) {
  const ai = getAiClient();

  const systemInstruction = `You are a child nutrition food-photo analyzer for Karnataka Anganwadi centres.
CRITICAL RULES:
1. Identify visible food items and their food categories (grain/carbohydrate, pulse/protein, vegetable, fruit, dairy/egg, fats).
2. Give approximate portion estimates and nutrient summaries ONLY when reasonably visible; clearly state uncertainty when hidden ingredients (oil, salt, ghee, portion depth) cannot be measured from a photo.
3. NEVER claim exact calorie or nutrient counts from a photograph alone.
4. NEVER diagnose malnutrition or classify a child's medical health status from a food photograph.
5. Suggest affordable, locally available Karnataka additions (e.g., spinach/palak, carrot, banana, boiled egg, curd, ragi) for any missing food groups.`;

  const imagePart = {
    inlineData: {
      mimeType: input.mimeType,
      data: input.imageBase64,
    },
  };

  const textPart = {
    text: `Analyze this child meal photograph for food groups, approximate visible portions, missing food groups, and affordable Karnataka additions.${
      input.ageMonths !== undefined ? ` Child age: ${input.ageMonths} months.` : ''
    }${input.notes ? ` Context note: ${input.notes}` : ''}`,
  };

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: { parts: [imagePart, textPart] },
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          identifiedItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                kannadaName: { type: Type.STRING },
                category: { type: Type.STRING },
                estimatedPortion: { type: Type.STRING },
                approxCaloriesRange: { type: Type.STRING },
                keyNutrients: { type: Type.STRING },
              },
              required: [
                'name',
                'category',
                'estimatedPortion',
                'approxCaloriesRange',
                'keyNutrients',
              ],
            },
          },
          missingFoodGroups: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedAdditions: { type: Type.ARRAY, items: { type: Type.STRING } },
          confidenceLevel: { type: Type.STRING },
          uncertaintyNote: { type: Type.STRING },
        },
        required: [
          'identifiedItems',
          'missingFoodGroups',
          'suggestedAdditions',
          'confidenceLevel',
          'uncertaintyNote',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const rawConf = String(parsed.confidenceLevel ?? 'medium').toLowerCase();
  const confidenceLevel: 'high' | 'medium' | 'low' =
    rawConf === 'high' || rawConf === 'low' ? rawConf : 'medium';

  return {
    identifiedItems: Array.isArray(parsed.identifiedItems) ? parsed.identifiedItems : [],
    missingFoodGroups: Array.isArray(parsed.missingFoodGroups) ? parsed.missingFoodGroups : [],
    suggestedAdditions: Array.isArray(parsed.suggestedAdditions) ? parsed.suggestedAdditions : [],
    confidenceLevel,
    uncertaintyNote:
      parsed.uncertaintyNote ||
      'Portion weight, oil/ghee quantity, and cooking dilution cannot be measured precisely from a photograph.',
    disclaimer:
      'Image-based nutritional estimates are approximate. Actual nutritional content depends on ingredient quantity, preparation and portion size.',
  };
}

export async function askPoshanMitra(input: z.infer<typeof MitraChatSchema>) {
  const ai = getAiClient();
  const langInstruction =
    input.language === 'kn'
      ? 'Respond primarily in simple, warm, everyday Kannada (ಕನ್ನಡ script) that rural parents and Anganwadi workers in Karnataka easily understand. You may include key English food terms in brackets if helpful.'
      : 'Respond in clear, warm, accessible English tailored for parents and Anganwadi workers in Karnataka.';

  const systemInstruction = `You are "POSHAN Mitra – ನಿಮ್ಮ ಪೌಷ್ಟಿಕ ಆಹಾರ ಸಹಾಯಕ", a friendly child-nutrition education assistant for Karnataka Anganwadi families.
${langInstruction}
STRICT SAFETY GUARDRAILS:
1. NEVER diagnose medical conditions, diseases, or malnutrition, and NEVER prescribe medicines, clinical treatments, or dosage supplements.
2. Always recommend visiting the local Anganwadi centre, ANM, or Primary Health Centre (PHC) doctor if a child has poor appetite, illness, or growth concerns.
3. Recommend safe, affordable local Karnataka foods (ragi malt, green gram, palak/drumstick leaves, banana, milk/curd, boiled egg, finely powdered roasted groundnuts for >12m without allergy).
4. Remind parents of exclusive breastfeeding for infants under 6 months.
5. Keep answers concise (3–6 clear sentences or short bullets).`;

  const historyContext =
    input.history.length > 0
      ? `Recent conversation:\n${input.history
          .map((m) => `${m.role === 'user' ? 'User' : 'POSHAN Mitra'}: ${m.text}`)
          .join('\n')}\n\n`
      : '';

  const ageCtx =
    input.childAgeMonths !== undefined
      ? `[Context: Asking about a child aged ${input.childAgeMonths} months]\n`
      : '';

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `${historyContext}${ageCtx}User question: ${input.message}`,
    config: {
      systemInstruction,
    },
  });

  return {
    reply:
      response.text?.trim() ||
      (input.language === 'kn'
        ? 'ಕ್ಷಮಿಸಿ, ಉತ್ತರ ಸಿದ್ಧಪಡಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
        : 'I could not generate a response right now. Please try again.'),
  };
}
