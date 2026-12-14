'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Circle,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Moon,
  Play,
  Plus,
  Ruler,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Utensils,
  FileBarChart2,
  Camera,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import {
  generateSmartAssistantInsights,
  getDayOfWeekFromDate,
  getLastNDaysISOs,
  getOnboardingGuidance,
  getProgrammeProgress,
  getWeekStartISO,
} from '@/lib/analytics';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Modal,
  ProgressBar,
  Select,
} from '@/components/ui/primitives';
import { MealCategory } from '@/types/fitness';

export default function DashboardPage() {
  const router = useRouter();
  const {
    todayISO,
    profile,
    exercises,
    workoutDays,
    workoutSessions,
    foodLogs,
    foods,
    bodyMeasurements,
    progressPhotos,
    recoveryLogs,
    cardioLogs,
    dailyHabits,
    habitCompletions,
    activeSession,
    startWorkoutSession,
    saveBodyMeasurement,
    upsertRecoveryLog,
    quickAddWater,
    logFoodEntry,
    toggleHabitCompletion,
    groceryPrices,
  } = useVagabond();

  // Quick Action Modals
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [waistModalOpen, setWaistModalOpen] = useState(false);
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [weeklyReportOpen, setWeeklyReportOpen] = useState(false);

  // Modal form states
  const latestMeasurement = bodyMeasurements[bodyMeasurements.length - 1];
  const [weightInput, setWeightInput] = useState(String(latestMeasurement?.weightKg ?? profile.startingWeightKg));
  const [waistInput, setWaistInput] = useState(String(latestMeasurement?.waistIn ?? profile.startingWaistIn));
  const todayRecovery = recoveryLogs.find((r) => r.date === todayISO);
  const [sleepHoursInput, setSleepHoursInput] = useState(String(todayRecovery?.sleepHours ?? 7));
  const [sleepQualityInput, setSleepQualityInput] = useState(String(todayRecovery?.sleepQuality ?? 3));
  const [quickFoodId, setQuickFoodId] = useState(foods[0]?.id ?? '');
  const [quickFoodQty, setQuickFoodQty] = useState('1');
  const [quickMealCat, setQuickMealCat] = useState<MealCategory>('Breakfast');
  const [formError, setFormError] = useState('');

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const todayDow = useMemo(() => getDayOfWeekFromDate(new Date(`${todayISO}T00:00:00`)), [todayISO]);
  const todayWorkoutDay = useMemo(
    () => workoutDays.find((d) => d.dayOfWeek === todayDow) ?? workoutDays[0],
    [workoutDays, todayDow]
  );

  const prog = useMemo(
    () => getProgrammeProgress(profile, workoutSessions, todayISO),
    [profile, workoutSessions, todayISO]
  );
  const onboarding = useMemo(
    () => getOnboardingGuidance(prog.onboardingWeek, profile),
    [prog.onboardingWeek, profile]
  );

  const todaySession = useMemo(
    () => workoutSessions.find((s) => s.date === todayISO),
    [workoutSessions, todayISO]
  );

  const todayPrescribedSets = useMemo(() => {
    if (!todayWorkoutDay) return 0;
    const red = onboarding?.setReduction ?? 0;
    return todayWorkoutDay.exercises.reduce((sum, ex) => sum + Math.max(1, ex.prescribedSets - red), 0);
  }, [todayWorkoutDay, onboarding]);

  // Daily Nutrition
  const todayNutrition = useMemo(() => {
    const logs = foodLogs.filter((f) => f.date === todayISO);
    return logs.reduce(
      (acc, l) => ({
        calories: acc.calories + l.calories,
        protein: acc.protein + l.protein,
        carbs: acc.carbs + l.carbs,
        fat: acc.fat + l.fat,
        count: acc.count + 1,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 }
    );
  }, [foodLogs, todayISO]);

  const waterToday = todayRecovery?.waterLiters ?? 0;
  const remainingCalories = Math.max(0, profile.calorieTargetMax - Math.round(todayNutrition.calories));

  // Body Composition trends
  const currentWeight = latestMeasurement?.weightKg ?? profile.startingWeightKg;
  const weightDelta = Math.round((currentWeight - profile.startingWeightKg) * 10) / 10;

  const waistMeasurements = useMemo(
    () => bodyMeasurements.filter((m) => typeof m.waistIn === 'number' && m.waistIn > 0),
    [bodyMeasurements]
  );
  const currentWaist =
    waistMeasurements[waistMeasurements.length - 1]?.waistIn ?? profile.startingWaistIn;
  const waistDelta = Math.round((currentWaist - profile.startingWaistIn) * 10) / 10;
  const latestPhoto = progressPhotos[0] ?? null;

  // Weekly overview
  const weekStats = useMemo(() => {
    const weekStart = getWeekStartISO(new Date(`${todayISO}T00:00:00`));
    const last7 = getLastNDaysISOs(7, new Date(`${todayISO}T00:00:00`));
    const compulsoryDows = new Set(workoutDays.filter((d) => d.isCompulsory).map((d) => d.dayOfWeek));

    const thisWeekCompleted = workoutSessions.filter(
      (s) => s.date >= weekStart && s.date <= todayISO && s.status === 'completed' && compulsoryDows.has(s.dayOfWeek)
    );
    const uniqueCompletedDays = new Set(thisWeekCompleted.map((s) => s.date)).size;
    const compulsoryCount = Math.max(1, compulsoryDows.size || profile.trainingFrequencyDays || 5);
    const remainingSessions = Math.max(0, compulsoryCount - uniqueCompletedDays);
    const adherencePct = Math.min(100, Math.round((uniqueCompletedDays / compulsoryCount) * 100));

    // Average protein over logged days in last 7 days
    const proteinByDay = new Map<string, number>();
    for (const f of foodLogs) {
      if (last7.includes(f.date)) {
        proteinByDay.set(f.date, (proteinByDay.get(f.date) ?? 0) + f.protein);
      }
    }
    const avgProtein =
      proteinByDay.size > 0
        ? Math.round(Array.from(proteinByDay.values()).reduce((a, b) => a + b, 0) / proteinByDay.size)
        : 0;

    // Average sleep over last 7 days
    const weekSleep = recoveryLogs.filter((r) => last7.includes(r.date) && r.sleepHours > 0);
    const avgSleep =
      weekSleep.length > 0
        ? Math.round((weekSleep.reduce((s, r) => s + r.sleepHours, 0) / weekSleep.length) * 10) / 10
        : null;

    // Weekly weight change
    const weekWeights = bodyMeasurements.filter((m) => last7.includes(m.date));
    const weeklyWeightTrend =
      weekWeights.length >= 2
        ? Math.round((weekWeights[weekWeights.length - 1].weightKg - weekWeights[0].weightKg) * 10) / 10
        : null;

    return {
      completedGymSessions: uniqueCompletedDays,
      compulsoryCount,
      remainingSessions,
      adherencePct,
      avgProtein,
      avgSleep,
      weeklyWeightTrend,
    };
  }, [todayISO, workoutDays, workoutSessions, foodLogs, recoveryLogs, bodyMeasurements, profile.trainingFrequencyDays]);

  // Daily Habit Status (combines auto-computed status + manual check-offs)
  const manualCompletedIds = useMemo(
    () => new Set(habitCompletions.find((h) => h.date === todayISO)?.completedHabitIds ?? []),
    [habitCompletions, todayISO]
  );

  const todayCardioMinutes = useMemo(
    () => cardioLogs.filter((c) => c.date === todayISO).reduce((s, c) => s + c.durationMinutes, 0),
    [cardioLogs, todayISO]
  );

  const isHabitDone = (key?: string, id?: string) => {
    if (id && manualCompletedIds.has(id)) return true;
    switch (key) {
      case 'workout':
        return todaySession?.status === 'completed';
      case 'protein':
        return todayNutrition.protein >= profile.proteinTargetMin;
      case 'calories':
        return (
          todayNutrition.calories >= profile.calorieTargetMin - 150 &&
          todayNutrition.calories <= profile.calorieTargetMax + 100
        );
      case 'water':
        return waterToday >= profile.waterTargetLiters;
      case 'cardio':
        return todayCardioMinutes >= profile.dailyWalkingTargetMin;
      case 'sleep':
        return (todayRecovery?.sleepHours ?? 0) >= profile.sleepTargetHours - 0.5;
      case 'workout_log':
        return Boolean(todaySession && todaySession.exercises.some((e) => e.sets.some((st) => st.completed)));
      case 'meal_log':
        return todayNutrition.count > 0;
      default:
        return false;
    }
  };

  const smartInsights = useMemo(
    () =>
      generateSmartAssistantInsights({
        profile,
        exercises,
        workoutSessions,
        foodLogs,
        bodyMeasurements,
        recoveryLogs,
        todayISO,
      }),
    [profile, exercises, workoutSessions, foodLogs, bodyMeasurements, recoveryLogs, todayISO]
  );

  const handleStartTodayWorkout = async () => {
    if (activeSession) {
      router.push('/workout');
      return;
    }
    if (todayWorkoutDay && !todayWorkoutDay.isRestDay && !todayWorkoutDay.isActiveRecovery) {
      await startWorkoutSession(todayWorkoutDay, todayISO);
      router.push('/workout');
    } else {
      router.push('/workout');
    }
  };

  const handleSaveWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightInput);
    if (isNaN(w) || w < 30 || w > 250) {
      setFormError('Enter a valid weight between 30 and 250 kg.');
      return;
    }
    setFormError('');
    await saveBodyMeasurement({
      id: `bm-${todayISO}-${Date.now()}`,
      date: todayISO,
      weightKg: Math.round(w * 100) / 100,
      waistIn: latestMeasurement?.date === todayISO ? latestMeasurement.waistIn : undefined,
      createdAt: new Date().toISOString(),
    });
    setWeightModalOpen(false);
  };

  const handleSaveWaist = async (e: React.FormEvent) => {
    e.preventDefault();
    const waist = parseFloat(waistInput);
    if (isNaN(waist) || waist < 20 || waist > 65) {
      setFormError('Enter a valid waist measurement in inches (20–65).');
      return;
    }
    setFormError('');
    await saveBodyMeasurement({
      id: `bm-${todayISO}-${Date.now()}`,
      date: todayISO,
      weightKg: currentWeight,
      waistIn: Math.round(waist * 10) / 10,
      createdAt: new Date().toISOString(),
    });
    setWaistModalOpen(false);
  };

  const handleSaveSleep = async (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = parseFloat(sleepHoursInput);
    const qual = parseInt(sleepQualityInput, 10);
    if (isNaN(hrs) || hrs < 0 || hrs > 20) {
      setFormError('Enter valid sleep hours (0–20).');
      return;
    }
    setFormError('');
    await upsertRecoveryLog({
      id: todayRecovery?.id ?? `rec-${todayISO}`,
      date: todayISO,
      sleepHours: Math.round(hrs * 10) / 10,
      sleepQuality: qual,
      muscleSoreness: todayRecovery?.muscleSoreness ?? 2,
      fatigueLevel: todayRecovery?.fatigueLevel ?? 2,
      stressLevel: todayRecovery?.stressLevel ?? 2,
      readinessScore: Math.max(1, Math.min(5, Math.round((qual + (hrs >= 7 ? 5 : 3)) / 2))),
      waterLiters: todayRecovery?.waterLiters ?? 0,
      isRestDay: todayWorkoutDay?.isRestDay ?? false,
      updatedAt: new Date().toISOString(),
    });
    setSleepModalOpen(false);
  };

  const handleQuickLogMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const food = foods.find((f) => f.id === quickFoodId);
    const qty = parseFloat(quickFoodQty);
    if (!food || isNaN(qty) || qty <= 0) {
      setFormError('Select a food and enter a positive quantity.');
      return;
    }
    setFormError('');
    const unitPrice = groceryPrices.find((g) => g.foodId === food.id)?.priceInr ?? food.defaultUnitPriceInr;
    await logFoodEntry({
      date: todayISO,
      mealCategory: quickMealCat,
      foodId: food.id,
      foodName: food.name,
      quantity: qty,
      servingLabel: food.servingLabel,
      calories: Math.round(food.calories * qty * 10) / 10,
      protein: Math.round(food.protein * qty * 10) / 10,
      carbs: Math.round(food.carbs * qty * 10) / 10,
      fat: Math.round(food.fat * qty * 10) / 10,
      estimatedCostInr: unitPrice !== undefined ? Math.round(unitPrice * qty * 10) / 10 : undefined,
    });
    setMealModalOpen(false);
  };

  const dashboardHabits = dailyHabits.filter((h) => h.active).slice(0, 6);

  return (
    <div className="dashboard-scene space-y-6">
      {/* Header Greeting */}
      <div className="dashboard-intro flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Command Centre</h1>
            <Badge variant="accent">Week {prog.currentWeek} of 12</Badge>
          </div>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {new Date(`${todayISO}T00:00:00`).toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}{' '}
            · Gym window {profile.workoutTiming}
          </p>
        </div>
        {onboarding && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300 max-w-md">
            <span className="font-semibold">{onboarding.title}:</span> {onboarding.detail}
          </div>
        )}
      </div>

      {/* F. Quick Actions Bar */}
      <Card className="dashboard-actions">
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleStartTodayWorkout}>
              <Play className="h-3.5 w-3.5" />
              {activeSession ? 'Resume Workout' : 'Start Workout'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setFormError('');
                setMealModalOpen(true);
              }}
            >
              <Utensils className="h-3.5 w-3.5" />
              Log a Meal
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setFormError('');
                setWeightInput(String(currentWeight));
                setWeightModalOpen(true);
              }}
            >
              <Scale className="h-3.5 w-3.5" />
              Record Weight
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setFormError('');
                setWaistInput(String(currentWaist));
                setWaistModalOpen(true);
              }}
            >
              <Ruler className="h-3.5 w-3.5" />
              Record Waist
            </Button>
            <Button size="sm" variant="secondary" onClick={() => quickAddWater(0.25, todayISO)}>
              <Droplets className="h-3.5 w-3.5 text-sky-400" />
              +250 ml Water
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setFormError('');
                setSleepHoursInput(String(todayRecovery?.sleepHours ?? 7));
                setSleepModalOpen(true);
              }}
            >
              <Moon className="h-3.5 w-3.5 text-indigo-400" />
              Record Sleep
            </Button>
            <Button size="sm" variant="outline" onClick={() => setWeeklyReportOpen(true)}>
              <FileBarChart2 className="h-3.5 w-3.5" />
              Weekly Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Main Grid: Today's Workout + Daily Nutrition */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* A. Today's Workout */}
        <Card className="workout-hero lg:col-span-7 flex flex-col justify-between">
          <div>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={todayWorkoutDay?.isCompulsory ? 'accent' : 'outline'}>
                    {todayWorkoutDay?.dayOfWeek.toUpperCase()}
                  </Badge>
                  {!todayWorkoutDay?.isCompulsory && (
                    <Badge variant="emerald">Optional / Not Compulsory</Badge>
                  )}
                  {todaySession?.status === 'completed' ? (
                    <Badge variant="emerald">Completed Today</Badge>
                  ) : todaySession?.status === 'in_progress' ? (
                    <Badge variant="warning">Session Active</Badge>
                  ) : (
                    <Badge variant="default">Scheduled</Badge>
                  )}
                </div>
                <CardTitle className="text-xl mt-2">
                  {todayWorkoutDay?.title ?? 'No Split Configured Yet'}
                </CardTitle>
                <CardDescription className="mt-0.5">
                  {todayWorkoutDay?.focus ?? 'Complete onboarding to generate your individualized split.'}
                </CardDescription>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs text-[var(--text-secondary)] flex items-center justify-end gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{todayWorkoutDay?.estimatedDurationMin ?? 65} min</span>
                </div>
                {todayPrescribedSets > 0 && (
                  <div className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
                    {todayPrescribedSets} total sets
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {todayWorkoutDay?.targetMuscles.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded-md bg-[var(--bg-muted)] text-[11px] text-[var(--text-secondary)]"
                  >
                    {m}
                  </span>
                ))}
              </div>

              {todayWorkoutDay && todayWorkoutDay.exercises.length > 0 ? (
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]">
                  {todayWorkoutDay.exercises.map((wpe) => {
                    const ex = exerciseMap.get(wpe.exerciseId);
                    const adjustedSets = Math.max(1, wpe.prescribedSets - (onboarding?.setReduction ?? 0));
                    return (
                      <div
                        key={wpe.id}
                        className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-medium truncate">{ex?.name ?? wpe.exerciseId}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {ex?.primaryMuscle} · Rest {wpe.restSeconds}s
                          </div>
                        </div>
                        <div className="text-xs font-mono text-[var(--text-secondary)] shrink-0 tabular-nums">
                          {adjustedSets} × {wpe.repRangeMin}–{wpe.repRangeMax}
                          {wpe.isTimeBased ? 's' : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : todayWorkoutDay ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 text-sm space-y-2">
                  <div className="font-medium text-emerald-400">
                    {todayWorkoutDay.isRestDay ? 'Complete Rest Day' : 'Active Recovery Protocol'}
                  </div>
                  {todayWorkoutDay.cardioPrescription && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      • Cardio: {todayWorkoutDay.cardioPrescription}
                    </p>
                  )}
                  {todayWorkoutDay.mobilityPrescription && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      • Mobility: {todayWorkoutDay.mobilityPrescription}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-xs text-[var(--text-secondary)] space-y-2">
                  <div>Your individualized training split has not been generated yet.</div>
                  <Link href="/onboarding" className="inline-block text-[var(--accent)] font-semibold hover:underline">
                    Open Personalized Onboarding →
                  </Link>
                </div>
              )}
            </CardContent>
          </div>

          <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 flex flex-wrap items-center gap-2.5">
            {todayWorkoutDay && todayWorkoutDay.exercises.length > 0 ? (
              <Button onClick={handleStartTodayWorkout} className="flex-1 sm:flex-none">
                <Dumbbell className="h-4 w-4" />
                {activeSession
                  ? 'Resume Interactive Session'
                  : todaySession?.status === 'completed'
                  ? 'Log Another / Review'
                  : 'Start Workout'}
              </Button>
            ) : (
              <Button onClick={() => router.push('/recovery')} variant="primary">
                <Footprints className="h-4 w-4" />
                Log Active Recovery / Walk
              </Button>
            )}
            <Link href="/workout" className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] px-2 py-2">
              Open Full Split & Planner →
            </Link>
          </div>
        </Card>

        {/* B. Daily Nutrition */}
        <Card className="dashboard-panel nutrition-panel lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[var(--accent)]" />
                Daily Nutrition
              </CardTitle>
              <CardDescription>
                Target {profile.calorieTargetMin}–{profile.calorieTargetMax} kcal · Food-based
              </CardDescription>
            </div>
            <Link href="/nutrition">
              <Button size="sm" variant="outline">
                <Plus className="h-3.5 w-3.5" />
                Meals
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3 text-center">
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Target</div>
                <div className="text-sm font-bold tabular-nums">{profile.calorieTargetMax}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Consumed</div>
                <div className="text-sm font-bold text-[var(--accent)] tabular-nums">
                  {Math.round(todayNutrition.calories)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">Remaining</div>
                <div className="text-sm font-bold tabular-nums">{remainingCalories}</div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium">Calories</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {Math.round(todayNutrition.calories)} / {profile.calorieTargetMin}–{profile.calorieTargetMax} kcal
                  </span>
                </div>
                <ProgressBar value={todayNutrition.calories} max={profile.calorieTargetMax} />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[var(--accent-emerald)]">Protein</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {Math.round(todayNutrition.protein)}g / {profile.proteinTargetMin}–{profile.proteinTargetMax}g
                  </span>
                </div>
                <ProgressBar
                  value={todayNutrition.protein}
                  max={profile.proteinTargetMin}
                  indicatorClassName="bg-[var(--accent-emerald)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[var(--accent-gold)]">Carbohydrates</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {Math.round(todayNutrition.carbs)}g / {profile.carbsTargetMin}–{profile.carbsTargetMax}g
                  </span>
                </div>
                <ProgressBar
                  value={todayNutrition.carbs}
                  max={profile.carbsTargetMax}
                  indicatorClassName="bg-[var(--accent-gold)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium">Fats</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {Math.round(todayNutrition.fat)}g / {profile.fatTargetMin}–{profile.fatTargetMax}g
                  </span>
                </div>
                <ProgressBar
                  value={todayNutrition.fat}
                  max={profile.fatTargetMax}
                  indicatorClassName="bg-[#9b8b6b]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[#7fb2a8]">Water Intake</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {waterToday.toFixed(2)}L / {profile.waterTargetLiters}L
                  </span>
                </div>
                <ProgressBar
                  value={waterToday}
                  max={profile.waterTargetLiters}
                  indicatorClassName="bg-[#7fb2a8]"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* C. Body Composition + D. Daily Habits + E. Weekly Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* C. Body Composition */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Body Composition</CardTitle>
              <CardDescription>Recomposition baseline vs current</CardDescription>
            </div>
            <Link href="/progress" className="text-xs text-[var(--accent)] hover:underline">
              Analytics →
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Weight</div>
                <div className="text-xl font-bold tabular-nums mt-0.5">{currentWeight} kg</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                  <span>Start: {profile.startingWeightKg} kg</span>
                  <span className={weightDelta <= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                    ({weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg)
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Waist</div>
                <div className="text-xl font-bold tabular-nums mt-0.5">{currentWaist}&quot;</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                  <span>Start: {profile.startingWaistIn}&quot;</span>
                  <span className={waistDelta <= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    ({waistDelta > 0 ? `+${waistDelta}` : waistDelta}&quot;)
                  </span>
                </div>
              </div>
            </div>

            {latestPhoto ? (
              <Link
                href="/progress"
                className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-2.5 hover:border-[var(--border-strong)] transition-colors"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={latestPhoto.dataUrl}
                  alt={`Latest ${latestPhoto.angle} progress`}
                  className="h-14 w-14 rounded-lg object-cover border border-[var(--border-subtle)]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold capitalize">
                    Latest {latestPhoto.angle} Photo
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">{latestPhoto.date}</div>
                </div>
              </Link>
            ) : (
              <Link
                href="/progress"
                className="flex items-center justify-between rounded-xl border border-dashed border-[var(--border-strong)] p-3 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <span className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[var(--accent)]" />
                  No progress photos yet
                </span>
                <span className="text-[var(--accent)] font-medium">Upload →</span>
              </Link>
            )}
          </CardContent>
        </Card>

        {/* D. Daily Habits */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Daily Habits</CardTitle>
              <CardDescription>Auto-synced + manual check-offs</CardDescription>
            </div>
            <Link href="/recovery" className="text-xs text-[var(--accent)] hover:underline">
              All Habits →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {dashboardHabits.map((h) => {
              const done = isHabitDone(h.autoTrackKey, h.id);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => toggleHabitCompletion(h.id, todayISO)}
                  className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-left hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent)] shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                    )}
                    <span
                      className={`text-xs font-medium truncate ${
                        done ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {h.title}
                    </span>
                  </span>
                  <Badge variant={done ? 'emerald' : 'outline'}>
                    {done ? 'Done' : 'Pending'}
                  </Badge>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* E. Weekly Overview */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Weekly Overview</CardTitle>
              <CardDescription>{weekStats.compulsoryCount} compulsory gym days/week</CardDescription>
            </div>
            <Badge variant={weekStats.adherencePct >= 80 ? 'emerald' : 'default'}>
              {weekStats.adherencePct}% Adherence
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Gym Sessions</div>
                <div className="text-lg font-bold tabular-nums">
                  {weekStats.completedGymSessions}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">/ {weekStats.compulsoryCount}</span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {weekStats.remainingSessions} remaining
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Avg Daily Protein</div>
                <div className="text-lg font-bold tabular-nums">{weekStats.avgProtein}g</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Target {profile.proteinTargetMin}–{profile.proteinTargetMax}g
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Avg Sleep (7d)</div>
                <div className="text-lg font-bold tabular-nums">
                  {weekStats.avgSleep !== null ? `${weekStats.avgSleep}h` : '—'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Goal {profile.sleepTargetHours}h
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Weekly Weight Trend</div>
                <div className="text-lg font-bold tabular-nums flex items-center gap-1">
                  {weekStats.weeklyWeightTrend !== null ? (
                    <>
                      {weekStats.weeklyWeightTrend <= 0 ? (
                        <TrendingDown className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <TrendingUp className="h-4 w-4 text-amber-400" />
                      )}
                      {weekStats.weeklyWeightTrend > 0
                        ? `+${weekStats.weeklyWeightTrend}`
                        : weekStats.weeklyWeightTrend}{' '}
                      kg
                    </>
                  ) : (
                    '—'
                  )}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {bodyMeasurements.length} total logs
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Smart Fitness Assistant Strip */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              Vagabond Smart Assistant
            </CardTitle>
            <CardDescription>
              Transparent rule-based observations derived strictly from your recorded data
            </CardDescription>
          </div>
          <Link href="/goals" className="text-xs text-[var(--accent)] hover:underline">
            12-Week Roadmap →
          </Link>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {smartInsights.slice(0, 4).map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{ins.title}</span>
                  <Badge
                    variant={
                      ins.severity === 'positive'
                        ? 'emerald'
                        : ins.severity === 'warning'
                        ? 'warning'
                        : 'outline'
                    }
                  >
                    {ins.category.replace('_', ' ')}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{ins.observation}</p>
                <p className="text-xs text-[var(--text-primary)]">
                  <span className="text-[var(--accent)] font-medium">Next step:</span>{' '}
                  {ins.recommendation}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Modals for Quick Actions */}
      <Modal
        open={weightModalOpen}
        onClose={() => setWeightModalOpen(false)}
        title="Record Body Weight"
        description={`Date: ${todayISO} · Starting weight: ${profile.startingWeightKg} kg`}
      >
        <form onSubmit={handleSaveWeight} className="space-y-4">
          <div>
            <Label htmlFor="quick-weight">Morning Weight (kg)</Label>
            <Input
              id="quick-weight"
              type="number"
              step="0.1"
              min="30"
              max="250"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              required
            />
          </div>
          {formError && <p className="text-xs text-rose-400">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setWeightModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Weight</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={waistModalOpen}
        onClose={() => setWaistModalOpen(false)}
        title="Record Waist Circumference"
        description={`Date: ${todayISO} · Starting waist: ${profile.startingWaistIn} inches`}
      >
        <form onSubmit={handleSaveWaist} className="space-y-4">
          <div>
            <Label htmlFor="quick-waist">Waist at Navel (inches)</Label>
            <Input
              id="quick-waist"
              type="number"
              step="0.1"
              min="20"
              max="65"
              value={waistInput}
              onChange={(e) => setWaistInput(e.target.value)}
              required
            />
          </div>
          {formError && <p className="text-xs text-rose-400">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setWaistModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Waist</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={sleepModalOpen}
        onClose={() => setSleepModalOpen(false)}
        title="Record Sleep"
        description={`Current baseline: ${profile.sleepBaselineHours} · Target: ${profile.sleepTargetHours}h`}
      >
        <form onSubmit={handleSaveSleep} className="space-y-4">
          <div>
            <Label htmlFor="quick-sleep-hrs">Sleep Duration (hours)</Label>
            <Input
              id="quick-sleep-hrs"
              type="number"
              step="0.25"
              min="0"
              max="20"
              value={sleepHoursInput}
              onChange={(e) => setSleepHoursInput(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="quick-sleep-qual">Sleep Quality (1–5)</Label>
            <Select
              id="quick-sleep-qual"
              value={sleepQualityInput}
              onChange={(e) => setSleepQualityInput(e.target.value)}
            >
              <option value="1">1 — Very Poor</option>
              <option value="2">2 — Broken / Restless</option>
              <option value="3">3 — Fair</option>
              <option value="4">4 — Good</option>
              <option value="5">5 — Deep & Restorative</option>
            </Select>
          </div>
          {formError && <p className="text-xs text-rose-400">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSleepModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Sleep</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={mealModalOpen}
        onClose={() => setMealModalOpen(false)}
        title="Quick Log Food"
        description="Log directly from your Indian food database"
      >
        <form onSubmit={handleQuickLogMeal} className="space-y-4">
          <div>
            <Label htmlFor="quick-meal-cat">Meal Category</Label>
            <Select
              id="quick-meal-cat"
              value={quickMealCat}
              onChange={(e) => setQuickMealCat(e.target.value as MealCategory)}
            >
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Evening Snack">Evening Snack</option>
              <option value="Pre-workout">Pre-workout</option>
              <option value="Post-workout / Dinner">Post-workout / Dinner</option>
              <option value="Other">Other</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="quick-food-id">Food Item</Label>
            <Select
              id="quick-food-id"
              value={quickFoodId}
              onChange={(e) => setQuickFoodId(e.target.value)}
            >
              {foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.servingLabel} · {f.calories} kcal, {f.protein}g P)
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="quick-food-qty">Servings / Quantity</Label>
            <Input
              id="quick-food-qty"
              type="number"
              step="0.25"
              min="0.25"
              value={quickFoodQty}
              onChange={(e) => setQuickFoodQty(e.target.value)}
              required
            />
          </div>
          {formError && <p className="text-xs text-rose-400">{formError}</p>}
          <div className="flex justify-between items-center pt-1">
            <Link href="/nutrition" className="text-xs text-[var(--accent)] hover:underline">
              Use meal templates →
            </Link>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setMealModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Log Food</Button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={weeklyReportOpen}
        onClose={() => setWeeklyReportOpen(false)}
        title="Weekly Performance Report"
        description={`Week ${prog.currentWeek} of 12 · ${prog.phase.name}`}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Compulsory Sessions</div>
              <div className="text-lg font-bold">{weekStats.completedGymSessions} / 5</div>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Avg Protein</div>
              <div className="text-lg font-bold">{weekStats.avgProtein} g/day</div>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Avg Sleep</div>
              <div className="text-lg font-bold">
                {weekStats.avgSleep !== null ? `${weekStats.avgSleep} hrs` : 'No logs'}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              Assistant Observations
            </div>
            {smartInsights.map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 text-xs space-y-1"
              >
                <div className="font-semibold">{ins.title}</div>
                <div className="text-[var(--text-secondary)]">{ins.observation}</div>
                <div className="text-[var(--accent)]">{ins.recommendation}</div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button onClick={() => setWeeklyReportOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
