import { z } from 'zod';

export const MealPlanRequestSchema = z.object({
  childId: z.string().min(1).max(128),
  childName: z.string().min(1).max(120),
  ageMonths: z.number().min(0).max(120),
  sex: z.enum(['male', 'female']),
  dietaryPreferences: z.array(z.string().max(60)).max(10).default([]),
  allergies: z.array(z.string().max(60)).max(10).default([]),
  dietaryRestrictions: z.array(z.string().max(60)).max(10).default([]),
  availableIngredients: z.array(z.string().max(80)).max(25).default([]),
  budgetInr: z.number().min(5).max(5000),
  budgetPeriod: z.enum(['daily', 'weekly']).default('daily'),
  region: z.string().max(80).default('Karnataka'),
  language: z.enum(['en', 'kn']).default('en'),
});

export const FoodImageAnalysisSchema = z.object({
  childId: z.string().min(1).max(128),
  ageMonths: z.number().min(0).max(120).optional(),
  imageBase64: z.string().min(20).max(8_000_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  notes: z.string().max(300).optional(),
});

export const MitraChatSchema = z.object({
  message: z.string().min(1).max(1000),
  language: z.enum(['en', 'kn']).default('kn'),
  childAgeMonths: z.number().min(0).max(120).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1000),
      }),
    )
    .max(12)
    .default([]),
});
