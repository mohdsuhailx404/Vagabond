import { openDB, DBSchema, IDBPDatabase, StoreNames } from 'idb';
import {
  BodyMeasurement,
  CardioLog,
  DailyHabit,
  Exercise,
  FoodItem,
  FoodLogEntry,
  GroceryPriceEntry,
  HabitCompletionMap,
  MealTemplate,
  PersonalRecord,
  ProgressPhoto,
  RecoveryLog,
  ReminderConfig,
  UserGoal,
  UserProfile,
  WorkoutDay,
  WorkoutSession,
} from '@/types/fitness';
import {
  FitnessPlanVersion,
  OnboardingAnswers,
  PlanAdjustmentHistoryEntry,
  UserFitnessProfile,
  UserPlanPreferences,
} from '@/engine/types';
import {
  EXAMPLE_ONBOARDING_ANSWERS,
  generatePersonalizedPlan,
  validateAndClassifyInputs,
} from '@/engine/personalization';
import {
  catalogToAppExercises,
  planToGoals,
  planToMealTemplates,
  planToUserProfile,
  planToWorkoutDays,
} from '@/engine/applyPlan';
import {
  DEFAULT_USER_PROFILE,
  getTodayISO,
  INITIAL_BODY_MEASUREMENT,
  SEED_DAILY_HABITS,
  SEED_EXERCISES,
  SEED_FOODS,
  SEED_MEAL_TEMPLATES,
  SEED_REMINDERS,
  SEED_USER_GOALS,
  SEED_WORKOUT_DAYS,
} from '@/data/seed';
import { EXAMPLE_ACCOUNT, getActiveAccountId } from './accounts';

export interface SyncOutboxItem {
  id: string;
  entity: string;
  action: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
}

interface VagabondDB extends DBSchema {
  profile: { key: string; value: UserProfile };
  exercises: { key: string; value: Exercise };
  workoutDays: { key: string; value: WorkoutDay };
  workoutSessions: { key: string; value: WorkoutSession };
  personalRecords: { key: string; value: PersonalRecord };
  foods: { key: string; value: FoodItem };
  foodLogs: { key: string; value: FoodLogEntry };
  mealTemplates: { key: string; value: MealTemplate };
  bodyMeasurements: { key: string; value: BodyMeasurement };
  progressPhotos: { key: string; value: ProgressPhoto };
  recoveryLogs: { key: string; value: RecoveryLog };
  cardioLogs: { key: string; value: CardioLog };
  dailyHabits: { key: string; value: DailyHabit };
  habitCompletions: { key: string; value: HabitCompletionMap };
  reminders: { key: string; value: ReminderConfig };
  userGoals: { key: string; value: UserGoal };
  groceryPrices: { key: string; value: GroceryPriceEntry };
  syncOutbox: { key: string; value: SyncOutboxItem };
  onboardingAnswers: { key: string; value: { id: string; data: OnboardingAnswers } };
  fitnessProfiles: { key: string; value: UserFitnessProfile };
  planVersions: { key: string; value: FitnessPlanVersion };
  planPreferences: { key: string; value: UserPlanPreferences };
  planAdjustmentHistory: { key: string; value: PlanAdjustmentHistoryEntry };
}

const DB_VERSION = 2;
const dbCache = new Map<string, Promise<IDBPDatabase<VagabondDB>>>();

function getDbName(accountId: string): string {
  const safeId = accountId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return safeId === EXAMPLE_ACCOUNT.id ? 'vagabond-fitness-db' : `vagabond-db-${safeId}`;
}

