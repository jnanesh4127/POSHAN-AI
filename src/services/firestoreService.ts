import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  arrayUnion,
  serverTimestamp,
  writeBatch,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config.ts';
import type {
  AnganwadiCentre,
  ChildProfile,
  FollowUpRecord,
  FoodAnalysisRecord,
  FoodDatabaseItem,
  GrowthRecord,
  LearningContentItem,
  LearningProgress,
  MealPlan,
  AppNotification,
  NutritionAlert,
  RecipeItem,
  UserProfile,
  UserRole,
} from '../types/index.ts';
import {
  KARNATAKA_FOOD_DATABASE,
  KARNATAKA_RECIPES,
  DEFAULT_LEARNING_CONTENT,
} from '../data/karnatakaFoods.ts';
import {
  DEMO_CENTRE,
  buildDemoAlerts,
  buildDemoChildren,
  buildDemoFollowUps,
  buildDemoFoodAnalyses,
  buildDemoGrowthRecords,
  buildDemoLearningProgress,
  buildDemoMealPlans,
} from '../data/demoSeedData.ts';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function writeAuditLog(params: {
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  summary?: string;
}) {
  const logId = makeSafeId('log');
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      logId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.action.slice(0, 120),
      targetCollection: params.targetCollection.slice(0, 80),
      targetId: params.targetId.slice(0, 128),
      summary: (params.summary ?? '').slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function fetchCollectionWithConstraints<T>(
  collectionName: string,
  constraints: QueryConstraint[],
): Promise<T[]> {
  try {
    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export function subscribeCollectionWithConstraints<T>(
  collectionName: string,
  constraints: QueryConstraint[],
  onData: (items: T[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(collection(db, collectionName), ...constraints);
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as T));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function upsertUserProfileOnLogin(params: {
  uid: string;
  name: string;
  email: string;
  isBootstrappedAdmin: boolean;
}): Promise<UserProfile> {
  const existing = await getUserProfile(params.uid);
  if (existing) {
    return existing;
  }
  const newUser: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
    uid: params.uid,
    name: (params.name || params.email.split('@')[0] || 'User').slice(0, 120),
    email: params.email.slice(0, 180),
    phone: '',
    role: params.isBootstrappedAdmin ? 'admin' : 'parent',
    requestedRole: 'none',
    centreId: params.isBootstrappedAdmin ? DEMO_CENTRE.centreId : '',
    preferredLanguage: 'en',
    isDemo: false,
  };
  try {
    await setDoc(doc(db, 'users', params.uid), {
      ...newUser,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newUser as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${params.uid}`);
  }
}

export async function updateUserSelfProfile(
  uid: string,
  updates: { name?: string; phone?: string; preferredLanguage?: 'en' | 'kn'; requestedRole?: 'none' | 'worker' },
) {
  const cleanUpdates = Object.fromEntries(
    Object.entries(updates).filter(([, v]) => v !== undefined),
  );
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminUpdateUserRole(
  targetUid: string,
  updates: { role: UserRole; centreId?: string; requestedRole?: 'none' | 'worker' },
  actorId: string,
) {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: updates.role,
      centreId: updates.centreId ?? '',
      requestedRole: updates.requestedRole ?? 'none',
      updatedAt: serverTimestamp(),
    });

    // Propagate worker access across existing centre & child-scoped collections
    if ((updates.role === 'worker' || updates.role === 'admin') && updates.centreId) {
      const centreRef = doc(db, 'centres', updates.centreId);
      const centreSnap = await getDoc(centreRef);
      if (centreSnap.exists()) {
        await updateDoc(centreRef, {
          workerIds: arrayUnion(targetUid),
          updatedAt: serverTimestamp(),
        });
      }

      const withUpdatedAt = ['children', 'meal_plans', 'nutrition_alerts', 'follow_ups'];
      const withoutUpdatedAt = ['growth_records', 'food_analyses'];

      await Promise.all([
        ...withUpdatedAt.map(async (col) => {
          const snap = await getDocs(
            query(collection(db, col), where('centreId', '==', updates.centreId)),
          );
          await Promise.all(
            snap.docs.map((d) =>
              updateDoc(d.ref, {
                workerIds: arrayUnion(targetUid),
                updatedAt: serverTimestamp(),
              }),
            ),
          );
        }),
        ...withoutUpdatedAt.map(async (col) => {
          const snap = await getDocs(
            query(collection(db, col), where('centreId', '==', updates.centreId)),
          );
          await Promise.all(
            snap.docs.map((d) =>
              updateDoc(d.ref, {
                workerIds: arrayUnion(targetUid),
              }),
            ),
          );
        }),
      ]);
    }

    await writeAuditLog({
      actorId,
      actorRole: 'admin',
      action: 'update_user_role',
      targetCollection: 'users',
      targetId: targetUid,
      summary: `Assigned role=${updates.role}, centre=${updates.centreId || 'none'}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function saveCentre(
  centre: Omit<AnganwadiCentre, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  actorId: string,
) {
  try {
    if (isNew) {
      await setDoc(doc(db, 'centres', centre.centreId), {
        ...centre,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'centres', centre.centreId), {
        name: centre.name,
        code: centre.code,
        district: centre.district,
        taluk: centre.taluk,
        villageOrWard: centre.villageOrWard,
        address: centre.address ?? '',
        workerIds: centre.workerIds ?? [],
        isActive: centre.isActive,
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog({
      actorId,
      actorRole: 'admin',
      action: isNew ? 'create_centre' : 'update_centre',
      targetCollection: 'centres',
      targetId: centre.centreId,
      summary: centre.name,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `centres/${centre.centreId}`);
  }
}

export async function registerChild(
  child: Omit<ChildProfile, 'createdAt' | 'updatedAt'>,
  actorRole: UserRole,
) {
  try {
    await setDoc(doc(db, 'children', child.childId), {
      ...child,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId: child.createdBy,
      actorRole,
      action: 'register_child',
      targetCollection: 'children',
      targetId: child.childId,
      summary: `Registered ${child.name} at ${child.centreId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `children/${child.childId}`);
  }
}

export async function updateChildProfile(
  childId: string,
  updates: Partial<ChildProfile>,
  actorId: string,
  actorRole: UserRole,
) {
  const cleanUpdates = Object.fromEntries(
    Object.entries(updates).filter(([, v]) => v !== undefined),
  );
  try {
    await updateDoc(doc(db, 'children', childId), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId,
      actorRole,
      action: 'update_child',
      targetCollection: 'children',
      targetId: childId,
      summary: `Updated fields: ${Object.keys(cleanUpdates).join(', ')}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `children/${childId}`);
  }
}

export async function saveGrowthRecord(
  record: Omit<GrowthRecord, 'createdAt'>,
  actorRole: UserRole,
) {
  try {
    await setDoc(doc(db, 'growth_records', record.recordId), {
      ...record,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId: record.recordedBy,
      actorRole,
      action: 'record_growth',
      targetCollection: 'growth_records',
      targetId: record.recordId,
      summary: `Child ${record.childId}: ${record.weightKg}kg, ${record.heightCm}cm`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `growth_records/${record.recordId}`);
  }
}

export async function saveMealPlan(plan: Omit<MealPlan, 'createdAt' | 'updatedAt'>, actorRole: UserRole) {
  try {
    await setDoc(doc(db, 'meal_plans', plan.planId), {
      ...plan,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId: plan.generatedBy,
      actorRole,
      action: 'save_meal_plan',
      targetCollection: 'meal_plans',
      targetId: plan.planId,
      summary: `Saved ${plan.planType} meal plan for child ${plan.childId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `meal_plans/${plan.planId}`);
  }
}

export async function updateMealPlanCompletion(
  planId: string,
  completedMeals: string[],
  status: 'draft' | 'active' | 'completed',
) {
  try {
    await updateDoc(doc(db, 'meal_plans', planId), {
      completedMeals,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `meal_plans/${planId}`);
  }
}

export async function saveFoodAnalysis(
  analysis: Omit<FoodAnalysisRecord, 'createdAt'>,
  actorRole: UserRole,
) {
  try {
    await setDoc(doc(db, 'food_analyses', analysis.analysisId), {
      ...analysis,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId: analysis.uploadedBy,
      actorRole,
      action: 'save_food_analysis',
      targetCollection: 'food_analyses',
      targetId: analysis.analysisId,
      summary: `Analyzed meal image for child ${analysis.childId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `food_analyses/${analysis.analysisId}`);
  }
}

export async function createNutritionAlert(
  alert: Omit<NutritionAlert, 'createdAt' | 'updatedAt'>,
  actorId: string,
  actorRole: UserRole,
) {
  try {
    await setDoc(doc(db, 'nutrition_alerts', alert.alertId), {
      ...alert,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Also notify assigned worker
    const notifId = makeSafeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      recipientId: alert.assignedWorker,
      centreId: alert.centreId,
      title: `Screening Flag: ${alert.childName}`,
      message: alert.reason.slice(0, 480),
      type: 'alert',
      relatedId: alert.alertId,
      isRead: false,
      isDemo: alert.isDemo ?? false,
      createdAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId,
      actorRole,
      action: 'create_nutrition_alert',
      targetCollection: 'nutrition_alerts',
      targetId: alert.alertId,
      summary: `${alert.alertType} (${alert.severity}) for ${alert.childName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `nutrition_alerts/${alert.alertId}`);
  }
}

export async function updateNutritionAlertStatus(
  alertId: string,
  updates: { status: NutritionAlert['status']; followUpDate?: string; suggestedNextAction?: string },
  actorId: string,
  actorRole: UserRole,
) {
  const cleanUpdates = Object.fromEntries(
    Object.entries(updates).filter(([, v]) => v !== undefined),
  );
  try {
    await updateDoc(doc(db, 'nutrition_alerts', alertId), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId,
      actorRole,
      action: 'update_alert_status',
      targetCollection: 'nutrition_alerts',
      targetId: alertId,
      summary: `Status -> ${updates.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `nutrition_alerts/${alertId}`);
  }
}

export async function saveFollowUp(
  fu: Omit<FollowUpRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  actorId: string,
  actorRole: UserRole,
) {
  try {
    if (isNew) {
      await setDoc(doc(db, 'follow_ups', fu.followUpId), {
        ...fu,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'follow_ups', fu.followUpId), {
        scheduledDate: fu.scheduledDate,
        actionType: fu.actionType,
        notes: fu.notes ?? '',
        outcome: fu.outcome ?? '',
        status: fu.status,
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog({
      actorId,
      actorRole,
      action: isNew ? 'create_follow_up' : 'update_follow_up',
      targetCollection: 'follow_ups',
      targetId: fu.followUpId,
      summary: `${fu.childName}: ${fu.actionType} (${fu.status})`,
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `follow_ups/${fu.followUpId}`);
  }
}

export async function saveFoodItem(
  item: Omit<FoodDatabaseItem, 'updatedAt'>,
  isNew: boolean,
  actorId: string,
) {
  try {
    if (isNew) {
      await setDoc(doc(db, 'food_database', item.foodId), {
        ...item,
        updatedBy: actorId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'food_database', item.foodId), {
        ...item,
        updatedBy: actorId,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `food_database/${item.foodId}`);
  }
}

export async function updateFoodPriceOnly(
  foodId: string,
  illustrativeUnitPriceInr: number,
  priceUnitLabel: string,
  actorId: string,
) {
  try {
    await updateDoc(doc(db, 'food_database', foodId), {
      illustrativeUnitPriceInr,
      priceUnitLabel,
      updatedBy: actorId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `food_database/${foodId}`);
  }
}

export async function saveRecipeItem(recipe: Omit<RecipeItem, 'updatedAt'>, isNew: boolean, actorId: string) {
  try {
    await setDoc(doc(db, 'recipes', recipe.recipeId), {
      ...recipe,
      updatedBy: actorId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `recipes/${recipe.recipeId}`);
  }
}

export async function deleteRecipeItem(recipeId: string) {
  try {
    await deleteDoc(doc(db, 'recipes', recipeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `recipes/${recipeId}`);
  }
}

export async function saveLearningContentItem(item: Omit<LearningContentItem, 'updatedAt'>) {
  try {
    await setDoc(doc(db, 'learning_content', item.contentId), {
      ...item,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `learning_content/${item.contentId}`);
  }
}

export async function saveLearningProgress(progress: Omit<LearningProgress, 'updatedAt'>) {
  try {
    const ref = doc(db, 'learning_progress', progress.progressId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        totalPoints: progress.totalPoints,
        stars: progress.stars,
        level: progress.level,
        badges: progress.badges,
        gamesCompleted: progress.gamesCompleted ?? {},
        lastPlayedGame: progress.lastPlayedGame ?? '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...progress,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `learning_progress/${progress.progressId}`);
  }
}

export async function markNotificationRead(notificationId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function seedDemoDataset(adminUid: string): Promise<void> {
  try {
    // Stage 1: Independent parent/catalog entities (centres, food_database, recipes, learning_content)
    const stage1 = writeBatch(db);
    const centreRef = doc(db, 'centres', DEMO_CENTRE.centreId);
    const existingCentre = await getDoc(centreRef);
    if (!existingCentre.exists()) {
      stage1.set(centreRef, {
        ...DEMO_CENTRE,
        workerIds: [...(DEMO_CENTRE.workerIds ?? []), adminUid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const food of KARNATAKA_FOOD_DATABASE) {
      stage1.set(doc(db, 'food_database', food.foodId), {
        ...food,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    }

    for (const recipe of KARNATAKA_RECIPES) {
      stage1.set(doc(db, 'recipes', recipe.recipeId), {
        ...recipe,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    }

    for (const lc of DEFAULT_LEARNING_CONTENT) {
      stage1.set(doc(db, 'learning_content', lc.contentId), {
        ...lc,
        updatedAt: serverTimestamp(),
      });
    }
    await stage1.commit();

    // Stage 2: Demo Children (depends on centres/{centreId} existing)
    const demoChildren = buildDemoChildren(adminUid);
    const childSnaps = await Promise.all(
      demoChildren.map((c) => getDoc(doc(db, 'children', c.childId))),
    );
    const stage2 = writeBatch(db);
    let stage2Count = 0;
    demoChildren.forEach((child, idx) => {
      if (!childSnaps[idx].exists()) {
        stage2.set(doc(db, 'children', child.childId), {
          ...child,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        stage2Count += 1;
      }
    });
    if (stage2Count > 0) {
      await stage2.commit();
    }

    // Stage 3: Child-dependent records (depends on children/{childId} existing)
    const growthList = buildDemoGrowthRecords(adminUid);
    const planList = buildDemoMealPlans(adminUid);
    const analysisList = buildDemoFoodAnalyses(adminUid);
    const alertList = buildDemoAlerts(adminUid);
    const followUpList = buildDemoFollowUps(adminUid);
    const lp = buildDemoLearningProgress(adminUid);
    const notifId = 'demo_notif_welcome';

    const [grSnaps, mpSnaps, faSnaps, alSnaps, fuSnaps, lpSnap, notifSnap] = await Promise.all([
      Promise.all(growthList.map((g) => getDoc(doc(db, 'growth_records', g.recordId)))),
      Promise.all(planList.map((m) => getDoc(doc(db, 'meal_plans', m.planId)))),
      Promise.all(analysisList.map((a) => getDoc(doc(db, 'food_analyses', a.analysisId)))),
      Promise.all(alertList.map((al) => getDoc(doc(db, 'nutrition_alerts', al.alertId)))),
      Promise.all(followUpList.map((fu) => getDoc(doc(db, 'follow_ups', fu.followUpId)))),
      getDoc(doc(db, 'learning_progress', lp.progressId)),
      getDoc(doc(db, 'notifications', notifId)),
    ]);

    const stage3 = writeBatch(db);
    let stage3Count = 0;

    growthList.forEach((gr, idx) => {
      if (!grSnaps[idx].exists()) {
        stage3.set(doc(db, 'growth_records', gr.recordId), {
          ...gr,
          createdAt: serverTimestamp(),
        });
        stage3Count += 1;
      }
    });

    planList.forEach((mp, idx) => {
      if (!mpSnaps[idx].exists()) {
        stage3.set(doc(db, 'meal_plans', mp.planId), {
          ...mp,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        stage3Count += 1;
      }
    });

    analysisList.forEach((fa, idx) => {
      if (!faSnaps[idx].exists()) {
        stage3.set(doc(db, 'food_analyses', fa.analysisId), {
          ...fa,
          createdAt: serverTimestamp(),
        });
        stage3Count += 1;
      }
    });

    alertList.forEach((al, idx) => {
      if (!alSnaps[idx].exists()) {
        stage3.set(doc(db, 'nutrition_alerts', al.alertId), {
          ...al,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        stage3Count += 1;
      }
    });

    followUpList.forEach((fu, idx) => {
      if (!fuSnaps[idx].exists()) {
        stage3.set(doc(db, 'follow_ups', fu.followUpId), {
          ...fu,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        stage3Count += 1;
      }
    });

    if (!lpSnap.exists()) {
      stage3.set(doc(db, 'learning_progress', lp.progressId), {
        ...lp,
        updatedAt: serverTimestamp(),
      });
      stage3Count += 1;
    }

    if (!notifSnap.exists()) {
      stage3.set(doc(db, 'notifications', notifId), {
        notificationId: notifId,
        recipientId: adminUid,
        centreId: DEMO_CENTRE.centreId,
        title: 'Demo Dataset Initialized',
        message: 'Loaded 1 demo Anganwadi centre, 6 fictional child profiles, growth records, alerts, and Karnataka food database.',
        type: 'system',
        relatedId: DEMO_CENTRE.centreId,
        isRead: false,
        isDemo: true,
        createdAt: serverTimestamp(),
      });
      stage3Count += 1;
    }

    if (stage3Count > 0) {
      await stage3.commit();
    }

    await writeAuditLog({
      actorId: adminUid,
      actorRole: 'admin',
      action: 'seed_demo_dataset',
      targetCollection: 'centres',
      targetId: DEMO_CENTRE.centreId,
      summary: 'Seeded clearly labelled POSHAN AI demonstration dataset.',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_demo_dataset');
  }
}

export async function linkChildByParentEmail(childId: string, parentUid: string) {
  try {
    await updateDoc(doc(db, 'children', childId), {
      parentId: parentUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `children/${childId}`);
  }
}

export async function autoLinkParentChildrenByEmail(parentUid: string, parentEmail?: string | null) {
  const normalized = parentEmail?.trim();
  if (!normalized) return 0;
  try {
    const snap = await getDocs(
      query(collection(db, 'children'), where('parentEmail', '==', normalized)),
    );
    let linked = 0;
    for (const d of snap.docs) {
      const data = d.data() as ChildProfile;
      if (!data.parentId) {
        await updateDoc(d.ref, {
          parentId: parentUid,
          updatedAt: serverTimestamp(),
        });
        linked += 1;
      }
    }
    return linked;
  } catch {
    // Non-blocking if no matching children or parent not linking
    return 0;
  }
}

export const OFFLINE_GROWTH_QUEUE_KEY = 'poshan_ai_offline_growth_queue';

export async function syncOfflineGrowthQueue(actorRole: UserRole): Promise<number> {
  if (typeof window === 'undefined' || !navigator.onLine) return 0;
  try {
    const raw = localStorage.getItem(OFFLINE_GROWTH_QUEUE_KEY);
    if (!raw) return 0;
    const queued = JSON.parse(raw) as Array<Omit<GrowthRecord, 'createdAt'>>;
    if (!Array.isArray(queued) || queued.length === 0) return 0;

    const remaining: Array<Omit<GrowthRecord, 'createdAt'>> = [];
    let synced = 0;
    for (const rec of queued) {
      try {
        await saveGrowthRecord(rec, actorRole);
        synced += 1;
      } catch {
        remaining.push(rec);
      }
    }
    if (remaining.length === 0) {
      localStorage.removeItem(OFFLINE_GROWTH_QUEUE_KEY);
    } else {
      localStorage.setItem(OFFLINE_GROWTH_QUEUE_KEY, JSON.stringify(remaining));
    }
    return synced;
  } catch {
    return 0;
  }
}

export async function queryFoodDatabase(): Promise<FoodDatabaseItem[]> {
  return fetchCollectionWithConstraints<FoodDatabaseItem>('food_database', [where('isActive', '==', true)]);
}

export async function queryRecipes(): Promise<RecipeItem[]> {
  return fetchCollectionWithConstraints<RecipeItem>('recipes', [where('isActive', '==', true)]);
}

export async function queryLearningContent(): Promise<LearningContentItem[]> {
  return fetchCollectionWithConstraints<LearningContentItem>('learning_content', [where('isActive', '==', true)]);
}

export async function queryCentres(): Promise<AnganwadiCentre[]> {
  return fetchCollectionWithConstraints<AnganwadiCentre>('centres', [where('isActive', '==', true)]);
}
