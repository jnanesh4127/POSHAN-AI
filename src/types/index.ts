export type UserRole = 'admin' | 'worker' | 'parent';
export type LanguageCode = 'en' | 'kn';
export type Sex = 'male' | 'female';
export type ConsentStatus = 'granted' | 'pending' | 'declined';
export type MeasurementMethod = 'standing_height' | 'recumbent_length';
export type MeasurementSource = 'anganwadi_centre' | 'home_visit' | 'phc_referral';
export type FoodCategory = 'grain' | 'pulse' | 'vegetable' | 'fruit' | 'dairy_egg' | 'nuts_oil';
export type AlertType =
  | 'underweight_concern'
  | 'stunting_concern'
  | 'wasting_concern'
  | 'growth_faltering'
  | 'missing_measurement'
  | 'follow_up_overdue';
export type AlertSeverity = 'moderate' | 'high';
export type AlertStatus = 'new' | 'reviewed' | 'referred' | 'follow_up_scheduled' | 'resolved';
export type FollowUpActionType = 'home_visit' | 'reweighing' | 'phc_referral' | 'parent_counselling';
export type FollowUpStatus = 'scheduled' | 'completed' | 'missed' | 'cancelled';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  requestedRole?: 'none' | 'worker';
  centreId?: string;
  preferredLanguage: LanguageCode;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnganwadiCentre {
  centreId: string;
  name: string;
  code: string;
  district: string;
  taluk: string;
  villageOrWard: string;
  address?: string;
  workerIds?: string[];
  isActive: boolean;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChildProfile {
  childId: string;
  name: string;
  dateOfBirth: string;
  sex: Sex;
  parentId?: string;
  parentName: string;
  parentContact: string;
  parentEmail?: string;
  centreId: string;
  workerIds?: string[];
  locality: string;
  dietaryPreferences: string[];
  allergies: string[];
  dietaryRestrictions: string[];
  consentStatus: ConsentStatus;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CalculatedGrowthIndicators {
  wfaZ: number | null;
  hfaZ: number | null;
  wfhZ: number | null;
  wfaCategory: string;
  hfaCategory: string;
  wfhCategory: string;
  hasUnderFiveStandard: boolean;
  screeningFlag: 'none' | 'moderate_concern' | 'high_concern' | 'reference_unavailable';
  summaryNote: string;
}

export interface GrowthRecord {
  recordId: string;
  childId: string;
  centreId: string;
  parentId?: string;
  workerIds?: string[];
  measurementDate: string;
  ageInDays: number;
  heightCm: number;
  weightKg: number;
  measurementMethod: MeasurementMethod;
  measurementSource: MeasurementSource;
  recordedBy: string;
  referenceStandard: string;
  calculatedIndicators: CalculatedGrowthIndicators;
  isDemo?: boolean;
  createdAt?: unknown;
}

export interface MealSlotItem {
  slot: 'Breakfast' | 'Morning Snack' | 'Lunch' | 'Evening Snack' | 'Dinner';
  mealName: string;
  kannadaMealName?: string;
  foodItems: string[];
  ingredients: string[];
  servingQuantity: string;
  preparationMethod: string;
  approxCalories: number;
  approxProteinG: number;
  estimatedCostInr: number;
  safetyTextureNote: string;
}

export interface MealPlan {
  planId: string;
  childId: string;
  centreId: string;
  parentId?: string;
  workerIds?: string[];
  generatedBy: string;
  planType: 'daily' | 'weekly' | 'infant_guidance';
  date: string;
  dailyBudgetInr?: number;
  meals: MealSlotItem[];
  completedMeals: string[];
  estimatedDailyCost: number;
  nutritionReference: string;
  safetyPrecautions?: string;
  status: 'draft' | 'active' | 'completed';
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FoodDatabaseItem {
  foodId: string;
  name: string;
  kannadaName: string;
  category: FoodCategory;
  servingSizeGrams: number;
  calories: number;
  proteinG: number;
  carbsG?: number;
  fatG?: number;
  ironMg?: number;
  calciumMg?: number;
  illustrativeUnitPriceInr: number;
  priceUnitLabel?: string;
  isSamplePrice?: boolean;
  seasonalMonths: string[];
  minAgeMonths: number;
  chokingNote?: string;
  preparationTip?: string;
  isActive: boolean;
  isDemo?: boolean;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AnalyzedFoodItem {
  name: string;
  kannadaName?: string;
  category: string;
  estimatedPortion: string;
  approxCaloriesRange: string;
  keyNutrients: string;
}

export interface FoodAnalysisRecord {
  analysisId: string;
  childId: string;
  centreId: string;
  parentId?: string;
  workerIds?: string[];
  uploadedBy: string;
  imageStoragePath?: string;
  imageUrl?: string;
  identifiedItems: AnalyzedFoodItem[];
  missingFoodGroups: string[];
  suggestedAdditions: string[];
  confidenceLevel: 'high' | 'medium' | 'low';
  uncertaintyNote?: string;
  disclaimer: string;
  isDemo?: boolean;
  createdAt?: unknown;
}

export interface NutritionAlert {
  alertId: string;
  childId: string;
  childName: string;
  centreId: string;
  parentId?: string;
  workerIds?: string[];
  alertType: AlertType;
  severity: AlertSeverity;
  reason: string;
  measurementReference?: string;
  suggestedNextAction?: string;
  status: AlertStatus;
  assignedWorker: string;
  followUpDate?: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearningProgress {
  progressId: string;
  childId: string;
  parentId?: string;
  userId: string;
  totalPoints: number;
  stars: number;
  level: number;
  badges: string[];
  gamesCompleted?: Record<string, number>;
  lastPlayedGame?: string;
  isDemo?: boolean;
  updatedAt?: unknown;
}

export interface RecipeItem {
  recipeId: string;
  title: string;
  kannadaTitle: string;
  ageGroup: '6-12m' | '1-3y' | '3-6y';
  prepTimeMinutes: number;
  estimatedCostInr: number;
  ingredients: string[];
  steps: string[];
  nutritionHighlights?: string;
  safetyNote?: string;
  isActive: boolean;
  isDemo?: boolean;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AppNotification {
  notificationId: string;
  recipientId: string;
  centreId?: string;
  title: string;
  message: string;
  type: 'alert' | 'follow_up' | 'meal_plan' | 'system';
  relatedId?: string;
  isRead: boolean;
  isDemo?: boolean;
  createdAt?: unknown;
}

export interface FollowUpRecord {
  followUpId: string;
  childId: string;
  childName: string;
  centreId: string;
  parentId?: string;
  workerIds?: string[];
  alertId?: string;
  scheduledDate: string;
  assignedWorker: string;
  actionType: FollowUpActionType;
  notes?: string;
  outcome?: string;
  status: FollowUpStatus;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  logId: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  summary?: string;
  createdAt?: unknown;
}

export interface LearningContentItem {
  contentId: string;
  title: string;
  kannadaTitle: string;
  category: 'lesson' | 'quiz' | 'food_group';
  summary: string;
  kannadaSummary?: string;
  ageGroup?: string;
  isActive: boolean;
  isDemo?: boolean;
  updatedAt?: unknown;
}