export function getDb(accountId: string = getActiveAccountId()): Promise<IDBPDatabase<VagabondDB>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only available in the browser.'));
  }
  const dbName = getDbName(accountId);
  let p = dbCache.get(dbName);
  if (!p) {
    p = openDB<VagabondDB>(dbName, DB_VERSION, {
      upgrade(db) {
        const stores: [StoreNames<VagabondDB>, string][] = [
          ['profile', 'id'],
          ['exercises', 'id'],
          ['workoutDays', 'id'],
          ['workoutSessions', 'id'],
          ['personalRecords', 'id'],
          ['foods', 'id'],
          ['foodLogs', 'id'],
          ['mealTemplates', 'id'],
          ['bodyMeasurements', 'id'],
          ['progressPhotos', 'id'],
          ['recoveryLogs', 'id'],
          ['cardioLogs', 'id'],
          ['dailyHabits', 'id'],
          ['habitCompletions', 'id'],
          ['reminders', 'id'],
          ['userGoals', 'id'],
          ['groceryPrices', 'foodId'],
          ['syncOutbox', 'id'],
          ['onboardingAnswers', 'id'],
          ['fitnessProfiles', 'userId'],
          ['planVersions', 'id'],
          ['planPreferences', 'userId'],
          ['planAdjustmentHistory', 'id'],
        ];
        for (const [name, keyPath] of stores) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath });
          }
        }
      },
    });
    dbCache.set(dbName, p);
  }
  return p;
}

function mergeExercises(): Exercise[] {
  const map = new Map<string, Exercise>();
  for (const ex of catalogToAppExercises()) map.set(ex.id, ex);
  for (const ex of SEED_EXERCISES) map.set(ex.id, ex);
  return Array.from(map.values());
}

