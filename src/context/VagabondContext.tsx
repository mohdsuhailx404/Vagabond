'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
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
  FitnessPlanVersion,
  OnboardingAnswers,
  PlanAdjustmentHistoryEntry,
  UserFitnessProfile,
  UserPlanPreferences,
} from '@/engine/types';
import {
  applyGeneratedPlanToDb,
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
import {
  getSupabaseClient,
  isSupabaseConfigured,
  pullCloudSnapshot,
  pushCloudSnapshot,
  signInWithEmail,
  signInWithGoogle,
  signOutSupabase,
  signUpWithEmail,
} from '@/lib/supabase';
import {
  AccountRecord,
  EXAMPLE_ACCOUNT,
  getActiveAccountId,
  listAccounts,
  removeLocalAccount,
  saveAccountRecord,
  setActiveAccountId,
} from '@/lib/accounts';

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
  accounts: AccountRecord[];
  activeAccount: AccountRecord;
  authUser: SupabaseUser | null;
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
  onboardingAnswers: OnboardingAnswers | null;
  fitnessProfile: UserFitnessProfile | null;
  planVersions: FitnessPlanVersion[];
  activePlan: FitnessPlanVersion | null;
  planPreferences: UserPlanPreferences | null;
  planAdjustmentHistory: PlanAdjustmentHistoryEntry[];
  activeSession: WorkoutSession | null;
  restTimer: RestTimerState;
  startRestTimer: (seconds: number, exerciseName: string) => void;
  stopRestTimer: () => void;
  adjustRestTimer: (delta: number) => void;
  switchAccount: (accountId: string) => Promise<void>;
  createLocalAccount: (displayName: string) => Promise<AccountRecord>;
  deleteLocalAccountById: (accountId: string) => Promise<void>;
  loginWithGoogle: () => Promise<{ ok: boolean; message: string }>;
  loginWithEmail: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  registerWithEmail: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  logoutCloudAccount: () => Promise<void>;
  applyPersonalizedPlan: (params: {
    answers: OnboardingAnswers;
    fitnessProfile: UserFitnessProfile;
    newPlan: FitnessPlanVersion;
    adjustmentEntry?: PlanAdjustmentHistoryEntry;
  }) => Promise<void>;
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

  const [accounts, setAccounts] = useState<AccountRecord[]>([EXAMPLE_ACCOUNT]);
  const [activeAccountId, setActiveAccountState] = useState<string>(EXAMPLE_ACCOUNT.id);
  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);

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
  const [onboardingAnswers, setOnboardingAnswers] = useState<OnboardingAnswers | null>(null);
  const [fitnessProfile, setFitnessProfile] = useState<UserFitnessProfile | null>(null);
  const [planVersions, setPlanVersions] = useState<FitnessPlanVersion[]>([]);
  const [planPreferences, setPlanPreferences] = useState<UserPlanPreferences | null>(null);
  const [planAdjustmentHistory, setPlanAdjustmentHistory] = useState<PlanAdjustmentHistoryEntry[]>([]);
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
    setOnboardingAnswers(snap.onboardingAnswers);
    setFitnessProfile(snap.fitnessProfile);
    setPlanVersions(snap.planVersions);
    setPlanPreferences(snap.planPreferences);
    setPlanAdjustmentHistory(snap.planAdjustmentHistory);

    const inProgress = snap.workoutSessions.find((s) => s.status === 'in_progress');
    setActiveSessionId(inProgress ? inProgress.id : null);
  }, []);

  const loadAccountIntoState = useCallback(
    async (accountId: string, displayName?: string) => {
      setLoading(true);
      try {
        const snap = await loadFullSnapshot(accountId, displayName);
        applySnapshot(snap);
      } catch (err) {
        console.error('Failed to load account DB:', err);
      } finally {
        setLoading(false);
      }
    },
    [applySnapshot]
  );

  useEffect(() => {
    let mounted = true;
    const accs = listAccounts();
    const currentId = getActiveAccountId();
    const activeAcc = accs.find((a) => a.id === currentId) ?? accs[0];

    loadFullSnapshot(activeAcc.id, activeAcc.displayName)
      .then((snap) => {
        if (!mounted) return;
        setAccounts(accs);
        setActiveAccountState(activeAcc.id);
        setTodayISO(formatDateISO(new Date()));
        if (typeof navigator !== 'undefined') setIsOnline(navigator.onLine);
        applySnapshot(snap);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to initialize Vagabond DB:', err);
        if (mounted) setLoading(false);
      });

    // Listen for Supabase Auth (Google Sign-In / Email Sign-In)
    const client = getSupabaseClient();
    let unsubscribeAuth: (() => void) | undefined;
    if (client) {
      client.auth.getUser().then(({ data }) => {
        if (mounted && data?.user) setAuthUser(data.user);
      });
      const { data: listener } = client.auth.onAuthStateChange(async (event, session) => {
        if (!mounted) return;
        const user = session?.user ?? null;
        setAuthUser(user);
        if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && user) {
          const cloudAccountId = `cloud-${user.id}`;
          const name =
            (user.user_metadata?.full_name as string | undefined) ||
            (user.user_metadata?.name as string | undefined) ||
            user.email ||
            'Google User';
          const newRec: AccountRecord = {
            id: cloudAccountId,
            displayName: name,
            email: user.email ?? undefined,
            avatarUrl: user.user_metadata?.avatar_url as string | undefined,
            provider: user.app_metadata?.provider === 'google' ? 'google' : 'email',
            createdAt: new Date().toISOString(),
          };
          const updatedAccounts = saveAccountRecord(newRec);
          setAccounts(updatedAccounts);

          if (event === 'SIGNED_IN') {
            setActiveAccountId(cloudAccountId);
            setActiveAccountState(cloudAccountId);
            const cloud = await pullCloudSnapshot(user.id);
            if (cloud.ok && cloud.snapshot) {
              await importFullSnapshot(cloud.snapshot, cloudAccountId);
            }
            await loadAccountIntoState(cloudAccountId, name);
          }
        }
      });
      unsubscribeAuth = () => listener.subscription.unsubscribe();
    }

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
        unsubscribeAuth?.();
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        clearInterval(dayTicker);
      };
    }

    return () => {
      mounted = false;
      unsubscribeAuth?.();
    };
  }, [applySnapshot, loadAccountIntoState]);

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
            body: 'Stay consistent with your daily routine.',
            icon: '/icons/icon-192.png',
          });
          const updated = { ...r, lastTriggeredDate: iso };
          setReminders((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
          void dbPut('reminders', updated, false, activeAccountId);
        }
      });
    }, 30000);

    return () => clearInterval(timer);
  }, [profile.notificationsEnabled, reminders, activeAccountId]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) ?? accounts[0] ?? EXAMPLE_ACCOUNT,
    [accounts, activeAccountId]
  );

  const activePlan = useMemo(
    () => planVersions.find((p) => p.status === 'active') ?? planVersions[0] ?? null,
    [planVersions]
  );

  const bumpPending = useCallback(() => setPendingSyncCount((c) => c + 1), []);

  const switchAccount = useCallback(
    async (accountId: string) => {
      const target = accounts.find((a) => a.id === accountId);
      setActiveAccountId(accountId);
      setActiveAccountState(accountId);
      await loadAccountIntoState(accountId, target?.displayName);
    },
    [accounts, loadAccountIntoState]
  );

  const createLocalAccount = useCallback(
    async (displayName: string): Promise<AccountRecord> => {
      const id = `local-${Date.now()}`;
      const rec: AccountRecord = {
        id,
        displayName: displayName.trim() || 'New User',
        provider: 'local',
        createdAt: new Date().toISOString(),
      };
      const next = saveAccountRecord(rec);
      setAccounts(next);
      setActiveAccountId(id);
      setActiveAccountState(id);
      await loadAccountIntoState(id, rec.displayName);
      return rec;
    },
    [loadAccountIntoState]
  );

  const deleteLocalAccountById = useCallback(
    async (accountId: string) => {
      const next = removeLocalAccount(accountId);
      setAccounts(next);
      const nextActive = getActiveAccountId();
      setActiveAccountState(nextActive);
      const target = next.find((a) => a.id === nextActive);
      await loadAccountIntoState(nextActive, target?.displayName);
    },
    [loadAccountIntoState]
  );

  const loginWithGoogle = useCallback(async () => signInWithGoogle(), []);
  const loginWithEmail = useCallback(
    async (email: string, password: string) => signInWithEmail(email, password),
    []
  );
  const registerWithEmail = useCallback(
    async (email: string, password: string) => signUpWithEmail(email, password),
    []
  );

  const logoutCloudAccount = useCallback(async () => {
    await signOutSupabase();
    setAuthUser(null);
    await switchAccount(EXAMPLE_ACCOUNT.id);
  }, [switchAccount]);

  const applyPersonalizedPlan = useCallback(
    async (params: {
      answers: OnboardingAnswers;
      fitnessProfile: UserFitnessProfile;
      newPlan: FitnessPlanVersion;
      adjustmentEntry?: PlanAdjustmentHistoryEntry;
    }) => {
      await applyGeneratedPlanToDb({
        accountId: activeAccountId,
        answers: params.answers,
        fitnessProfile: params.fitnessProfile,
        newPlan: params.newPlan,
        existingProfile: profile,
        previousPlans: planVersions,
        adjustmentEntry: params.adjustmentEntry,
      });
      if (params.answers.displayName?.trim()) {
        const updatedAccs = saveAccountRecord({
          ...activeAccount,
          displayName: params.answers.displayName.trim(),
        });
        setAccounts(updatedAccs);
      }
      const snap = await loadFullSnapshot(activeAccountId);
      applySnapshot(snap);
      if (authUser && isOnline) {
        void pushCloudSnapshot(authUser.id, snap);
      }
    },
    [activeAccountId, activeAccount, profile, planVersions, applySnapshot, authUser, isOnline]
  );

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
      await dbPut('profile', updated, true, activeAccountId);
      bumpPending();
    },
    [profile, bumpPending, activeAccountId]
  );

  const updateWorkoutDay = useCallback(
    async (day: WorkoutDay) => {
      setWorkoutDays((prev) => prev.map((d) => (d.id === day.id ? day : d)));
      await dbPut('workoutDays', day, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const addCustomExercise = useCallback(
    async (exercise: Exercise) => {
      setExercises((prev) => [...prev, exercise]);
      await dbPut('exercises', exercise, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const recomputeAndSavePRs = useCallback(
    async (sessions: WorkoutSession[]) => {
      const prs = computePersonalRecords(sessions);
      setPersonalRecords(prs);
      for (const pr of prs) {
        await dbPut('personalRecords', pr, false, activeAccountId);
      }
    },
    [activeAccountId]
  );

  const startWorkoutSession = useCallback(
    async (workoutDay: WorkoutDay, dateISO: string = todayISO): Promise<WorkoutSession> => {
      const prog = getProgrammeProgress(profile, workoutSessions, dateISO);
      const guidance = getOnboardingGuidance(prog.onboardingWeek, profile);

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
      await dbPut('workoutSessions', session, true, activeAccountId);
      bumpPending();
      return session;
    },
    [todayISO, profile, workoutSessions, bumpPending, activeAccountId]
  );

  const resumeWorkoutSession = useCallback((sessionId: string) => {
    setActiveSessionId(sessionId);
  }, []);

  const updateActiveSession = useCallback(
    async (session: WorkoutSession) => {
      const nextSessions = workoutSessions.map((s) => (s.id === session.id ? session : s));
      setWorkoutSessions(nextSessions);
      await dbPut('workoutSessions', session, true, activeAccountId);
    },
    [workoutSessions, activeAccountId]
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
      await dbPut('workoutSessions', completed, true, activeAccountId);
      await recomputeAndSavePRs(nextSessions);
      bumpPending();
    },
    [activeSession, workoutSessions, recomputeAndSavePRs, bumpPending, activeAccountId]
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
    await dbPut('workoutSessions', saved, true, activeAccountId);
    await recomputeAndSavePRs(nextSessions);
    bumpPending();
  }, [activeSession, workoutSessions, recomputeAndSavePRs, bumpPending, activeAccountId]);

  const deleteWorkoutSession = useCallback(
    async (sessionId: string) => {
      const nextSessions = workoutSessions.filter((s) => s.id !== sessionId);
      setWorkoutSessions(nextSessions);
      if (activeSessionId === sessionId) setActiveSessionId(null);
      await dbDelete('workoutSessions', sessionId, true, activeAccountId);
      await recomputeAndSavePRs(nextSessions);
      bumpPending();
    },
    [workoutSessions, activeSessionId, recomputeAndSavePRs, bumpPending, activeAccountId]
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
      await dbPut('foodLogs', full, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const updateFoodLogEntry = useCallback(
    async (entry: FoodLogEntry) => {
      setFoodLogs((prev) => prev.map((f) => (f.id === entry.id ? entry : f)));
      await dbPut('foodLogs', entry, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const deleteFoodLogEntry = useCallback(
    async (id: string) => {
      setFoodLogs((prev) => prev.filter((f) => f.id !== id));
      await dbDelete('foodLogs', id, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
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
        await dbPut('foodLogs', entry, true, activeAccountId);
      }

      if (newEntries.length > 0) {
        setFoodLogs((prev) => [...newEntries, ...prev]);
        bumpPending();
      }
    },
    [todayISO, groceryPrices, foods, bumpPending, activeAccountId]
  );

  const addCustomFood = useCallback(
    async (food: FoodItem) => {
      setFoods((prev) => [...prev, food]);
      await dbPut('foods', food, true, activeAccountId);
      if (food.defaultUnitPriceInr !== undefined) {
        const gp: GroceryPriceEntry = {
          foodId: food.id,
          priceInr: food.defaultUnitPriceInr,
          updatedAt: new Date().toISOString(),
        };
        setGroceryPrices((prev) => [...prev.filter((p) => p.foodId !== food.id), gp]);
        await dbPut('groceryPrices', gp, true, activeAccountId);
      }
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const saveMealTemplate = useCallback(
    async (template: MealTemplate) => {
      setMealTemplates((prev) => {
        const exists = prev.some((t) => t.id === template.id);
        return exists ? prev.map((t) => (t.id === template.id ? template : t)) : [...prev, template];
      });
      await dbPut('mealTemplates', template, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const deleteMealTemplate = useCallback(
    async (id: string) => {
      setMealTemplates((prev) => prev.filter((t) => t.id !== id));
      await dbDelete('mealTemplates', id, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const updateGroceryPrice = useCallback(
    async (foodId: string, priceInr: number) => {
      const entry: GroceryPriceEntry = {
        foodId,
        priceInr,
        updatedAt: new Date().toISOString(),
      };
      setGroceryPrices((prev) => [...prev.filter((p) => p.foodId !== foodId), entry]);
      await dbPut('groceryPrices', entry, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const saveBodyMeasurement = useCallback(
    async (m: BodyMeasurement) => {
      setBodyMeasurements((prev) => {
        const next = [...prev.filter((x) => x.id !== m.id), m];
        return next.sort((a, b) => a.date.localeCompare(b.date));
      });
      await dbPut('bodyMeasurements', m, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const deleteBodyMeasurement = useCallback(
    async (id: string) => {
      setBodyMeasurements((prev) => prev.filter((m) => m.id !== id));
      await dbDelete('bodyMeasurements', id, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const saveProgressPhoto = useCallback(
    async (p: ProgressPhoto) => {
      setProgressPhotos((prev) =>
        [p, ...prev.filter((x) => x.id !== p.id)].sort((a, b) => b.date.localeCompare(a.date))
      );
      await dbPut('progressPhotos', p, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const deleteProgressPhoto = useCallback(
    async (id: string) => {
      setProgressPhotos((prev) => prev.filter((p) => p.id !== id));
      await dbDelete('progressPhotos', id, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const upsertRecoveryLog = useCallback(
    async (log: RecoveryLog) => {
      setRecoveryLogs((prev) => {
        const next = [...prev.filter((r) => r.date !== log.date && r.id !== log.id), log];
        return next.sort((a, b) => a.date.localeCompare(b.date));
      });
      await dbPut('recoveryLogs', log, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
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
      await dbPut('cardioLogs', log, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const deleteCardioLog = useCallback(
    async (id: string) => {
      setCardioLogs((prev) => prev.filter((c) => c.id !== id));
      await dbDelete('cardioLogs', id, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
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
      await dbPut('habitCompletions', nextEntry, true, activeAccountId);
      bumpPending();
    },
    [todayISO, habitCompletions, bumpPending, activeAccountId]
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
      await dbPut('dailyHabits', newHabit, true, activeAccountId);
      bumpPending();
    },
    [dailyHabits.length, bumpPending, activeAccountId]
  );

  const deleteHabit = useCallback(
    async (habitId: string) => {
      setDailyHabits((prev) => prev.filter((h) => h.id !== habitId));
      await dbDelete('dailyHabits', habitId, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const saveUserGoal = useCallback(
    async (goal: UserGoal) => {
      setUserGoals((prev) => {
        const exists = prev.some((g) => g.id === goal.id);
        return exists ? prev.map((g) => (g.id === goal.id ? goal : g)) : [...prev, goal];
      });
      await dbPut('userGoals', goal, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const deleteUserGoal = useCallback(
    async (id: string) => {
      setUserGoals((prev) => prev.filter((g) => g.id !== id));
      await dbDelete('userGoals', id, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const saveReminder = useCallback(
    async (reminder: ReminderConfig) => {
      setReminders((prev) => {
        const exists = prev.some((r) => r.id === reminder.id);
        return exists ? prev.map((r) => (r.id === reminder.id ? reminder : r)) : [...prev, reminder];
      });
      await dbPut('reminders', reminder, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      await dbDelete('reminders', id, true, activeAccountId);
      bumpPending();
    },
    [bumpPending, activeAccountId]
  );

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
      onboardingAnswers,
      fitnessProfile,
      planVersions,
      planPreferences,
      planAdjustmentHistory,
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
    onboardingAnswers,
    fitnessProfile,
    planVersions,
    planPreferences,
    planAdjustmentHistory,
  ]);

  const syncNow = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!isOnline) {
      return { ok: false, message: 'Offline — changes are safely stored locally and queued.' };
    }
    if (!isSupabaseConfigured()) {
      await clearSyncOutbox(activeAccountId);
      setPendingSyncCount(0);
      return {
        ok: true,
        message: 'Local IndexedDB storage is up to date. Configure Supabase env vars for Google Sign-In & cloud sync.',
      };
    }
    if (!authUser) {
      return {
        ok: false,
        message: 'Sign in with Google or Email in the Account switcher to sync across devices.',
      };
    }
    const snap = exportSnapshotJson();
    const res = await pushCloudSnapshot(authUser.id, snap);
    if (res.ok) {
      await clearSyncOutbox(activeAccountId);
      setPendingSyncCount(0);
    }
    return res;
  }, [isOnline, activeAccountId, authUser, exportSnapshotJson]);

  const importSnapshotJson = useCallback(
    async (data: Partial<VagabondSnapshot>) => {
      await importFullSnapshot(data, activeAccountId);
      const fresh = await loadFullSnapshot(activeAccountId);
      applySnapshot(fresh);
    },
    [applySnapshot, activeAccountId]
  );

  const resetAllData = useCallback(async () => {
    await resetAllDataToDefaults(activeAccountId);
    const fresh = await loadFullSnapshot(activeAccountId);
    applySnapshot(fresh);
    setActiveSessionId(null);
  }, [applySnapshot, activeAccountId]);

  const value: VagabondContextValue = {
    loading,
    isOnline,
    pendingSyncCount,
    supabaseConfigured: isSupabaseConfigured(),
    todayISO,
    accounts,
    activeAccount,
    authUser,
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
    onboardingAnswers,
    fitnessProfile,
    planVersions,
    activePlan,
    planPreferences,
    planAdjustmentHistory,
    activeSession,
    restTimer,
    startRestTimer,
    stopRestTimer,
    adjustRestTimer,
    switchAccount,
    createLocalAccount,
    deleteLocalAccountById,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    logoutCloudAccount,
    applyPersonalizedPlan,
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
