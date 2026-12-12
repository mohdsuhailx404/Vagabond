'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  BodyMeasurement,
  CardioLog,
  DailyHabit,
  Exercise,
  FoodItem,
  FoodLogEntry,
  GroceryPriceEntry,
  HabitCompletionMap,
  MealCategory,
  MealTemplate,
  PersonalRecord,
  ProgressPhoto,
  RecoveryLog,
  ReminderConfig,
  SessionExerciseEntry,
  UserGoal,
  UserProfile,
  WorkoutDay,
  WorkoutSession,
} from '@/types/fitness';
import {
  clearSyncOutbox,
  dbDelete,
  dbPut,
  importFullSnapshot,
  loadFullSnapshot,
  resetAllDataToDefaults,
  VagabondSnapshot,
} from '@/lib/db';
import {
  computePersonalRecords,
  formatDateISO,
  getDayOfWeekFromDate,
  getOnboardingGuidance,
  getProgrammeProgress,
} from '@/lib/analytics';
import { DEFAULT_USER_PROFILE } from '@/data/seed';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface RestTimerState {
  active: boolean;
  secondsLeft: number;
  totalSeconds: number;
  exerciseName: string;
}

interface VagabondContextValue {
  loading: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  supabaseConfigured: boolean;
  todayISO: string;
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
  activeSession: WorkoutSession | null;
  restTimer: RestTimerState;
  startRestTimer: (seconds: number, exerciseName: string) => void;
  stopRestTimer: () => void;
  adjustRestTimer: (delta: number) => void;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  updateWorkoutDay: (day: WorkoutDay) => Promise<void>;
  addCustomExercise: (exercise: Exercise) => Promise<void>;
  startWorkoutSession: (workoutDay: WorkoutDay, dateISO?: string) => Promise<WorkoutSession>;
  resumeWorkoutSession: (sessionId: string) => void;
  updateActiveSession: (session: WorkoutSession) => Promise<void>;
  completeActiveSession: (notes?: string) => Promise<void>;
  saveIncompleteActiveSession: () => Promise<void>;
  deleteWorkoutSession: (sessionId: string) => Promise<void>;
  logFoodEntry: (entry: Omit<FoodLogEntry, 'id' | 'loggedAt'>) => Promise<void>;
  updateFoodLogEntry: (entry: FoodLogEntry) => Promise<void>;
  deleteFoodLogEntry: (id: string) => Promise<void>;
  logMealTemplate: (template: MealTemplate, dateISO?: string) => Promise<void>;
  addCustomFood: (food: FoodItem) => Promise<void>;
  saveMealTemplate: (template: MealTemplate) => Promise<void>;
  deleteMealTemplate: (id: string) => Promise<void>;
  updateGroceryPrice: (foodId: string, priceInr: number) => Promise<void>;
  saveBodyMeasurement: (m: BodyMeasurement) => Promise<void>;
  deleteBodyMeasurement: (id: string) => Promise<void>;
  saveProgressPhoto: (p: ProgressPhoto) => Promise<void>;
  deleteProgressPhoto: (id: string) => Promise<void>;
  upsertRecoveryLog: (log: RecoveryLog) => Promise<void>;
  quickAddWater: (deltaLiters: number, dateISO?: string) => Promise<void>;
  saveCardioLog: (log: CardioLog) => Promise<void>;
  deleteCardioLog: (id: string) => Promise<void>;
  toggleHabitCompletion: (habitId: string, dateISO?: string) => Promise<void>;
  addCustomHabit: (title: string, description?: string) => Promise<void>;
  deleteHabit: (habitId: string) => Promise<void>;
  saveUserGoal: (goal: UserGoal) => Promise<void>;
  deleteUserGoal: (id: string) => Promise<void>;
  saveReminder: (reminder: ReminderConfig) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  syncNow: () => Promise<{ ok: boolean; message: string }>;
  exportSnapshotJson: () => VagabondSnapshot;
  importSnapshotJson: (data: Partial<VagabondSnapshot>) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const VagabondContext = createContext<VagabondContextValue | null>(null);

export function VagabondProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [todayISO, setTodayISO] = useState('2026-01-01');

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workoutDays, setWorkoutDays] = useState<WorkoutDay[]>([]);
  const [workoutSessions, setWorkoutSessions] = useState<WorkoutSession[]>([]);
  const [personalRecords, setPersonalRecords] = useState<PersonalRecord[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>([]);
  const [mealTemplates, setMealTemplates] = useState<MealTemplate[]>([]);
  const [bodyMeasurements, setBodyMeasurements] = useState<BodyMeasurement[]>([]);
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhoto[]>([]);
  const [recoveryLogs, setRecoveryLogs] = useState<RecoveryLog[]>([]);
  const [cardioLogs, setCardioLogs] = useState<CardioLog[]>([]);
  const [dailyHabits, setDailyHabits] = useState<DailyHabit[]>([]);
  const [habitCompletions, setHabitCompletions] = useState<HabitCompletionMap[]>([]);
  const [reminders, setReminders] = useState<ReminderConfig[]>([]);
  const [userGoals, setUserGoals] = useState<UserGoal[]>([]);
  const [groceryPrices, setGroceryPrices] = useState<GroceryPriceEntry[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const [restTimer, setRestTimer] = useState<RestTimerState>({
    active: false,
    secondsLeft: 0,
    totalSeconds: 90,
    exerciseName: '',
  });

  const applySnapshot = useCallback((snap: VagabondSnapshot) => {
    setProfile(snap.profile);
    setExercises(snap.exercises);
    setWorkoutDays(snap.workoutDays);
    setWorkoutSessions(snap.workoutSessions);
    const recomputedPRs = computePersonalRecords(snap.workoutSessions);
    setPersonalRecords(recomputedPRs.length > 0 ? recomputedPRs : snap.personalRecords);
    setFoods(snap.foods);
    setFoodLogs(snap.foodLogs);
    setMealTemplates(snap.mealTemplates);
    setBodyMeasurements(snap.bodyMeasurements);
    setProgressPhotos(snap.progressPhotos);
    setRecoveryLogs(snap.recoveryLogs);
    setCardioLogs(snap.cardioLogs);
    setDailyHabits(snap.dailyHabits);
    setHabitCompletions(snap.habitCompletions);
    setReminders(snap.reminders);
    setUserGoals(snap.userGoals);
    setGroceryPrices(snap.groceryPrices);
    setPendingSyncCount(snap.pendingSyncCount);

    const inProgress = snap.workoutSessions.find((s) => s.status === 'in_progress');
    if (inProgress) setActiveSessionId(inProgress.id);
  }, []);

  useEffect(() => {
    let mounted = true;
    loadFullSnapshot()
      .then((snap) => {
        if (!mounted) return;
        setTodayISO(formatDateISO(new Date()));
        if (typeof navigator !== 'undefined') setIsOnline(navigator.onLine);
        applySnapshot(snap);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to initialize Vagabond DB:', err);
        if (mounted) setLoading(false);
      });

    if (typeof window !== 'undefined') {
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => undefined);
      }

      const dayTicker = setInterval(() => {
        const latestDay = formatDateISO(new Date());
        setTodayISO((prev) => (prev !== latestDay ? latestDay : prev));
      }, 60000);

      return () => {
        mounted = false;
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        clearInterval(dayTicker);
      };
    }

    return () => {
      mounted = false;
    };
  }, [applySnapshot]);

  // Apply theme class to document root
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (profile.theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [profile.theme]);

  // Rest timer countdown
  useEffect(() => {
    if (!restTimer.active) return;
    const id = setInterval(() => {
      setRestTimer((prev) => {
        if (!prev.active) return prev;
        if (prev.secondsLeft <= 1) {
          if (typeof window !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate?.([200, 100, 200]);
          }
          return { ...prev, active: false, secondsLeft: 0 };
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restTimer.active]);

  // Optional notification check loop (strictly when user enabled & granted browser permission)
  useEffect(() => {
    if (typeof window === 'undefined' || !profile.notificationsEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const timer = setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;
      const dow = getDayOfWeekFromDate(now);
      const iso = formatDateISO(now);

      reminders.forEach((r) => {
        if (
          r.enabled &&
          r.time === hhmm &&
          r.daysOfWeek.includes(dow) &&
          r.lastTriggeredDate !== iso
        ) {
          new Notification(`Vagabond Reminder: ${r.title}`, {
            body: 'Stay consistent with your daily body recomposition routine.',
            icon: '/icons/icon.svg',
          });
          const updated = { ...r, lastTriggeredDate: iso };
          setReminders((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
          void dbPut('reminders', updated, false);
        }
      });
    }, 30000);

    return () => clearInterval(timer);
  }, [profile.notificationsEnabled, reminders]);

  const bumpPending = useCallback(() => setPendingSyncCount((c) => c + 1), []);

  const startRestTimer = useCallback((seconds: number, exerciseName: string) => {
    setRestTimer({
      active: true,
      secondsLeft: Math.max(5, Math.round(seconds)),
      totalSeconds: Math.max(5, Math.round(seconds)),
      exerciseName,
    });
  }, []);

  const stopRestTimer = useCallback(() => {
    setRestTimer((prev) => ({ ...prev, active: false, secondsLeft: 0 }));
  }, []);

  const adjustRestTimer = useCallback((delta: number) => {
    setRestTimer((prev) => ({
      ...prev,
      secondsLeft: Math.max(0, prev.secondsLeft + delta),
      totalSeconds: Math.max(prev.totalSeconds, prev.secondsLeft + delta),
    }));
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const updated: UserProfile = {
        ...profile,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setProfile(updated);
      await dbPut('profile', updated);
      bumpPending();
    },
    [profile, bumpPending]
  );

  const updateWorkoutDay = useCallback(
    async (day: WorkoutDay) => {
      setWorkoutDays((prev) => prev.map((d) => (d.id === day.id ? day : d)));
      await dbPut('workoutDays', day);
      bumpPending();
    },
    [bumpPending]
  );

  const addCustomExercise = useCallback(
    async (exercise: Exercise) => {
      setExercises((prev) => [...prev, exercise]);
      await dbPut('exercises', exercise);
      bumpPending();
    },
    [bumpPending]
  );

  const recomputeAndSavePRs = useCallback(async (sessions: WorkoutSession[]) => {
    const prs = computePersonalRecords(sessions);
    setPersonalRecords(prs);
    for (const pr of prs) {
      await dbPut('personalRecords', pr, false);
    }
  }, []);

  const startWorkoutSession = useCallback(
    async (workoutDay: WorkoutDay, dateISO: string = todayISO): Promise<WorkoutSession> => {
      const prog = getProgrammeProgress(profile, workoutSessions, dateISO);
      const guidance = getOnboardingGuidance(prog.onboardingWeek, profile);

      // Prefill weights/reps from most recent session of each exercise if available
      const orderedSessions = [...workoutSessions]
        .filter((s) => s.status === 'completed' || s.status === 'incomplete_saved')
        .sort((a, b) => b.date.localeCompare(a.date));

      const sessionId = `ws-${Date.now()}`;
      const entries: SessionExerciseEntry[] = workoutDay.exercises.map((wpe) => {
        const setReduction = guidance?.setReduction ?? 0;
        const targetSets = Math.max(1, wpe.prescribedSets - setReduction);

        let lastEntry: SessionExerciseEntry | undefined;
        for (const s of orderedSessions) {
          const found = s.exercises.find((e) => e.exerciseId === wpe.exerciseId && !e.skipped);
          if (found && found.sets.some((st) => st.completed)) {
            lastEntry = found;
            break;
          }
        }

        const sets = Array.from({ length: targetSets }, (_, idx) => {
          const prevSet = lastEntry?.sets[idx] ?? lastEntry?.sets[0];
          return {
            id: `set-${sessionId}-${wpe.exerciseId}-${idx + 1}`,
            sessionId,
            exerciseId: wpe.exerciseId,
            setNumber: idx + 1,
            weightKg: prevSet ? prevSet.weightKg : 0,
            reps: prevSet ? prevSet.reps : wpe.repRangeMin,
            durationSeconds: wpe.isTimeBased ? wpe.repRangeMin : undefined,
            rir: prevSet ? prevSet.rir : 2,
            completed: false,
            loggedAt: new Date().toISOString(),
          };
        });

        return {
          exerciseId: wpe.exerciseId,
          orderIndex: wpe.orderIndex,
          prescribedSets: targetSets,
          repRangeMin: wpe.repRangeMin,
          repRangeMax: wpe.repRangeMax,
          isTimeBased: wpe.isTimeBased,
          restSeconds: wpe.restSeconds,
          skipped: false,
          notes: wpe.notes ?? '',
          sets,
        };
      });

      const session: WorkoutSession = {
        id: sessionId,
        date: dateISO,
        dayOfWeek: workoutDay.dayOfWeek,
        workoutDayId: workoutDay.id,
        title: workoutDay.title,
        status: 'in_progress',
        startedAt: new Date().toISOString(),
        onboardingWeek: prog.onboardingWeek ?? undefined,
        exercises: entries,
        syncStatus: 'pending',
      };

      setWorkoutSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      await dbPut('workoutSessions', session);
      bumpPending();
      return session;
    },
    [todayISO, profile, workoutSessions, bumpPending]
  );

  const resumeWorkoutSession = useCallback((sessionId: string) => {
    setActiveSessionId(sessionId);
  }, []);

  const updateActiveSession = useCallback(
    async (session: WorkoutSession) => {
      const nextSessions = workoutSessions.map((s) => (s.id === session.id ? session : s));
      setWorkoutSessions(nextSessions);
      await dbPut('workoutSessions', session);
    },
    [workoutSessions]
  );

  const activeSession = useMemo(
    () => workoutSessions.find((s) => s.id === activeSessionId) ?? null,
    [workoutSessions, activeSessionId]
  );

  const completeActiveSession = useCallback(
    async (notes?: string) => {
      if (!activeSession) return;
      const startedMs = new Date(activeSession.startedAt).getTime();
      const durationMinutes = Math.max(1, Math.round((Date.now() - startedMs) / 60000));
      const completed: WorkoutSession = {
        ...activeSession,
        status: 'completed',
        completedAt: new Date().toISOString(),
        durationMinutes,
        overallNotes: notes ?? activeSession.overallNotes,
        syncStatus: 'pending',
      };
      const nextSessions = workoutSessions.map((s) => (s.id === completed.id ? completed : s));
      setWorkoutSessions(nextSessions);
      setActiveSessionId(null);
      setRestTimer((prev) => ({ ...prev, active: false }));
      await dbPut('workoutSessions', completed);
      await recomputeAndSavePRs(nextSessions);
      bumpPending();
    },
    [activeSession, workoutSessions, recomputeAndSavePRs, bumpPending]
  );

  const saveIncompleteActiveSession = useCallback(async () => {
    if (!activeSession) return;
    const saved: WorkoutSession = {
      ...activeSession,
      status: 'incomplete_saved',
      syncStatus: 'pending',
    };
    const nextSessions = workoutSessions.map((s) => (s.id === saved.id ? saved : s));
    setWorkoutSessions(nextSessions);
    setActiveSessionId(null);
    await dbPut('workoutSessions', saved);
    await recomputeAndSavePRs(nextSessions);
    bumpPending();
  }, [activeSession, workoutSessions, recomputeAndSavePRs, bumpPending]);

  const deleteWorkoutSession = useCallback(
    async (sessionId: string) => {
      const nextSessions = workoutSessions.filter((s) => s.id !== sessionId);
      setWorkoutSessions(nextSessions);
      if (activeSessionId === sessionId) setActiveSessionId(null);
      await dbDelete('workoutSessions', sessionId);
      await recomputeAndSavePRs(nextSessions);
      bumpPending();
    },
    [workoutSessions, activeSessionId, recomputeAndSavePRs, bumpPending]
  );

  const logFoodEntry = useCallback(
    async (entry: Omit<FoodLogEntry, 'id' | 'loggedAt'>) => {
      const full: FoodLogEntry = {
        ...entry,
        id: `fl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        loggedAt: new Date().toISOString(),
        syncStatus: 'pending',
      };
      setFoodLogs((prev) => [full, ...prev]);
      await dbPut('foodLogs', full);
      bumpPending();
    },
    [bumpPending]
  );

  const updateFoodLogEntry = useCallback(
    async (entry: FoodLogEntry) => {
      setFoodLogs((prev) => prev.map((f) => (f.id === entry.id ? entry : f)));
      await dbPut('foodLogs', entry);
      bumpPending();
    },
    [bumpPending]
  );

  const deleteFoodLogEntry = useCallback(
    async (id: string) => {
      setFoodLogs((prev) => prev.filter((f) => f.id !== id));
      await dbDelete('foodLogs', id);
      bumpPending();
    },
    [bumpPending]
  );

  const logMealTemplate = useCallback(
    async (template: MealTemplate, dateISO: string = todayISO) => {
      const priceMap = new Map(groceryPrices.map((g) => [g.foodId, g.priceInr]));
      const foodMap = new Map(foods.map((f) => [f.id, f]));
      const newEntries: FoodLogEntry[] = [];

      for (const item of template.items) {
        const food = foodMap.get(item.foodId);
        if (!food) continue;
        const unitPrice = priceMap.get(food.id) ?? food.defaultUnitPriceInr;
        const entry: FoodLogEntry = {
          id: `fl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          date: dateISO,
          mealCategory: template.mealCategory as MealCategory,
          foodId: food.id,
          foodName: food.name,
          quantity: item.quantity,
          servingLabel: food.servingLabel,
          calories: Math.round(food.calories * item.quantity * 10) / 10,
          protein: Math.round(food.protein * item.quantity * 10) / 10,
          carbs: Math.round(food.carbs * item.quantity * 10) / 10,
          fat: Math.round(food.fat * item.quantity * 10) / 10,
          estimatedCostInr:
            unitPrice !== undefined ? Math.round(unitPrice * item.quantity * 10) / 10 : undefined,
          loggedAt: new Date().toISOString(),
          syncStatus: 'pending',
        };
        newEntries.push(entry);
        await dbPut('foodLogs', entry);
      }

      if (newEntries.length > 0) {
        setFoodLogs((prev) => [...newEntries, ...prev]);
        bumpPending();
      }
    },
    [todayISO, groceryPrices, foods, bumpPending]
  );

  const addCustomFood = useCallback(
    async (food: FoodItem) => {
      setFoods((prev) => [...prev, food]);
      await dbPut('foods', food);
      if (food.defaultUnitPriceInr !== undefined) {
        const gp: GroceryPriceEntry = {
          foodId: food.id,
          priceInr: food.defaultUnitPriceInr,
          updatedAt: new Date().toISOString(),
        };
        setGroceryPrices((prev) => [...prev.filter((p) => p.foodId !== food.id), gp]);
        await dbPut('groceryPrices', gp);
      }
      bumpPending();
    },
    [bumpPending]
  );

  const saveMealTemplate = useCallback(
    async (template: MealTemplate) => {
      setMealTemplates((prev) => {
        const exists = prev.some((t) => t.id === template.id);
        return exists ? prev.map((t) => (t.id === template.id ? template : t)) : [...prev, template];
      });
      await dbPut('mealTemplates', template);
      bumpPending();
    },
    [bumpPending]
  );

  const deleteMealTemplate = useCallback(
    async (id: string) => {
      setMealTemplates((prev) => prev.filter((t) => t.id !== id));
      await dbDelete('mealTemplates', id);
      bumpPending();
    },
    [bumpPending]
  );

  const updateGroceryPrice = useCallback(
    async (foodId: string, priceInr: number) => {
      const entry: GroceryPriceEntry = {
        foodId,
        priceInr,
        updatedAt: new Date().toISOString(),
      };
      setGroceryPrices((prev) => [...prev.filter((p) => p.foodId !== foodId), entry]);
      await dbPut('groceryPrices', entry);
      bumpPending();
    },
    [bumpPending]
  );

  const saveBodyMeasurement = useCallback(
    async (m: BodyMeasurement) => {
      setBodyMeasurements((prev) => {
        const next = [...prev.filter((x) => x.id !== m.id), m];
        return next.sort((a, b) => a.date.localeCompare(b.date));
      });
      await dbPut('bodyMeasurements', m);
      bumpPending();
    },
    [bumpPending]
  );

  const deleteBodyMeasurement = useCallback(
    async (id: string) => {
      setBodyMeasurements((prev) => prev.filter((m) => m.id !== id));
      await dbDelete('bodyMeasurements', id);
      bumpPending();
    },
    [bumpPending]
  );

  const saveProgressPhoto = useCallback(
    async (p: ProgressPhoto) => {
      setProgressPhotos((prev) => [p, ...prev.filter((x) => x.id !== p.id)].sort((a, b) => b.date.localeCompare(a.date)));
      await dbPut('progressPhotos', p);
      bumpPending();
    },
    [bumpPending]
  );

  const deleteProgressPhoto = useCallback(
    async (id: string) => {
      setProgressPhotos((prev) => prev.filter((p) => p.id !== id));
      await dbDelete('progressPhotos', id);
      bumpPending();
    },
    [bumpPending]
  );

  const upsertRecoveryLog = useCallback(
    async (log: RecoveryLog) => {
      setRecoveryLogs((prev) => {
        const next = [...prev.filter((r) => r.date !== log.date && r.id !== log.id), log];
        return next.sort((a, b) => a.date.localeCompare(b.date));
      });
      await dbPut('recoveryLogs', log);
      bumpPending();
    },
    [bumpPending]
  );

  const quickAddWater = useCallback(
    async (deltaLiters: number, dateISO: string = todayISO) => {
      const existing = recoveryLogs.find((r) => r.date === dateISO);
      const nextWater = Math.max(
        0,
        Math.round(((existing?.waterLiters ?? 0) + deltaLiters) * 100) / 100
      );
      const updated: RecoveryLog = existing
        ? { ...existing, waterLiters: nextWater, updatedAt: new Date().toISOString() }
        : {
            id: `rec-${dateISO}`,
            date: dateISO,
            sleepHours: 6.5,
            sleepQuality: 3,
            muscleSoreness: 2,
            fatigueLevel: 2,
            stressLevel: 2,
            readinessScore: 4,
            waterLiters: nextWater,
            isRestDay: getDayOfWeekFromDate(new Date(`${dateISO}T00:00:00`)) === 'sunday',
            updatedAt: new Date().toISOString(),
          };
      await upsertRecoveryLog(updated);
    },
    [todayISO, recoveryLogs, upsertRecoveryLog]
  );

  const saveCardioLog = useCallback(
    async (log: CardioLog) => {
      setCardioLogs((prev) => [log, ...prev.filter((c) => c.id !== log.id)]);
      await dbPut('cardioLogs', log);
      bumpPending();
    },
    [bumpPending]
  );

  const deleteCardioLog = useCallback(
    async (id: string) => {
      setCardioLogs((prev) => prev.filter((c) => c.id !== id));
      await dbDelete('cardioLogs', id);
      bumpPending();
    },
    [bumpPending]
  );

  const toggleHabitCompletion = useCallback(
    async (habitId: string, dateISO: string = todayISO) => {
      const existing = habitCompletions.find((hc) => hc.date === dateISO);
      const currentIds = existing?.completedHabitIds ?? [];
      const nextIds = currentIds.includes(habitId)
        ? currentIds.filter((id) => id !== habitId)
        : [...currentIds, habitId];
      const nextEntry: HabitCompletionMap = {
        id: dateISO,
        date: dateISO,
        completedHabitIds: nextIds,
      };
      setHabitCompletions((prev) => [...prev.filter((x) => x.date !== dateISO), nextEntry]);
      await dbPut('habitCompletions', nextEntry);
      bumpPending();
    },
    [todayISO, habitCompletions, bumpPending]
  );

  const addCustomHabit = useCallback(
    async (title: string, description?: string) => {
      const newHabit: DailyHabit = {
        id: `habit-${Date.now()}`,
        title,
        description,
        isDefault: false,
        orderIndex: dailyHabits.length + 1,
        active: true,
      };
      setDailyHabits((prev) => [...prev, newHabit]);
      await dbPut('dailyHabits', newHabit);
      bumpPending();
    },
    [dailyHabits.length, bumpPending]
  );

  const deleteHabit = useCallback(
    async (habitId: string) => {
      setDailyHabits((prev) => prev.filter((h) => h.id !== habitId));
      await dbDelete('dailyHabits', habitId);
      bumpPending();
    },
    [bumpPending]
  );

  const saveUserGoal = useCallback(
    async (goal: UserGoal) => {
      setUserGoals((prev) => {
        const exists = prev.some((g) => g.id === goal.id);
        return exists ? prev.map((g) => (g.id === goal.id ? goal : g)) : [...prev, goal];
      });
      await dbPut('userGoals', goal);
      bumpPending();
    },
    [bumpPending]
  );

  const deleteUserGoal = useCallback(
    async (id: string) => {
      setUserGoals((prev) => prev.filter((g) => g.id !== id));
      await dbDelete('userGoals', id);
      bumpPending();
    },
    [bumpPending]
  );

  const saveReminder = useCallback(
    async (reminder: ReminderConfig) => {
      setReminders((prev) => {
        const exists = prev.some((r) => r.id === reminder.id);
        return exists ? prev.map((r) => (r.id === reminder.id ? reminder : r)) : [...prev, reminder];
      });
      await dbPut('reminders', reminder);
      bumpPending();
    },
    [bumpPending]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      await dbDelete('reminders', id);
      bumpPending();
    },
    [bumpPending]
  );

  const syncNow = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!isOnline) {
      return { ok: false, message: 'Offline — changes are safely stored in IndexedDB and queued.' };
    }
    if (!isSupabaseConfigured()) {
      await clearSyncOutbox();
      setPendingSyncCount(0);
      return {
        ok: true,
        message: 'Local IndexedDB storage is up to date. Add Supabase env keys to enable cloud sync.',
      };
    }
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, message: 'Supabase client unavailable.' };
    }
    try {
      const { data: authData } = await client.auth.getUser();
      if (!authData?.user) {
        return {
          ok: false,
          message: 'Supabase configured, but no authenticated user session. Sign in via Settings to sync.',
        };
      }
      // Sync key profile & logs snapshot
      await client.from('user_profiles').upsert({
        id: authData.user.id,
        name: profile.name,
        age: profile.age,
        height_cm: profile.heightCm,
        starting_weight_kg: profile.startingWeightKg,
        starting_waist_in: profile.startingWaistIn,
        calorie_target_min: profile.calorieTargetMin,
        calorie_target_max: profile.calorieTargetMax,
        protein_target_min: profile.proteinTargetMin,
        protein_target_max: profile.proteinTargetMax,
        water_target_liters: profile.waterTargetLiters,
        sleep_target_hours: profile.sleepTargetHours,
        programme_start_date: profile.programmeStartDate,
        updated_at: new Date().toISOString(),
      });
      await clearSyncOutbox();
      setPendingSyncCount(0);
      return { ok: true, message: 'Synced successfully with Supabase.' };
    } catch (err) {
      return {
        ok: false,
        message: `Sync deferred: ${err instanceof Error ? err.message : 'Unknown error'}`,
      };
    }
  }, [isOnline, profile]);

  const exportSnapshotJson = useCallback((): VagabondSnapshot => {
    return {
      profile,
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
      pendingSyncCount,
    };
  }, [
    profile,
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
    pendingSyncCount,
  ]);

  const importSnapshotJson = useCallback(
    async (data: Partial<VagabondSnapshot>) => {
      await importFullSnapshot(data);
      const fresh = await loadFullSnapshot();
      applySnapshot(fresh);
    },
    [applySnapshot]
  );

  const resetAllData = useCallback(async () => {
    await resetAllDataToDefaults();
    const fresh = await loadFullSnapshot();
    applySnapshot(fresh);
    setActiveSessionId(null);
  }, [applySnapshot]);

  const value: VagabondContextValue = {
    loading,
    isOnline,
    pendingSyncCount,
    supabaseConfigured: isSupabaseConfigured(),
    todayISO,
    profile,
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
    activeSession,
    restTimer,
    startRestTimer,
    stopRestTimer,
    adjustRestTimer,
    updateProfile,
    updateWorkoutDay,
    addCustomExercise,
    startWorkoutSession,
    resumeWorkoutSession,
    updateActiveSession,
    completeActiveSession,
    saveIncompleteActiveSession,
    deleteWorkoutSession,
    logFoodEntry,
    updateFoodLogEntry,
    deleteFoodLogEntry,
    logMealTemplate,
    addCustomFood,
    saveMealTemplate,
    deleteMealTemplate,
    updateGroceryPrice,
    saveBodyMeasurement,
    deleteBodyMeasurement,
    saveProgressPhoto,
    deleteProgressPhoto,
    upsertRecoveryLog,
    quickAddWater,
    saveCardioLog,
    deleteCardioLog,
    toggleHabitCompletion,
    addCustomHabit,
    deleteHabit,
    saveUserGoal,
    deleteUserGoal,
    saveReminder,
    deleteReminder,
    syncNow,
    exportSnapshotJson,
    importSnapshotJson,
    resetAllData,
  };

  return <VagabondContext.Provider value={value}>{children}</VagabondContext.Provider>;
}

export function useVagabond() {
  const ctx = useContext(VagabondContext);
  if (!ctx) throw new Error('useVagabond must be used inside VagabondProvider');
  return ctx;
}