export async function ensureSeeded(
  accountId: string = getActiveAccountId(),
  accountDisplayName?: string
): Promise<void> {
  const db = await getDb(accountId);
  const profiles = await db.getAll('profile');
  if (profiles.length > 0) return;

  const today = getTodayISO();
  const nowIso = new Date().toISOString();
  const isExampleFixture = accountId === EXAMPLE_ACCOUNT.id;

  const tx = db.transaction(
    [
      'profile',
      'exercises',
      'workoutDays',
      'foods',
      'mealTemplates',
      'bodyMeasurements',
      'dailyHabits',
      'reminders',
      'userGoals',
      'groceryPrices',
      'onboardingAnswers',
      'fitnessProfiles',
      'planVersions',
    ],
    'readwrite'
  );

  for (const ex of mergeExercises()) await tx.objectStore('exercises').put(ex);
  for (const food of SEED_FOODS) {
    await tx.objectStore('foods').put(food);
    if (food.defaultUnitPriceInr !== undefined) {
      await tx.objectStore('groceryPrices').put({
        foodId: food.id,
        priceInr: food.defaultUnitPriceInr,
        updatedAt: nowIso,
      });
    }
  }
  for (const h of SEED_DAILY_HABITS) await tx.objectStore('dailyHabits').put(h);
  for (const r of SEED_REMINDERS) await tx.objectStore('reminders').put(r);

  if (isExampleFixture) {
    const { profile: fitnessProfile } = validateAndClassifyInputs(EXAMPLE_ONBOARDING_ANSWERS, accountId);
    const plan = generatePersonalizedPlan(EXAMPLE_ONBOARDING_ANSWERS, {
      userId: accountId,
      versionNumber: 1,
    });
    const uiProfile = planToUserProfile(EXAMPLE_ONBOARDING_ANSWERS, plan, {
      ...DEFAULT_USER_PROFILE,
      id: accountId,
      programmeStartDate: today,
      createdAt: nowIso,
      updatedAt: nowIso,
    }, today);

    await tx.objectStore('profile').put(uiProfile);
    for (const wd of SEED_WORKOUT_DAYS) await tx.objectStore('workoutDays').put(wd);
    for (const tpl of SEED_MEAL_TEMPLATES) await tx.objectStore('mealTemplates').put(tpl);
    await tx.objectStore('bodyMeasurements').put({
      ...INITIAL_BODY_MEASUREMENT,
      date: today,
      createdAt: nowIso,
    });
    for (const g of SEED_USER_GOALS) await tx.objectStore('userGoals').put(g);
    await tx.objectStore('onboardingAnswers').put({ id: 'current', data: EXAMPLE_ONBOARDING_ANSWERS });
    await tx.objectStore('fitnessProfiles').put(fitnessProfile);
    await tx.objectStore('planVersions').put(plan);
  } else {
    // New user account: DO NOT hardcode the example user's routine, calorie targets, or diet!
    const blankProfile: UserProfile = {
      id: accountId,
      name: accountDisplayName?.trim() || 'New Athlete',
      age: 0,
      ageNote: 'Not set',
      sex: 'Other',
      heightCm: 0,
      startingWeightKg: 0,
      startingWaistIn: 0,
      experience: 'Beginner',
      primaryGoal: 'Complete onboarding to personalize',
      physiqueGoal: 'Not set yet',
      trainingLocation: 'Not set yet',
      trainingFrequencyDays: 0,
      optionalSixthDay: 'Pending onboarding',
      workoutDurationMin: 45,
      workoutDurationMax: 60,
      workoutTiming: 'Flexible',
      sleepBaselineHours: 'Not set',
      dietType: 'Not set',
      foodBudget: 'Not set',
      eggsPerDay: 'Not set',
      chickenFrequency: 'Not set',
      supplementsPreference: 'Not set',
      physiquePriorities: [],
      calorieTargetMin: 0,
      calorieTargetMax: 0,
      proteinTargetMin: 0,
      proteinTargetMax: 0,
      fatTargetMin: 0,
      fatTargetMax: 0,
      carbsTargetMin: 0,
      carbsTargetMax: 0,
      waterTargetLiters: 2.5,
      sleepTargetHours: 7.5,
      dailyWalkingTargetMin: 20,
      programmeStartDate: today,
      onboardingEnabled: false,
      onboardingWeekOverride: null,
      onboardingWeek1WeightPct: 75,
      onboardingWeek1SetReduction: 1,
      theme: 'dark',
      supabaseSyncEnabled: true,
      notificationsEnabled: false,
      onboardingCompleted: false,
      photoStorageConsent: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await tx.objectStore('profile').put(blankProfile);
  }

  await tx.done;
}

export interface VagabondSnapshot {
  profile: UserProfile;
  exercises: Exercise[];
  workoutDays: WorkoutDay[];
  workoutSessions: WorkoutSession[];
  personalRecords: PersonalRecord[];
  foods: FoodItem[];
  foodLogs: FoodLogEntry[];
  mealTemplates: MealTemplate[];
  bodyMeasurements: BodyMeasurement[];
  progressPhotos: ProgressPhoto[];
  recoveryLogs: RecoveryLog[];
  cardioLogs: CardioLog[];
  dailyHabits: DailyHabit[];
  habitCompletions: HabitCompletionMap[];
  reminders: ReminderConfig[];
  userGoals: UserGoal[];
  groceryPrices: GroceryPriceEntry[];
  pendingSyncCount: number;
  onboardingAnswers: OnboardingAnswers | null;
  fitnessProfile: UserFitnessProfile | null;
  planVersions: FitnessPlanVersion[];
  planPreferences: UserPlanPreferences | null;
  planAdjustmentHistory: PlanAdjustmentHistoryEntry[];
}

export async function loadFullSnapshot(
  accountId: string = getActiveAccountId(),
  accountDisplayName?: string
): Promise<VagabondSnapshot> {
  await ensureSeeded(accountId, accountDisplayName);
  const db = await getDb(accountId);
  const [
    profiles,
    exercises,
    workoutDays,
    workoutSessions,
    personalRecords,
    foods,
    foodLogs,
    mealTemplates,
    bodyMeasurements,
    progressPhotos,
    recoveryLogs,
    cardioLogs,
    dailyHabits,
    habitCompletions,
    reminders,
    userGoals,
    groceryPrices,
    outbox,
    onboardingRecords,
    fitnessProfiles,
    planVersions,
    planPreferences,
    planAdjustmentHistory,
  ] = await Promise.all([
    db.getAll('profile'),
    db.getAll('exercises'),
    db.getAll('workoutDays'),
    db.getAll('workoutSessions'),
    db.getAll('personalRecords'),
    db.getAll('foods'),
    db.getAll('foodLogs'),
    db.getAll('mealTemplates'),
    db.getAll('bodyMeasurements'),
    db.getAll('progressPhotos'),
    db.getAll('recoveryLogs'),
    db.getAll('cardioLogs'),
    db.getAll('dailyHabits'),
    db.getAll('habitCompletions'),
    db.getAll('reminders'),
    db.getAll('userGoals'),
    db.getAll('groceryPrices'),
    db.getAll('syncOutbox'),
    db.getAll('onboardingAnswers'),
    db.getAll('fitnessProfiles'),
    db.getAll('planVersions'),
    db.getAll('planPreferences'),
    db.getAll('planAdjustmentHistory'),
  ]);

  const order = { monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 7 };

  return {
    profile: profiles[0] ?? DEFAULT_USER_PROFILE,
    exercises,
    workoutDays: workoutDays.sort((a, b) => order[a.dayOfWeek] - order[b.dayOfWeek]),
    workoutSessions: workoutSessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    personalRecords,
    foods,
    foodLogs: foodLogs.sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)),
    mealTemplates,
    bodyMeasurements: bodyMeasurements.sort((a, b) => a.date.localeCompare(b.date)),
    progressPhotos: progressPhotos.sort((a, b) => b.date.localeCompare(a.date)),
    recoveryLogs: recoveryLogs.sort((a, b) => a.date.localeCompare(b.date)),
    cardioLogs: cardioLogs.sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)),
    dailyHabits: dailyHabits.sort((a, b) => a.orderIndex - b.orderIndex),
    habitCompletions,
    reminders,
    userGoals,
    groceryPrices,
    pendingSyncCount: outbox.length,
    onboardingAnswers: onboardingRecords[0]?.data ?? null,
    fitnessProfile: fitnessProfiles[0] ?? null,
    planVersions: planVersions.sort((a, b) => b.versionNumber - a.versionNumber),
    planPreferences: planPreferences[0] ?? null,
    planAdjustmentHistory: planAdjustmentHistory.sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
  };
}

