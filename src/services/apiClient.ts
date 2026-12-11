import { auth } from '../firebase/config.ts';
import type { MealSlotItem, AnalyzedFoodItem } from '../types/index.ts';

async function postAuthed<T>(url: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with your verified account to use AI features.');
  }
  const token = await user.getIdToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export interface GeneratedMealPlanResponse {
  isInfantUnderSixMonths: boolean;
  planType: 'daily' | 'weekly' | 'infant_guidance';
  meals: MealSlotItem[];
  estimatedDailyCost: number;
  nutritionReference: string;
  safetyPrecautions: string;
  breastfeedingGuidance?: {
    headline: string;
    kannadaHeadline: string;
    keyPoints: string[];
  };
}

export interface AnalyzedFoodResponse {
  identifiedItems: AnalyzedFoodItem[];
  missingFoodGroups: string[];
  suggestedAdditions: string[];
  confidenceLevel: 'high' | 'medium' | 'low';
  uncertaintyNote: string;
  disclaimer: string;
}

export function requestAiMealPlan(payload: {
  childId: string;
  childName: string;
  ageMonths: number;
  sex: 'male' | 'female';
  dietaryPreferences: string[];
  allergies: string[];
  dietaryRestrictions: string[];
  availableIngredients: string[];
  budgetInr: number;
  budgetPeriod: 'daily' | 'weekly';
  region: string;
  language: 'en' | 'kn';
}) {
  return postAuthed<GeneratedMealPlanResponse>('/api/ai/meal-plan', payload);
}

export function requestFoodImageAnalysis(payload: {
  childId: string;
  ageMonths?: number;
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  notes?: string;
}) {
  return postAuthed<AnalyzedFoodResponse>('/api/ai/analyze-food', payload);
}

export function requestMitraReply(payload: {
  message: string;
  language: 'en' | 'kn';
  childAgeMonths?: number;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}) {
  return postAuthed<{ reply: string }>('/api/ai/mitra', payload);
}
