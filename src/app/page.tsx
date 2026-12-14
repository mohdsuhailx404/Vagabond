'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Circle,
  Droplets,
  FileBarChart2,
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
  cn,
} from '@/components/ui/primitives';
import { MealCategory } from '@/types/fitness';
import { RecompTrajectoryChart } from '@/components/RecompTrajectoryChart';

export default function DashboardPage() {
  const router = useRouter();
  const {
    todayISO,
    profile,
    exercises,
    workoutDays,
    workoutSessions,
    personalRecords,
    foodLogs,
    foods,
    mealTemplates,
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
    logMealTemplate,
    toggleHabitCompletion,
    groceryPrices,
  } = useVagabond();

  // Quick Action Modals
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [waistModalOpen, setWaistModalOpen] = useState(false);
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [weeklyReportOpen, setWeeklyReportOpen] = useState(false);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3200);
  };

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

  // Trail Notes interactive recovery draft (avoids setState in useEffect)
  const [trailDraft, setTrailDraft] = useState<{
    sleepQuality?: number;
    muscleSoreness?: number;
    fatigueLevel?: number;
    notes?: string;
  }>({});
  const effectiveSleepQuality = trailDraft.sleepQuality ?? todayRecovery?.sleepQuality ?? 4;
  const effectiveSoreness = trailDraft.muscleSoreness ?? todayRecovery?.muscleSoreness ?? 2;
  const effectiveFatigue = trailDraft.fatigueLevel ?? todayRecovery?.fatigueLevel ?? 2;
  const effectiveNotes = trailDraft.notes ?? todayRecovery?.notes ?? '';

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

  // Daily Nutrition & logged meals for today
  const todayFoodLogs = useMemo(
    () => foodLogs.filter((f) => f.date === todayISO),
    [foodLogs, todayISO]
  );

  const todayNutrition = useMemo(() => {
    return todayFoodLogs.reduce(
      (acc, l) => ({
        calories: acc.calories + l.calories,
        protein: acc.protein + l.protein,
        carbs: acc.carbs + l.carbs,
        fat: acc.fat + l.fat,
        count: acc.count + 1,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 }
    );
  }, [todayFoodLogs]);

  const waterToday = todayRecovery?.waterLiters ?? 0;
  const remainingCalories = Math.max(0, profile.calorieTargetMax - Math.round(todayNutrition.calories));
  const remainingProtein = Math.max(0, profile.proteinTargetMin - Math.round(todayNutrition.protein));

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

  // Weekly overview & Weekly Split real completion breakdown
  const weekStats = useMemo(() => {
    const weekStart = getWeekStartISO(new Date(`${todayISO}T00:00:00`));
    const last7 = getLastNDaysISOs(7, new Date(`${todayISO}T00:00:00`));
    const compulsoryDows = new Set(workoutDays.filter((d) => d.isCompulsory).map((d) => d.dayOfWeek));

    const thisWeekSessions = workoutSessions.filter(
      (s) => s.date >= weekStart && s.date <= todayISO
    );
    const thisWeekCompleted = thisWeekSessions.filter(
      (s) => s.status === 'completed' && compulsoryDows.has(s.dayOfWeek)
    );
    const uniqueCompletedDays = new Set(thisWeekCompleted.map((s) => s.date)).size;
    const compulsoryCount = Math.max(1, compulsoryDows.size || profile.trainingFrequencyDays || 5);
    const remainingSessions = Math.max(0, compulsoryCount - uniqueCompletedDays);
    const adherencePct = Math.min(100, Math.round((uniqueCompletedDays / compulsoryCount) * 100));

    // Per-day split progress for this week
    const splitBreakdown = workoutDays
      .filter((d) => !d.isRestDay)
      .map((day) => {
        const prescribedSets = day.exercises.reduce((sum, ex) => sum + ex.prescribedSets, 0);
        const daySessions = thisWeekSessions.filter((s) => s.workoutDayId === day.id);
        const completedSets = daySessions.reduce(
          (sum, sess) =>
            sum +
            sess.exercises.reduce(
              (esum, ex) => esum + ex.sets.filter((st) => st.completed).length,
              0
            ),
          0
        );
        const isDone = daySessions.some((s) => s.status === 'completed');
        return {
          id: day.id,
          dayLabel: day.dayOfWeek.slice(0, 3).toUpperCase(),
          title: day.title,
          isCompulsory: day.isCompulsory,
          isActiveRecovery: day.isActiveRecovery,
          prescribedSets,
          completedSets,
          isDone,
        };
      });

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
      splitBreakdown,
    };
  }, [todayISO, workoutDays, workoutSessions, foodLogs, recoveryLogs, bodyMeasurements, profile.trainingFrequencyDays]);

  // Daily Habit Status
  const manualCompletedIds = useMemo(
    () => new Set(habitCompletions.find((h) => h.date === todayISO)?.completedHabitIds ?? []),
    [habitCompletions, todayISO]
  );

  const todayCardioMinutes = useMemo(
    () => cardioLogs.filter((c) => c.date === todayISO).reduce((s, c) => s + c.durationMinutes, 0),
    [cardioLogs, todayISO]
  );

  // Readiness Score /100 computed transparently from real recovery, sleep & adherence logs
  const readinessSummary = useMemo(() => {
    const sleepHrs = todayRecovery?.sleepHours ?? weekStats.avgSleep ?? 6.5;
    const sleepRatio = Math.min(1, sleepHrs / Math.max(6, profile.sleepTargetHours));
    const qualityScore = ((todayRecovery?.sleepQuality ?? 3) / 5) * 25;
    const freshnessScore = ((6 - (todayRecovery?.fatigueLevel ?? 2)) / 5) * 20;
    const sorenessScore = ((6 - (todayRecovery?.muscleSoreness ?? 2)) / 5) * 15;
    const hydrationScore = Math.min(1, waterToday / Math.max(1, profile.waterTargetLiters)) * 10;
    const sleepPart = sleepRatio * 30;
    const raw = Math.round(sleepPart + qualityScore + freshnessScore + sorenessScore + hydrationScore);
    const score = Math.max(35, Math.min(100, raw));

    let label = 'Green light';
    let tone: 'lime' | 'ember' = 'lime';
    if (score < 60) {
      label = 'Recovery focus';
      tone = 'ember';
    } else if (score < 75) {
      label = 'Steady pace';
      tone = 'lime';
    }
    return {
      score,
      label,
      tone,
      hasTodayLog: Boolean(todayRecovery),
    };
  }, [todayRecovery, weekStats.avgSleep, profile.sleepTargetHours, profile.waterTargetLiters, waterToday]);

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

  // Quick food chip candidates from real food DB & templates
  const quickProteinFood = useMemo(
    () =>
      foods.find((f) => f.id === 'food-egg-whole') ??
      foods.find((f) => f.category === 'Protein') ??
      foods[0],
    [foods]
  );
  const breakfastTemplate = useMemo(
    () => mealTemplates.find((t) => t.mealCategory === 'Breakfast') ?? mealTemplates[0],
    [mealTemplates]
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
    showToast(`Weight recorded: ${Math.round(w * 100) / 100} kg`);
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
    showToast(`Waist recorded: ${Math.round(waist * 10) / 10}"`);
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
      notes: todayRecovery?.notes,
      updatedAt: new Date().toISOString(),
    });
    setSleepModalOpen(false);
    showToast(`Sleep saved: ${Math.round(hrs * 10) / 10}h`);
  };

  const handleSaveTrailCheckIn = async () => {
    const computedReadiness = Math.max(
      1,
      Math.min(5, Math.round((effectiveSleepQuality + (6 - effectiveFatigue) + (6 - effectiveSoreness)) / 3))
    );
    await upsertRecoveryLog({
      id: todayRecovery?.id ?? `rec-${todayISO}`,
      date: todayISO,
      sleepHours: todayRecovery?.sleepHours ?? weekStats.avgSleep ?? 7,
      sleepQuality: effectiveSleepQuality,
      muscleSoreness: effectiveSoreness,
      fatigueLevel: effectiveFatigue,
      stressLevel: todayRecovery?.stressLevel ?? 2,
      readinessScore: computedReadiness,
      waterLiters: todayRecovery?.waterLiters ?? 0,
      isRestDay: todayWorkoutDay?.isRestDay ?? false,
      notes: effectiveNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setTrailDraft({});
    showToast('Daily recovery check-in saved');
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
    showToast(`Added ${food.name} (+${Math.round(food.protein * qty)}g protein)`);
  };

  const handleQuickProteinChip = async () => {
    if (!quickProteinFood) return;
    const unitPrice =
      groceryPrices.find((g) => g.foodId === quickProteinFood.id)?.priceInr ??
      quickProteinFood.defaultUnitPriceInr;
    await logFoodEntry({
      date: todayISO,
      mealCategory: 'Other',
      foodId: quickProteinFood.id,
      foodName: quickProteinFood.name,
      quantity: 1,
      servingLabel: quickProteinFood.servingLabel,
      calories: quickProteinFood.calories,
      protein: quickProteinFood.protein,
      carbs: quickProteinFood.carbs,
      fat: quickProteinFood.fat,
      estimatedCostInr: unitPrice,
    });
    showToast(`Logged 1 × ${quickProteinFood.name} (+${quickProteinFood.protein}g P)`);
  };

  const handleRepeatBreakfastTemplate = async () => {
    if (!breakfastTemplate) return;
    await logMealTemplate(breakfastTemplate, todayISO);
    showToast(`Logged template: ${breakfastTemplate.name}`);
  };

  const dashboardHabits = dailyHabits.filter((h) => h.active).slice(0, 6);
  const briefingObservation =
    onboarding?.detail ??
    smartInsights[0]?.observation ??
    'Consistent progressive overload with 1–3 RIR and food-based protein timing.';

  return (
    <div className="dashboard-scene space-y-5">
      {/* Row 1: Briefing Hero (8 cols) + Body Signals (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4.5">
        {/* Briefing Hero + Today's Mission */}
        <Card className="workout-hero xl:col-span-8 p-5 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            {/* Left Briefing Column */}
            <div className="md:col-span-7 flex flex-col justify-between gap-5 min-w-0">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="micro">
                    Today&apos;s briefing · Day {Math.min(84, prog.elapsedDays + 1)} of 84
                  </p>
                  {onboarding && (
                    <span className="fl-pill fl-pill-lime">
                      <span className="fl-dot" />
                      {onboarding.title}
                    </span>
                  )}
                </div>

                {/* Readiness Score Display */}
                <div className="flex items-end gap-5 flex-wrap">
                  <div className="flex items-baseline gap-1.5 font-display font-bold leading-[0.84] tracking-[-0.05em]">
                    <span className="text-[64px] sm:text-[82px] tabular-nums text-[var(--text-primary)]">
                      {readinessSummary.score}
                    </span>
                    <span className="font-sans text-sm font-medium tracking-normal text-[var(--text-muted)]">
                      /100
                    </span>
                  </div>
                  <div className="space-y-2 pb-1 max-w-[36ch]">
                    <span
                      className={cn(
                        'fl-pill',
                        readinessSummary.tone === 'lime' ? 'fl-pill-lime' : ''
                      )}
                    >
                      <span
                        className={cn(
                          'fl-dot',
                          readinessSummary.tone === 'ember' && 'fl-dot-ember'
                        )}
                      />
                      {readinessSummary.label}
                      {!readinessSummary.hasTodayLog && ' · baseline'}
                    </span>
                    <p className="text-[13.5px] leading-snug text-[var(--text-secondary)]">
                      {briefingObservation}
                    </p>
                  </div>
                </div>
              </div>

              {/* 3-Column Targets Strip with Hairline Dividers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 border-t border-[var(--border-subtle)] pt-4">
                <div className="sm:pr-4 space-y-0.5">
                  <div className="text-[10px] font-semibold tracking-[0.13em] uppercase text-[var(--text-muted)]">
                    Calorie window
                  </div>
                  <div className="text-base font-semibold tabular-nums">
                    {profile.calorieTargetMin.toLocaleString()}–{profile.calorieTargetMax.toLocaleString()}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)]">
                    kcal · {remainingCalories} remaining
                  </div>
                </div>

                <div className="sm:px-4 sm:border-l sm:border-[var(--border-subtle)] space-y-0.5">
                  <div className="text-[10px] font-semibold tracking-[0.13em] uppercase text-[var(--text-muted)]">
                    Protein target
                  </div>
                  <div className="text-base font-semibold tabular-nums">
                    {profile.proteinTargetMin}–{profile.proteinTargetMax} g
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                    {Math.round(todayNutrition.protein)} g logged today
                  </div>
                </div>

                <div className="sm:pl-4 sm:border-l sm:border-[var(--border-subtle)] space-y-0.5">
                  <div className="text-[10px] font-semibold tracking-[0.13em] uppercase text-[var(--text-muted)]">
                    Today&apos;s mission
                  </div>
                  <div className="text-base font-semibold leading-snug">
                    {todayWorkoutDay?.title ?? 'Unconfigured'}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                    {todayWorkoutDay?.exercises.length ?? 0} exercises · {todayWorkoutDay?.estimatedDurationMin ?? 65} min
                  </div>
                </div>
              </div>

              {/* Hero Actions */}
              <div className="flex items-center gap-2.5 flex-wrap pt-1">
                {todayWorkoutDay && todayWorkoutDay.exercises.length > 0 ? (
                  <Button onClick={handleStartTodayWorkout}>
                    <Play className="h-4 w-4 fill-current" />
                    {activeSession
                      ? 'Resume Session'
                      : todaySession?.status === 'completed'
                      ? 'Log / Review Session'
                      : 'Start Workout'}
                  </Button>
                ) : (
                  <Button onClick={() => router.push('/recovery')}>
                    <Footprints className="h-4 w-4" />
                    Log Active Recovery
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    setFormError('');
                    setMealModalOpen(true);
                  }}
                >
                  <Utensils className="h-4 w-4" />
                  Log a Meal
                </Button>
                <Link
                  href="/workout"
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-2 text-[13px] font-semibold text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  View split <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Mission Card Inside Hero */}
            <aside className="md:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4.5 flex flex-col justify-between gap-3 min-w-0">
              <div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="micro">{todayWorkoutDay?.dayOfWeek.toUpperCase()} · MISSION</p>
                    <span className="fl-pill shrink-0">
                      {todaySession?.status === 'completed' ? (
                        <>
                          <span className="fl-dot" />
                          Done
                        </>
                      ) : todaySession?.status === 'in_progress' ? (
                        <>
                          <span className="fl-dot fl-dot-ember" />
                          Live
                        </>
                      ) : (
                        profile.workoutTiming
                      )}
                    </span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] leading-tight">
                    {todayWorkoutDay?.title ?? 'No Split Configured'}
                  </h2>
                </div>

                <p className="text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
                  {todayWorkoutDay?.exercises.length ?? 0} exercises · {todayWorkoutDay?.estimatedDurationMin ?? 65} min · {todayPrescribedSets} prescribed sets
                </p>

                {todayWorkoutDay && todayWorkoutDay.exercises.length > 0 ? (
                  <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                    {todayWorkoutDay.exercises.slice(0, 5).map((wpe) => {
                      const ex = exerciseMap.get(wpe.exerciseId);
                      const adjustedSets = Math.max(
                        1,
                        wpe.prescribedSets - (onboarding?.setReduction ?? 0)
                      );
                      return (
                        <li
                          key={wpe.id}
                          className="flex items-center justify-between gap-2.5 py-2 text-[12.5px]"
                        >
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {ex?.name ?? wpe.exerciseId}
                          </span>
                          <span className="tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                            {adjustedSets} × {wpe.repRangeMin}–{wpe.repRangeMax}
                            {wpe.isTimeBased ? 's' : ''}
                          </span>
                        </li>
                      );
                    })}
                    {todayWorkoutDay.exercises.length > 5 && (
                      <li className="pt-2 text-[11px] text-[var(--text-muted)]">
                        +{todayWorkoutDay.exercises.length - 5} more exercises in workout view
                      </li>
                    )}
                  </ul>
                ) : todayWorkoutDay ? (
                  <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-[var(--accent)]">
                      {todayWorkoutDay.isRestDay ? 'Complete Rest Day' : 'Active Recovery Protocol'}
                    </div>
                    {todayWorkoutDay.cardioPrescription && (
                      <p className="text-[var(--text-secondary)]">• {todayWorkoutDay.cardioPrescription}</p>
                    )}
                    {todayWorkoutDay.mobilityPrescription && (
                      <p className="text-[var(--text-secondary)]">• {todayWorkoutDay.mobilityPrescription}</p>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-dashed border-[var(--border-strong)] p-3 text-xs space-y-2">
                    <p className="text-[var(--text-secondary)]">
                      Your personalized split hasn&apos;t been generated yet.
                    </p>
                    <Link href="/onboarding" className="text-[var(--accent)] font-semibold hover:underline inline-block">
                      Open Onboarding →
                    </Link>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span>
                  {onboarding ? `Week ${onboarding.week} adaptation active` : '1–3 RIR · Double progression'}
                </span>
                {!todayWorkoutDay?.isCompulsory && (
                  <span className="text-[var(--accent)] font-medium">Optional day</span>
                )}
              </div>
            </aside>
          </div>
        </Card>

        {/* Body Signals + Quick Log Actions */}
        <Card className="dashboard-panel xl:col-span-4 p-5 sm:p-5.5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-2">
              <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em]">
                Body signals
              </h2>
              <span className="micro">
                {todayRecovery || waterToday > 0 || todayCardioMinutes > 0 ? 'Updated today' : 'Ready to log'}
              </span>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 py-2.5">
                <span className="text-[13px] text-[var(--text-secondary)]">Sleep</span>
                <span className="text-sm font-semibold tabular-nums">
                  {todayRecovery?.sleepHours
                    ? `${todayRecovery.sleepHours}h`
                    : weekStats.avgSleep
                    ? `${weekStats.avgSleep}h avg`
                    : 'Not logged'}
                </span>
                <div className="col-span-2">
                  <ProgressBar
                    value={todayRecovery?.sleepHours ?? weekStats.avgSleep ?? 0}
                    max={profile.sleepTargetHours}
                  />
                </div>
                <span className="col-span-2 text-[10.5px] text-[var(--text-muted)]">
                  Goal {profile.sleepTargetHours}h · baseline {profile.sleepBaselineHours}
                </span>
              </div>

              <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 py-2.5">
                <span className="text-[13px] text-[var(--text-secondary)]">Water</span>
                <span className="text-sm font-semibold tabular-nums">
                  {waterToday.toFixed(2)} L
                </span>
                <div className="col-span-2">
                  <ProgressBar value={waterToday} max={profile.waterTargetLiters} />
                </div>
                <span className="col-span-2 text-[10.5px] text-[var(--text-muted)]">
                  Goal {profile.waterTargetLiters} L daily
                </span>
              </div>

              <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 py-2.5">
                <span className="text-[13px] text-[var(--text-secondary)]">Walking / Cardio</span>
                <span className="text-sm font-semibold tabular-nums">
                  {todayCardioMinutes} min
                </span>
                <div className="col-span-2">
                  <ProgressBar
                    value={todayCardioMinutes}
                    max={Math.max(10, profile.dailyWalkingTargetMin)}
                  />
                </div>
                <span className="col-span-2 text-[10.5px] text-[var(--text-muted)]">
                  Goal {profile.dailyWalkingTargetMin} min daily walk
                </span>
              </div>

              <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 py-2.5">
                <span className="text-[13px] text-[var(--text-secondary)]">Weekly adherence</span>
                <span className="text-sm font-semibold tabular-nums">
                  {weekStats.completedGymSessions} / {weekStats.compulsoryCount} days
                </span>
                <div className="col-span-2">
                  <ProgressBar value={weekStats.adherencePct} max={100} />
                </div>
                <span className="col-span-2 text-[10.5px] text-[var(--text-muted)]">
                  {weekStats.remainingSessions} compulsory sessions left this week
                </span>
              </div>
            </div>
          </div>

          {/* Quick Action Pills */}
          <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--border-subtle)] mt-2">
            <button
              type="button"
              className="fl-chip"
              onClick={() => {
                setFormError('');
                setWeightInput(String(currentWeight));
                setWeightModalOpen(true);
              }}
            >
              <Scale className="h-3.5 w-3.5 text-[var(--accent)]" />
              Weight
            </button>
            <button
              type="button"
              className="fl-chip"
              onClick={() => {
                setFormError('');
                setWaistInput(String(currentWaist));
                setWaistModalOpen(true);
              }}
            >
              <Ruler className="h-3.5 w-3.5 text-[var(--accent)]" />
              Waist
            </button>
            <button
              type="button"
              className="fl-chip"
              onClick={async () => {
                await quickAddWater(0.25, todayISO);
                showToast('+250 ml water logged');
              }}
            >
              <Droplets className="h-3.5 w-3.5 text-[var(--accent)]" />
              +250 ml
            </button>
            <button
              type="button"
              className="fl-chip"
              onClick={() => {
                setFormError('');
                setSleepHoursInput(String(todayRecovery?.sleepHours ?? 7));
                setSleepModalOpen(true);
              }}
            >
              <Moon className="h-3.5 w-3.5 text-[var(--accent)]" />
              Sleep
            </button>
            <button
              type="button"
              className="fl-chip"
              onClick={() => setWeeklyReportOpen(true)}
            >
              <FileBarChart2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              Report
            </button>
          </div>
        </Card>
      </div>

      {/* Row 2: Fuel Card (5 cols) + Recomp Trajectory SVG Chart (7 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4.5">
        {/* Fuel Card — Protein First */}
        <Card className="dashboard-panel xl:col-span-5 p-5 sm:p-5.5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em]">
                  Fuel
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Protein first, affordable food-based nutrition
                </p>
              </div>
              <span className="micro tabular-nums">{todayNutrition.count} logged</span>
            </div>

            <div className="flex items-baseline gap-2 flex-wrap mt-3">
              <span className="font-display text-4xl font-bold tracking-[-0.03em] leading-none tabular-nums">
                {Math.round(todayNutrition.protein)} g
              </span>
              <span className="text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                / {profile.proteinTargetMin}–{profile.proteinTargetMax} g target
              </span>
            </div>

            <p
              className={cn(
                'text-xs mt-1.5 mb-2.5 font-medium',
                remainingProtein === 0 ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
              )}
            >
              {remainingProtein === 0
                ? `Protein target met · ${Math.round(todayNutrition.protein - profile.proteinTargetMin)} g above floor`
                : `${remainingProtein} g to daily protein floor`}
            </p>
            <ProgressBar value={todayNutrition.protein} max={profile.proteinTargetMin} />

            <div className="flex justify-between gap-3 text-xs text-[var(--text-secondary)] mt-3.5 mb-1.5 tabular-nums">
              <span>
                {Math.round(todayNutrition.calories).toLocaleString()} / {profile.calorieTargetMin.toLocaleString()}–{profile.calorieTargetMax.toLocaleString()} kcal
              </span>
              <span className="text-[var(--text-muted)]">
                {remainingCalories > 0 ? `${remainingCalories} kcal left` : 'Target reached'}
              </span>
            </div>
            <ProgressBar value={todayNutrition.calories} max={profile.calorieTargetMax} />

            <div className="grid grid-cols-2 gap-2.5 mt-3 text-[11.5px] text-[var(--text-secondary)] tabular-nums">
              <div className="rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 flex justify-between">
                <span>Carbs</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {Math.round(todayNutrition.carbs)} / {profile.carbsTargetMin}–{profile.carbsTargetMax}g
                </span>
              </div>
              <div className="rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 flex justify-between">
                <span>Fat</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {Math.round(todayNutrition.fat)} / {profile.fatTargetMin}–{profile.fatTargetMax}g
                </span>
              </div>
            </div>

            {/* Quick Fuel Chips */}
            <div className="flex flex-wrap gap-2 mt-4">
              {quickProteinFood && (
                <button type="button" className="fl-chip" onClick={handleQuickProteinChip}>
                  <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
                  +1 {quickProteinFood.name} ({quickProteinFood.protein}g P)
                </button>
              )}
              {breakfastTemplate && (
                <button type="button" className="fl-chip" onClick={handleRepeatBreakfastTemplate}>
                  {breakfastTemplate.name}
                </button>
              )}
              <button
                type="button"
                className="fl-chip"
                onClick={() => {
                  setFormError('');
                  setMealModalOpen(true);
                }}
              >
                Log food
              </button>
            </div>

            {/* Hairline Meals List or Dashed Empty State */}
            {todayFoodLogs.length > 0 ? (
              <ul className="mt-4 border-t border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                {todayFoodLogs.slice(-4).map((item) => (
                  <li
                    key={item.id}
                    className="grid grid-cols-[78px_minmax(0,1fr)_auto] gap-2.5 items-center py-2.5"
                  >
                    <span className="text-[10.5px] tracking-[0.1em] uppercase text-[var(--text-muted)] truncate">
                      {item.mealCategory.split(' ')[0]}
                    </span>
                    <span className="text-[13px] text-[var(--text-primary)] truncate">
                      {item.foodName}
                    </span>
                    <span className="text-[11.5px] text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                      {Math.round(item.protein)} g · {Math.round(item.calories)} kcal
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] p-4 space-y-2.5 text-[13px] text-[var(--text-secondary)]">
                <p>Nothing logged today yet. Log a meal or apply a template to move the protein bar.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setFormError('');
                    setMealModalOpen(true);
                  }}
                >
                  Add first food
                </Button>
              </div>
            )}
          </div>

          <div className="pt-3 mt-2">
            <Link
              href="/nutrition"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              All meals &amp; food affordability <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>

        {/* Recomp Trajectory SVG Chart Card */}
        <Card className="dashboard-panel xl:col-span-7 p-5 sm:p-5.5">
          <RecompTrajectoryChart
            profile={profile}
            bodyMeasurements={bodyMeasurements}
            workoutSessions={workoutSessions}
            personalRecords={personalRecords}
            latestPhoto={latestPhoto}
            todayISO={todayISO}
          />
        </Card>
      </div>

      {/* Row 3: Weekly Split Progress (8 cols) + Trail Notes Recovery Check-In (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4.5">
        {/* Weekly Split Progress */}
        <Card className="dashboard-panel xl:col-span-8 p-5 sm:p-5.5">
          <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
            <div>
              <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em]">
                Weekly split
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Completed working sets vs prescribed · this week
              </p>
            </div>
            <span className="fl-pill fl-pill-lime tabular-nums">
              <span className="fl-dot" />
              {weekStats.adherencePct}% adherence
            </span>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {weekStats.splitBreakdown.map((day) => {
              const target = day.prescribedSets;
              const pct =
                target > 0
                  ? Math.min(100, Math.round((day.completedSets / target) * 100))
                  : day.isDone
                  ? 100
                  : 0;
              const gap = Math.max(0, target - day.completedSets);
              const statusText = day.isDone || (target > 0 && gap === 0)
                ? 'Target met'
                : !day.isCompulsory
                ? 'Optional'
                : day.completedSets > 0
                ? `${gap} sets left`
                : 'Scheduled';
              const isMet = day.isDone || (target > 0 && gap === 0);

              return (
                <div
                  key={day.id}
                  className="grid grid-cols-[110px_minmax(0,1fr)_72px] sm:grid-cols-[160px_minmax(0,1fr)_76px_112px] gap-3 sm:gap-4 items-center py-3"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium truncate">{day.title}</div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">{day.dayLabel}</div>
                  </div>
                  <ProgressBar
                    value={pct}
                    max={100}
                    indicatorClassName={
                      !isMet && day.isCompulsory && day.completedSets === 0
                        ? 'bg-[var(--accent-ember)]/80'
                        : undefined
                    }
                  />
                  <span className="text-[11.5px] text-[var(--text-secondary)] text-right tabular-nums whitespace-nowrap">
                    {target > 0 ? `${day.completedSets} / ${target}` : day.isDone ? 'Done' : 'Recovery'}
                  </span>
                  <span
                    className={cn(
                      'col-span-3 sm:col-span-1 inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap',
                      isMet
                        ? 'text-[var(--accent)]'
                        : day.isCompulsory && day.completedSets === 0
                        ? 'text-[var(--accent-ember)]'
                        : 'text-[var(--text-secondary)]'
                    )}
                  >
                    <span
                      className={cn(
                        'fl-dot',
                        !isMet && day.isCompulsory && day.completedSets === 0 && 'fl-dot-ember'
                      )}
                    />
                    {statusText}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Trail Notes — Quick 1-5 Recovery Check-in */}
        <Card className="dashboard-panel xl:col-span-4 p-5 sm:p-5.5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em]">
                Trail notes
              </h2>
              <Link
                href="/recovery"
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-[0.1em] uppercase text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
              >
                Full check-in <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[13px] text-[var(--text-secondary)]">Sleep quality</span>
                <div className="flex gap-1.5" role="group" aria-label="Sleep quality 1 to 5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      className="fl-scale-btn"
                      aria-pressed={effectiveSleepQuality === val}
                      onClick={() => setTrailDraft((d) => ({ ...d, sleepQuality: val }))}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[13px] text-[var(--text-secondary)]">Soreness</span>
                <div className="flex gap-1.5" role="group" aria-label="Soreness 1 to 5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      className="fl-scale-btn"
                      aria-pressed={effectiveSoreness === val}
                      onClick={() => setTrailDraft((d) => ({ ...d, muscleSoreness: val }))}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[13px] text-[var(--text-secondary)]">Fatigue</span>
                <div className="flex gap-1.5" role="group" aria-label="Fatigue 1 to 5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      className="fl-scale-btn"
                      aria-pressed={effectiveFatigue === val}
                      onClick={() => setTrailDraft((d) => ({ ...d, fatigueLevel: val }))}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 mt-4">
              <Label htmlFor="trail-note-input" className="micro mb-1">
                Daily note
              </Label>
              <Input
                id="trail-note-input"
                type="text"
                maxLength={120}
                placeholder="Shoulders felt strong, slight forearm pump"
                value={effectiveNotes}
                onChange={(e) => setTrailDraft((d) => ({ ...d, notes: e.target.value }))}
              />
              <Button variant="outline" className="w-full" onClick={handleSaveTrailCheckIn}>
                Save check-in
              </Button>
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-muted)] mt-3">
            {todayRecovery
              ? `Saved today · sleep ${todayRecovery.sleepQuality}/5 · soreness ${todayRecovery.muscleSoreness}/5 · fatigue ${todayRecovery.fatigueLevel}/5`
              : 'Not logged yet today — scales are 1 (low) to 5 (high).'}
          </p>
        </Card>
      </div>

      {/* Row 4: Body Composition + Daily Habits + Smart Assistant */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
        {/* Body Composition */}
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
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] text-[var(--text-muted)]">Weight</div>
                <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                  {currentWeight} kg
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                  <span>Start: {profile.startingWeightKg} kg</span>
                  <span className={weightDelta <= 0 ? 'text-[var(--accent)]' : 'text-[var(--accent-ember)]'}>
                    ({weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg)
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] text-[var(--text-muted)]">Waist</div>
                <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                  {currentWaist}&quot;
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                  <span>Start: {profile.startingWaistIn}&quot;</span>
                  <span className={waistDelta <= 0 ? 'text-[var(--accent)]' : 'text-rose-400'}>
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

        {/* Daily Habits */}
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

        {/* Weekly Overview Stats */}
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
                <div className="font-display text-xl font-bold tabular-nums">
                  {weekStats.completedGymSessions}{' '}
                  <span className="font-sans text-xs font-normal text-[var(--text-muted)]">
                    / {weekStats.compulsoryCount}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {weekStats.remainingSessions} remaining
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Avg Daily Protein</div>
                <div className="font-display text-xl font-bold tabular-nums">
                  {weekStats.avgProtein}g
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Target {profile.proteinTargetMin}–{profile.proteinTargetMax}g
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Avg Sleep (7d)</div>
                <div className="font-display text-xl font-bold tabular-nums">
                  {weekStats.avgSleep !== null ? `${weekStats.avgSleep}h` : '—'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Goal {profile.sleepTargetHours}h
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">Weekly Weight Trend</div>
                <div className="font-display text-xl font-bold tabular-nums flex items-center gap-1">
                  {weekStats.weeklyWeightTrend !== null ? (
                    <>
                      {weekStats.weeklyWeightTrend <= 0 ? (
                        <TrendingDown className="h-4 w-4 text-[var(--accent)]" />
                      ) : (
                        <TrendingUp className="h-4 w-4 text-[var(--accent-ember)]" />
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
              <option value="5">5 — Deep &amp; Restorative</option>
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
              <div className="text-lg font-bold">
                {weekStats.completedGymSessions} / {weekStats.compulsoryCount}
              </div>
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

      {/* Subtle Toast Banner */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 bottom-20 lg:bottom-6 -translate-x-1/2 z-50 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-muted)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] shadow-2xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
