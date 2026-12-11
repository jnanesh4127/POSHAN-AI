import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { where, type Unsubscribe } from 'firebase/firestore';
import { useAuth } from './AuthContext.tsx';
import {
  fetchCollectionWithConstraints,
  queryCentres,
  queryFoodDatabase,
  queryLearningContent,
  queryRecipes,
  seedDemoDataset,
  subscribeCollectionWithConstraints,
  syncOfflineGrowthQueue,
  autoLinkParentChildrenByEmail,
} from '../services/firestoreService.ts';
import {
  KARNATAKA_FOOD_DATABASE,
  KARNATAKA_RECIPES,
  DEFAULT_LEARNING_CONTENT,
} from '../data/karnatakaFoods.ts';
import {
  DEMO_CENTRE,
  DEMO_PARENTS,
  DEMO_WORKERS,
  buildDemoAlerts,
  buildDemoChildren,
  buildDemoFollowUps,
  buildDemoFoodAnalyses,
  buildDemoGrowthRecords,
  buildDemoLearningProgress,
  buildDemoMealPlans,
} from '../data/demoSeedData.ts';
import type {
  AnganwadiCentre,
  AppNotification,
  AuditLogEntry,
  ChildProfile,
  FollowUpRecord,
  FoodAnalysisRecord,
  FoodDatabaseItem,
  GrowthRecord,
  LearningContentItem,
  LearningProgress,
  MealPlan,
  NutritionAlert,
  RecipeItem,
  UserProfile,
} from '../types/index.ts';

const BOOTSTRAPPED_ADMIN_EMAIL = 'jnanesh4127@gmail.com';

interface DataContextValue {
  centres: AnganwadiCentre[];
  users: UserProfile[];
  childrenList: ChildProfile[];
  growthRecords: GrowthRecord[];
  mealPlans: MealPlan[];
  foodDatabase: FoodDatabaseItem[];
  foodAnalyses: FoodAnalysisRecord[];
  alerts: NutritionAlert[];
  followUps: FollowUpRecord[];
  recipes: RecipeItem[];
  learningContent: LearningContentItem[];
  learningProgress: LearningProgress[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  loading: boolean;
  syncing: boolean;
  lastSyncedAt: Date | null;
  error: string | null;
  refreshData: () => Promise<void>;
  syncNow: () => Promise<void>;
  seedDemo: () => Promise<void>;
  setLocalChildren: React.Dispatch<React.SetStateAction<ChildProfile[]>>;
  setLocalGrowthRecords: React.Dispatch<React.SetStateAction<GrowthRecord[]>>;
  setLocalMealPlans: React.Dispatch<React.SetStateAction<MealPlan[]>>;
  setLocalFoodAnalyses: React.Dispatch<React.SetStateAction<FoodAnalysisRecord[]>>;
  setLocalAlerts: React.Dispatch<React.SetStateAction<NutritionAlert[]>>;
  setLocalFollowUps: React.Dispatch<React.SetStateAction<FollowUpRecord[]>>;
  setLocalLearningProgress: React.Dispatch<React.SetStateAction<LearningProgress[]>>;
  setLocalFoodDatabase: React.Dispatch<React.SetStateAction<FoodDatabaseItem[]>>;
  setLocalNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, profile, isSandboxMode, refreshProfile } = useAuth();