export async function applyGeneratedPlanToDb(params: {
  accountId: string;
  answers: OnboardingAnswers;
  fitnessProfile: UserFitnessProfile;
  newPlan: FitnessPlanVersion;
  existingProfile?: UserProfile;
  previousPlans?: FitnessPlanVersion[];
  adjustmentEntry?: PlanAdjustmentHistoryEntry;
}): Promise<void> {
  const { accountId, answers, fitnessProfile, newPlan, existingProfile, previousPlans, adjustmentEntry } = params;
  const db = await getDb(accountId);
  const today = getTodayISO();

  const uiProfile = planToUserProfile(answers, newPlan, existingProfile, today);
  const workoutDays = planToWorkoutDays(newPlan);
  const mealTemplates = planToMealTemplates(newPlan);
  const goals = planToGoals(answers, newPlan);

  await db.put('profile', uiProfile);
  await db.put('onboardingAnswers', { id: 'current', data: answers });
  await db.put('fitnessProfiles', fitnessProfile);

  for (const old of previousPlans ?? []) {
    await db.put('planVersions', { ...old, status: 'archived' });
  }
  await db.put('planVersions', { ...newPlan, status: 'active' });

  if (adjustmentEntry) {
    await db.put('planAdjustmentHistory', { ...adjustmentEntry, userApproved: true });
  }

  await db.clear('workoutDays');
  for (const wd of workoutDays) {
    await db.put('workoutDays', wd);
  }

  const existingTemplates = await db.getAll('mealTemplates');
  for (const t of existingTemplates) {
    if (t.isDefault) await db.delete('mealTemplates', t.id);
  }
  for (const mt of mealTemplates) {
    await db.put('mealTemplates', mt);
  }

  const existingMeas = await db.getAll('bodyMeasurements');
  if (existingMeas.length === 0 && answers.weightKg) {
    await db.put('bodyMeasurements', {
      id: `bm-initial-${Date.now()}`,
      date: today,
      weightKg: answers.weightKg,
      waistIn: answers.waistIn ?? undefined,
      notes: 'Initial onboarding baseline.',
      createdAt: new Date().toISOString(),
    });
  }

  const existingGoals = await db.getAll('userGoals');
  if (existingGoals.length === 0) {
    for (const g of goals) await db.put('userGoals', g);
  }
}

