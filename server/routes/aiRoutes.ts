import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireFirebaseAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  MealPlanRequestSchema,
  FoodImageAnalysisSchema,
  MitraChatSchema,
} from '../validators/schemas.ts';
import {
  generateGroundedMealPlan,
  analyzeFoodPhoto,
  askPoshanMitra,
} from '../services/geminiService.ts';

export const aiRouter = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a minute before trying again.' },
});

aiRouter.use(aiLimiter);
aiRouter.use(requireFirebaseAuth);

aiRouter.post('/meal-plan', async (req: AuthenticatedRequest, res) => {
  const parsed = MealPlanRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid meal plan request parameters.',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const plan = await generateGroundedMealPlan(parsed.data);
    res.json({ ok: true, data: plan });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate meal plan.';
    console.error('[AI Meal Plan Error]:', message);
    res.status(502).json({ error: message });
  }
});

aiRouter.post('/analyze-food', async (req: AuthenticatedRequest, res) => {
  const parsed = FoodImageAnalysisSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid food image analysis request.',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const analysis = await analyzeFoodPhoto(parsed.data);
    res.json({ ok: true, data: analysis });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to analyze food image.';
    console.error('[AI Food Analysis Error]:', message);
    res.status(502).json({ error: message });
  }
});

aiRouter.post('/mitra', async (req: AuthenticatedRequest, res) => {
  const parsed = MitraChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid assistant question payload.',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const result = await askPoshanMitra(parsed.data);
    res.json({ ok: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to reach POSHAN Mitra.';
    console.error('[AI Mitra Error]:', message);
    res.status(502).json({ error: message });
  }
});
