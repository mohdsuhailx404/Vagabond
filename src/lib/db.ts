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
}

const DB_NAME = 'vagabond-fitness-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<VagabondDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<VagabondDB>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only available in the browser.'));
  }
  if (!dbPromise) {
    dbPromise = openDB<VagabondDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profile')) db.createObjectStore('profile', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('exercises')) db.createObjectStore('exercises', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('workoutDays')) db.createObjectStore('workoutDays', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('workoutSessions')) db.createObjectStore('workoutSessions', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('personalRecords')) db.createObjectStore('personalRecords', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('foods')) db.createObjectStore('foods', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('foodLogs')) db.createObjectStore('foodLogs', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('mealTemplates')) db.createObjectStore('mealTemplates', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('bodyMeasurements')) db.createObjectStore('bodyMeasurements', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('progressPhotos')) db.createObjectStore('progressPhotos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('recoveryLogs')) db.createObjectStore('recoveryLogs', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('cardioLogs')) db.createObjectStore('cardioLogs', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('dailyHabits')) db.createObjectStore('dailyHabits', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('habitCompletions')) db.createObjectStore('habitCompletions', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('reminders')) db.createObjectStore('reminders', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('userGoals')) db.createObjectStore('userGoals', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('groceryPrices')) db.createObjectStore('groceryPrices', { keyPath: 'foodId' });
        if (!db.objectStoreNames.contains('syncOutbox')) db.createObjectStore('syncOutbox', { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
}

export async function ensureSeeded(): Promise<void> {
  const db = await getDb();
  const existingProfile = await db.get('profile', DEFAULT_USER_PROFILE.id);
  if (existingProfile) return;

  const today = getTodayISO();
  const nowIso = new Date().toISOString();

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
    ],
    'readwrite'
  );

  await tx.objectStore('profile').put({
    ...DEFAULT_USER_PROFILE,
    programmeStartDate: today,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  for (const ex of SEED_EXERCISES) await tx.objectStore('exercises').put(ex);
  for (const wd of SEED_WORKOUT_DAYS) await tx.objectStore('workoutDays').put(wd);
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
  for (const tpl of SEED_MEAL_TEMPLATES) await tx.objectStore('mealTemplates').put(tpl);
  await tx.objectStore('bodyMeasurements').put({
    ...INITIAL_BODY_MEASUREMENT,
    date: today,
    createdAt: nowIso,
  });
  for (const h of SEED_DAILY_HABITS) await tx.objectStore('dailyHabits').put(h);
  for (const r of SEED_REMINDERS) await tx.objectStore('reminders').put(r);
  for (const g of SEED_USER_GOALS) await tx.objectStore('userGoals').put(g);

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
}

export async function loadFullSnapshot(): Promise<VagabondSnapshot> {
  await ensureSeeded();
  const db = await getDb();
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
  ]);

  return {
    profile: profiles[0] ?? DEFAULT_USER_PROFILE,
    exercises,
    workoutDays: workoutDays.sort((a, b) => {
      const order = { monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 7 };
      return order[a.dayOfWeek] - order[b.dayOfWeek];
    }),
    workoutSessions: workoutSessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    personalRecords,
    foods,
    foodLogs: foodLogs.sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)),
    mealTemplates,
    bodyMeasurements: bodyMeasurements.sort((a, b) => a.date.localeCompare(b.date)),
    progressPhotos: progressPhotos.sort((a, b) => b.date.localeCompare(a.date)),
    recoveryLogs: recoveryLogs.sort((a, b) => b.date.localeCompare(a.date)),
    cardioLogs: cardioLogs.sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)),
    dailyHabits: dailyHabits.sort((a, b) => a.orderIndex - b.orderIndex),
    habitCompletions,
    reminders,
    userGoals,
    groceryPrices,
    pendingSyncCount: outbox.length,
  };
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
  | 'groceryPrices';

export async function dbPut<K extends StoreKey>(
  store: K,
  value: VagabondDB[K]['value'],
  queueSync = true
): Promise<void> {
  const db = await getDb();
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
  queueSync = true
): Promise<void> {
  const db = await getDb();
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

export async function clearSyncOutbox(): Promise<void> {
  const db = await getDb();
  await db.clear('syncOutbox');
}

export async function resetAllDataToDefaults(): Promise<void> {
  const db = await getDb();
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
  ];
  for (const s of stores) {
    await db.clear(s);
  }
  await ensureSeeded();
}

export async function importFullSnapshot(data: Partial<VagabondSnapshot>): Promise<void> {
  const db = await getDb();
  if (data.profile) await db.put('profile', data.profile);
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