  const [centres, setCentres] = useState<AnganwadiCentre[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [childrenList, setChildrenList] = useState<ChildProfile[]>([]);
  const [growthRecords, setGrowthRecords] = useState<GrowthRecord[]>([]);
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
  const [foodDatabase, setFoodDatabase] = useState<FoodDatabaseItem[]>([]);
  const [foodAnalyses, setFoodAnalyses] = useState<FoodAnalysisRecord[]>([]);
  const [alerts, setAlerts] = useState<NutritionAlert[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [learningContent, setLearningContent] = useState<LearningContentItem[]>([]);
  const [learningProgress, setLearningProgress] = useState<LearningProgress[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSandboxData = useCallback(() => {
    const demoUid = 'demo_worker_lakshmi';
    setCentres([DEMO_CENTRE as AnganwadiCentre]);
    setUsers([...DEMO_WORKERS, ...DEMO_PARENTS] as UserProfile[]);
    setChildrenList(buildDemoChildren(demoUid) as ChildProfile[]);
    setGrowthRecords(buildDemoGrowthRecords(demoUid) as GrowthRecord[]);
    setMealPlans(buildDemoMealPlans(demoUid) as MealPlan[]);
    setFoodDatabase(KARNATAKA_FOOD_DATABASE as FoodDatabaseItem[]);
    setFoodAnalyses(buildDemoFoodAnalyses(demoUid) as FoodAnalysisRecord[]);
    setAlerts(buildDemoAlerts(demoUid) as NutritionAlert[]);
    setFollowUps(buildDemoFollowUps(demoUid) as FollowUpRecord[]);
    setRecipes(KARNATAKA_RECIPES as RecipeItem[]);
    setLearningContent(DEFAULT_LEARNING_CONTENT as LearningContentItem[]);
    setLearningProgress([buildDemoLearningProgress(demoUid) as LearningProgress]);
    setNotifications([
      {
        notificationId: 'sandbox_notif_1',
        recipientId: demoUid,
        title: 'Demo Sandbox Active',
        message:
          'Exploring POSHAN AI with clearly labelled demo records. Sign in to sync live with Cloud Firestore.',
        type: 'system',
        isRead: false,
        isDemo: true,
      },
    ]);
    setAuditLogs([]);
    setError(null);
  }, []);

  const refreshData = useCallback(async () => {
    if (isSandboxMode) {
      loadSandboxData();
      return;
    }

    if (!firebaseUser || !firebaseUser.emailVerified || !profile) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const uid = firebaseUser.uid;
      const isBootstrappedAdmin =
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

      const [centresRes, foodsRes, recipesRes, contentRes, notifRes] = await Promise.all([
        queryCentres(),
        queryFoodDatabase(),
        queryRecipes(),
        queryLearningContent(),
        fetchCollectionWithConstraints<AppNotification>('notifications', [
          where('recipientId', '==', uid),
        ]),
      ]);

      setCentres(centresRes);
      setFoodDatabase(foodsRes.length ? foodsRes : (KARNATAKA_FOOD_DATABASE as FoodDatabaseItem[]));
      setRecipes(recipesRes.length ? recipesRes : (KARNATAKA_RECIPES as RecipeItem[]));
      setLearningContent(
        contentRes.length ? contentRes : (DEFAULT_LEARNING_CONTENT as LearningContentItem[]),
      );
      setNotifications(notifRes);

      if (profile.role === 'admin' && isBootstrappedAdmin) {
        const [
          allUsers,
          allChildren,
          allGrowth,
          allPlans,
          allAnalyses,
          allAlerts,
          allFollowUps,
          allProgress,
          allLogs,
        ] = await Promise.all([
          fetchCollectionWithConstraints<UserProfile>('users', []),
          fetchCollectionWithConstraints<ChildProfile>('children', []),
          fetchCollectionWithConstraints<GrowthRecord>('growth_records', []),
          fetchCollectionWithConstraints<MealPlan>('meal_plans', []),
          fetchCollectionWithConstraints<FoodAnalysisRecord>('food_analyses', []),
          fetchCollectionWithConstraints<NutritionAlert>('nutrition_alerts', []),
          fetchCollectionWithConstraints<FollowUpRecord>('follow_ups', []),
          fetchCollectionWithConstraints<LearningProgress>('learning_progress', []),
          fetchCollectionWithConstraints<AuditLogEntry>('audit_logs', []),
        ]);
        setUsers(allUsers);
        setChildrenList(allChildren);
        setGrowthRecords(allGrowth);
        setMealPlans(allPlans);
        setFoodAnalyses(allAnalyses);
        setAlerts(allAlerts);
        setFollowUps(allFollowUps);
        setLearningProgress(allProgress);
        setAuditLogs(allLogs);
      } else if (profile.role === 'worker' || profile.role === 'admin') {
        const [
          wChildren,
          wGrowth,
          wPlans,
          wAnalyses,
          wAlerts,
          wFollowUps,
        ] = await Promise.all([
          fetchCollectionWithConstraints<ChildProfile>('children', [
            where('workerIds', 'array-contains', uid),
          ]),
          fetchCollectionWithConstraints<GrowthRecord>('growth_records', [
            where('workerIds', 'array-contains', uid),
          ]),
          fetchCollectionWithConstraints<MealPlan>('meal_plans', [
            where('workerIds', 'array-contains', uid),
          ]),
          fetchCollectionWithConstraints<FoodAnalysisRecord>('food_analyses', [
            where('workerIds', 'array-contains', uid),
          ]),
          fetchCollectionWithConstraints<NutritionAlert>('nutrition_alerts', [
            where('workerIds', 'array-contains', uid),
          ]),
          fetchCollectionWithConstraints<FollowUpRecord>('follow_ups', [
            where('workerIds', 'array-contains', uid),
          ]),
        ]);
        setChildrenList(wChildren);
        setGrowthRecords(wGrowth);
        setMealPlans(wPlans);
        setFoodAnalyses(wAnalyses);
        setAlerts(wAlerts);
        setFollowUps(wFollowUps);
      } else {
        const [
          pChildren,
          pGrowth,
          pPlans,
          pAnalyses,
          pAlerts,
          pFollowUps,
          pProgress,
        ] = await Promise.all([
          fetchCollectionWithConstraints<ChildProfile>('children', [
            where('parentId', '==', uid),
          ]),
          fetchCollectionWithConstraints<GrowthRecord>('growth_records', [
            where('parentId', '==', uid),
          ]),
          fetchCollectionWithConstraints<MealPlan>('meal_plans', [
            where('parentId', '==', uid),
          ]),
          fetchCollectionWithConstraints<FoodAnalysisRecord>('food_analyses', [
            where('parentId', '==', uid),
          ]),
          fetchCollectionWithConstraints<NutritionAlert>('nutrition_alerts', [
            where('parentId', '==', uid),
          ]),
          fetchCollectionWithConstraints<FollowUpRecord>('follow_ups', [
            where('parentId', '==', uid),
          ]),
          fetchCollectionWithConstraints<LearningProgress>('learning_progress', [
            where('userId', '==', uid),
          ]),
        ]);
        setChildrenList(pChildren);
        setGrowthRecords(pGrowth);
        setMealPlans(pPlans);
        setFoodAnalyses(pAnalyses);
        setAlerts(pAlerts);
        setFollowUps(pFollowUps);
        setLearningProgress(pProgress);
      }
      setLastSyncedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data from Firestore.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, profile, isSandboxMode, loadSandboxData]);

  // Real-time Firestore onSnapshot synchronization
  useEffect(() => {
    if (isSandboxMode) {
      loadSandboxData();
      return;
    }

    if (!firebaseUser || !firebaseUser.emailVerified || !profile) {
      return;
    }

    setLoading(true);
    setError(null);
    const uid = firebaseUser.uid;
    const isBootstrappedAdmin =
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    const unsubs: Unsubscribe[] = [];
    const onSubError = (err: Error) => setError(err.message);
    const touchSync = () => {
      setLastSyncedAt(new Date());
      setLoading(false);
    };

    // Shared active catalogs
    unsubs.push(
      subscribeCollectionWithConstraints<AnganwadiCentre>(
        'centres',
        [where('isActive', '==', true)],
        (items) => {
          setCentres(items);
          touchSync();
        },
        onSubError,
      ),
    );
    unsubs.push(
      subscribeCollectionWithConstraints<FoodDatabaseItem>(
        'food_database',
        [where('isActive', '==', true)],
        (items) => {
          setFoodDatabase(items.length ? items : (KARNATAKA_FOOD_DATABASE as FoodDatabaseItem[]));
          touchSync();
        },
        onSubError,
      ),
    );
    unsubs.push(
      subscribeCollectionWithConstraints<RecipeItem>(
        'recipes',
        [where('isActive', '==', true)],
        (items) => {
          setRecipes(items.length ? items : (KARNATAKA_RECIPES as RecipeItem[]));
          touchSync();
        },
        onSubError,
      ),
    );
    unsubs.push(
      subscribeCollectionWithConstraints<LearningContentItem>(
        'learning_content',
        [where('isActive', '==', true)],
        (items) => {
          setLearningContent(
            items.length ? items : (DEFAULT_LEARNING_CONTENT as LearningContentItem[]),
          );
          touchSync();
        },
        onSubError,
      ),
    );
    unsubs.push(
      subscribeCollectionWithConstraints<AppNotification>(
        'notifications',
        [where('recipientId', '==', uid)],
        (items) => {
          setNotifications(items);
          touchSync();
        },
        onSubError,
      ),
    );

    if (profile.role === 'admin' && isBootstrappedAdmin) {
      unsubs.push(
        subscribeCollectionWithConstraints<UserProfile>('users', [], setUsers, onSubError),
        subscribeCollectionWithConstraints<ChildProfile>('children', [], setChildrenList, onSubError),
        subscribeCollectionWithConstraints<GrowthRecord>('growth_records', [], setGrowthRecords, onSubError),
        subscribeCollectionWithConstraints<MealPlan>('meal_plans', [], setMealPlans, onSubError),
        subscribeCollectionWithConstraints<FoodAnalysisRecord>('food_analyses', [], setFoodAnalyses, onSubError),
        subscribeCollectionWithConstraints<NutritionAlert>('nutrition_alerts', [], setAlerts, onSubError),
        subscribeCollectionWithConstraints<FollowUpRecord>('follow_ups', [], setFollowUps, onSubError),
        subscribeCollectionWithConstraints<LearningProgress>('learning_progress', [], setLearningProgress, onSubError),
        subscribeCollectionWithConstraints<AuditLogEntry>('audit_logs', [], setAuditLogs, onSubError),
      );
    } else if (profile.role === 'worker' || profile.role === 'admin') {
      const workerScope = [where('workerIds', 'array-contains', uid)];
      unsubs.push(
        subscribeCollectionWithConstraints<ChildProfile>('children', workerScope, setChildrenList, onSubError),
        subscribeCollectionWithConstraints<GrowthRecord>('growth_records', workerScope, setGrowthRecords, onSubError),
        subscribeCollectionWithConstraints<MealPlan>('meal_plans', workerScope, setMealPlans, onSubError),
        subscribeCollectionWithConstraints<FoodAnalysisRecord>('food_analyses', workerScope, setFoodAnalyses, onSubError),
        subscribeCollectionWithConstraints<NutritionAlert>('nutrition_alerts', workerScope, setAlerts, onSubError),
        subscribeCollectionWithConstraints<FollowUpRecord>('follow_ups', workerScope, setFollowUps, onSubError),
        subscribeCollectionWithConstraints<LearningProgress>(
          'learning_progress',
          [where('userId', '==', uid)],
          setLearningProgress,
          onSubError,
        ),
      );
    } else {
      const parentScope = [where('parentId', '==', uid)];
      unsubs.push(
        subscribeCollectionWithConstraints<ChildProfile>('children', parentScope, setChildrenList, onSubError),
        subscribeCollectionWithConstraints<GrowthRecord>('growth_records', parentScope, setGrowthRecords, onSubError),
        subscribeCollectionWithConstraints<MealPlan>('meal_plans', parentScope, setMealPlans, onSubError),
        subscribeCollectionWithConstraints<FoodAnalysisRecord>('food_analyses', parentScope, setFoodAnalyses, onSubError),
        subscribeCollectionWithConstraints<NutritionAlert>('nutrition_alerts', parentScope, setAlerts, onSubError),
        subscribeCollectionWithConstraints<FollowUpRecord>('follow_ups', parentScope, setFollowUps, onSubError),
        subscribeCollectionWithConstraints<LearningProgress>(
          'learning_progress',
          [where('userId', '==', uid)],
          setLearningProgress,
          onSubError,
        ),
      );
    }

    // Flush offline queue automatically when online
    void syncOfflineGrowthQueue(profile.role);
    const handleOnline = () => {
      void syncOfflineGrowthQueue(profile.role).then((count) => {
        if (count > 0) setLastSyncedAt(new Date());
      });
    };
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', handleOnline);
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, profile, isSandboxMode, loadSandboxData]);

  const syncNow = useCallback(async () => {
    if (isSandboxMode || !firebaseUser || !firebaseUser.emailVerified || !profile) return;
    setSyncing(true);
    setError(null);
    try {
      await syncOfflineGrowthQueue(profile.role);
      if (profile.role === 'parent' && firebaseUser.email) {
        await autoLinkParentChildrenByEmail(firebaseUser.uid, firebaseUser.email);
      }
      await refreshProfile();
      await refreshData();
      setLastSyncedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Firebase sync failed.');
    } finally {
      setSyncing(false);
    }
  }, [isSandboxMode, firebaseUser, profile, refreshProfile, refreshData]);

  const seedDemo = async () => {
    if (!firebaseUser || profile?.role !== 'admin') return;
    setLoading(true);
    setSyncing(true);
    try {
      await seedDemoDataset(firebaseUser.uid);
      await refreshData();
      setLastSyncedAt(new Date());
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  return (
    <DataContext.Provider
      value={{
        centres,
        users,
        childrenList,
        growthRecords,
        mealPlans,
        foodDatabase,
        foodAnalyses,
        alerts,
        followUps,
        recipes,
        learningContent,
        learningProgress,
        notifications,
        auditLogs,
        loading,
        syncing,
        lastSyncedAt,
        error,
        refreshData,
        syncNow,
        seedDemo,
        setLocalChildren: setChildrenList,
        setLocalGrowthRecords: setGrowthRecords,
        setLocalMealPlans: setMealPlans,
        setLocalFoodAnalyses: setFoodAnalyses,
        setLocalAlerts: setAlerts,
        setLocalFollowUps: setFollowUps,
        setLocalLearningProgress: setLearningProgress,
        setLocalFoodDatabase: setFoodDatabase,
        setLocalNotifications: setNotifications,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useData must be used inside DataProvider');
  }
  return ctx;
}