export type StoreKey =
  | 'profile'
  | 'exercises'
  | 'workoutDays'
  | 'workoutSessions'
  | 'personalRecords'
  | 'foods'
  | 'foodLogs'
  | 'mealTemplates'
  | 'bodyMeasurements'
  | 'progressPhotos'
  | 'recoveryLogs'
  | 'cardioLogs'
  | 'dailyHabits'
  | 'habitCompletions'
  | 'reminders'
  | 'userGoals'
  | 'groceryPrices'
  | 'onboardingAnswers'
  | 'fitnessProfiles'
  | 'planVersions'
  | 'planPreferences'
  | 'planAdjustmentHistory';

export async function dbPut<K extends StoreKey>(
  store: K,
  value: VagabondDB[K]['value'],
  queueSync = true,
  accountId: string = getActiveAccountId()
): Promise<void> {
  const db = await getDb(accountId);
  await db.put(store, value);
  if (queueSync) {
    await db.put('syncOutbox', {
      id: `${store}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entity: store,
      action: 'upsert',
      payload: value,
      createdAt: new Date().toISOString(),
    });
  }
}

export async function dbDelete<K extends StoreKey>(
  store: K,
  key: string,
  queueSync = true,
  accountId: string = getActiveAccountId()
): Promise<void> {
  const db = await getDb(accountId);
  await db.delete(store, key);
  if (queueSync) {
    await db.put('syncOutbox', {
      id: `${store}-del-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entity: store,
      action: 'delete',
      payload: { id: key },
      createdAt: new Date().toISOString(),
    });
  }
}

export async function clearSyncOutbox(accountId: string = getActiveAccountId()): Promise<void> {
  const db = await getDb(accountId);
  await db.clear('syncOutbox');
}

export async function resetAllDataToDefaults(accountId: string = getActiveAccountId()): Promise<void> {
  const db = await getDb(accountId);
  const stores: StoreNames<VagabondDB>[] = [
    'profile',
    'exercises',
    'workoutDays',
    'workoutSessions',
    'personalRecords',
    'foods',
    'foodLogs',
    'mealTemplates',
    'bodyMeasurements',
    'progressPhotos',
    'recoveryLogs',
    'cardioLogs',
    'dailyHabits',
    'habitCompletions',
    'reminders',
    'userGoals',
    'groceryPrices',
    'syncOutbox',
    'onboardingAnswers',
    'fitnessProfiles',
    'planVersions',
    'planPreferences',
    'planAdjustmentHistory',
  ];
  for (const s of stores) {
    await db.clear(s);
  }
  await ensureSeeded(accountId);
}

export async function importFullSnapshot(
  data: Partial<VagabondSnapshot>,
  accountId: string = getActiveAccountId()
): Promise<void> {
  const db = await getDb(accountId);
  if (data.profile) await db.put('profile', data.profile);
  if (data.onboardingAnswers) {
    await db.put('onboardingAnswers', { id: 'current', data: data.onboardingAnswers });
  }
  if (data.fitnessProfile) await db.put('fitnessProfiles', data.fitnessProfile);
  if (data.planPreferences) await db.put('planPreferences', data.planPreferences);

  const listPairs: [StoreKey, unknown[] | undefined][] = [
    ['exercises', data.exercises],
    ['workoutDays', data.workoutDays],
    ['workoutSessions', data.workoutSessions],
    ['personalRecords', data.personalRecords],
    ['foods', data.foods],
    ['foodLogs', data.foodLogs],
    ['mealTemplates', data.mealTemplates],
    ['bodyMeasurements', data.bodyMeasurements],
    ['progressPhotos', data.progressPhotos],
    ['recoveryLogs', data.recoveryLogs],
    ['cardioLogs', data.cardioLogs],
    ['dailyHabits', data.dailyHabits],
    ['habitCompletions', data.habitCompletions],
    ['reminders', data.reminders],
    ['userGoals', data.userGoals],
    ['groceryPrices', data.groceryPrices],
    ['planVersions', data.planVersions],
    ['planAdjustmentHistory', data.planAdjustmentHistory],
  ];
  for (const [store, items] of listPairs) {
    if (Array.isArray(items)) {
      await db.clear(store);
      for (const item of items) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await db.put(store, item as any);
      }
    }
  }
}
