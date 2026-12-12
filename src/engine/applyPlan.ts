import { EXERCISE_CATALOG } from '@/engine/exerciseCatalog';
import {
  FitnessPlanVersion,
  OnboardingAnswers,
} from '@/engine/types';
import {
  BodyMeasurement,
  DayOfWeek,
  Exercise,
  MealTemplate,
  MuscleGroup,
  UserGoal,
  UserProfile,
  WorkoutDay,
} from '@/types/fitness';
import { DEFAULT_USER_PROFILE } from '@/data/seed';

export function catalogToAppExercises(): Exercise[] {
  return EXERCISE_CATALOG.map((ex) => ({
    id: ex.id,
    name: ex.name,
    primaryMuscle: ex.primaryMuscle as MuscleGroup,
    secondaryMuscles: ex.secondaryMuscles as MuscleGroup[],
    category: ex.category,
    equipment: ex.equipmentLabel,
    defaultRestSeconds: ex.defaultRestSeconds,
    illustrationKey: ex.illustrationKey,
    formCues: ex.formCues,
  }));
}

export function planToUserProfile(
  answers: OnboardingAnswers,
  plan: FitnessPlanVersion,
  existing?: UserProfile,
  todayISO?: string
): UserProfile {
  const base = existing ?? DEFAULT_USER_PROFILE;
  const weight = answers.weightKg ?? base.startingWeightKg;
  const waist = answers.waistIn ?? 0;

  const sleepLabelMap: Record<OnboardingAnswers['sleepBracket'], string> = {
    under_5: '< 5 hours',
    '5_to_6': '5–6 hours',
    '6_to_7': '6–7 hours',
    '7_to_8': '7–8 hours',
    '8_plus': '8+ hours',
    not_sure: 'Not sure',
  };

  const sexLabel =
    answers.sexForCalculation === 'male'
      ? 'Male'
      : answers.sexForCalculation === 'female'
      ? 'Female'
      : 'Other';

  const expLabel =
    answers.experienceLevel === 'advanced'
      ? 'Advanced'
      : answers.experienceLevel === 'intermediate'
      ? 'Intermediate'
      : 'Beginner';

  const priorities =
    answers.priorityMuscles && answers.priorityMuscles.length > 0
      ? answers.priorityMuscles.map((p) => `Develop ${p.replace('_', ' ')}`)
      : ['Overall balanced fitness & consistency'];

  return {
    ...base,
    id: plan.userId,
    name: answers.displayName?.trim() || base.name,
    age: answers.age ?? base.age,
    ageNote: answers.age ? `${answers.age} years` : 'Not provided',
    sex: sexLabel,
    heightCm: answers.heightCm ?? base.heightCm,
    startingWeightKg: weight,
    startingWaistIn: waist > 0 ? waist : base.startingWaistIn,
    experience: expLabel,
    primaryGoal: plan.goalStrategy,
    physiqueGoal: answers.physiquePreference.replace('_', ' '),
    trainingLocation: answers.trainingLocation.replace('_', ' '),
    trainingFrequencyDays: plan.trainingDaysCount,
    optionalSixthDay: plan.optionalActivityDay ? 'Optional light activity' : 'Complete rest',
    workoutDurationMin: Math.max(20, answers.sessionDurationMinutes - 10),
    workoutDurationMax: Math.min(120, answers.sessionDurationMinutes + 15),
    workoutTiming: answers.preferredWorkoutTime || 'Flexible',
    sleepBaselineHours: sleepLabelMap[answers.sleepBracket],
    dietType: answers.dietaryPattern.replace('_', '-'),
    foodBudget: answers.foodBudget,
    eggsPerDay:
      answers.eggsAvailable === true
        ? 'Eggs included'
        : answers.eggsAvailable === 'occasionally'
        ? 'Eggs occasionally'
        : 'No eggs',
    chickenFrequency: answers.chickenOrMeatFrequency ?? 'never',
    supplementsPreference:
      answers.supplementPreference === 'food_only'
        ? 'Food-based nutrition; no supplements'
        : answers.supplementPreference === 'open_to_supplements'
        ? 'Open to supplements if useful'
        : 'Currently using supplements',
    physiquePriorities: priorities,
    calorieTargetMin: plan.nutrition.calorieTargetMin,
    calorieTargetMax: plan.nutrition.calorieTargetMax,
    proteinTargetMin: plan.nutrition.proteinTargetMin,
    proteinTargetMax: plan.nutrition.proteinTargetMax,
    fatTargetMin: plan.nutrition.fatTargetMin,
    fatTargetMax: plan.nutrition.fatTargetMax,
    carbsTargetMin: plan.nutrition.carbsTargetMin,
    carbsTargetMax: plan.nutrition.carbsTargetMax,
    waterTargetLiters: Math.round(((plan.nutrition.waterTargetLitersMin + plan.nutrition.waterTargetLitersMax) / 2) * 10) / 10,
    sleepTargetHours: Math.round(((plan.recoveryPlan.sleepTargetHoursMin + plan.recoveryPlan.sleepTargetHoursMax) / 2) * 10) / 10,
    dailyWalkingTargetMin: plan.cardioPlan.baselineWalkingMin,
    programmeStartDate: existing?.programmeStartDate || todayISO || new Date().toISOString().slice(0, 10),
    onboardingEnabled: plan.onboardingRamp.needed,
    onboardingWeek1WeightPct: plan.onboardingRamp.weeks[0]?.weightReferencePct ?? 75,
    onboardingWeek1SetReduction: plan.onboardingRamp.weeks[0]?.setReduction ?? 1,
    onboardingCompleted: true,
    photoStorageConsent: answers.photoStorageConsent ?? false,
    updatedAt: new Date().toISOString(),
  };
}

export function planToWorkoutDays(plan: FitnessPlanVersion): WorkoutDay[] {
  const dayNumMap: Record<DayOfWeek, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };

  return plan.weeklySchedule.map((day) => {
    const workoutDayId = `day-${day.dayOfWeek}`;
    return {
      id: workoutDayId,
      dayOfWeek: day.dayOfWeek,
      dayNumber: dayNumMap[day.dayOfWeek],
      title: day.title,
      focus: day.focus,
      targetMuscles: day.targetMuscles as MuscleGroup[],
      isCompulsory: day.isCompulsory,
      isRestDay: day.type === 'rest',
      isActiveRecovery: day.type === 'active_recovery',
      estimatedDurationMin: day.estimatedDurationMin,
      cardioPrescription: day.cardioPrescription,
      mobilityPrescription: day.mobilityPrescription,
      exercises: day.exercises.map((ex, idx) => ({
        id: `wpe-${day.dayOfWeek}-${idx + 1}-${ex.exerciseId}`,
        workoutDayId,
        exerciseId: ex.exerciseId,
        orderIndex: idx + 1,
        prescribedSets: ex.sets,
        repRangeMin: ex.repRangeMin,
        repRangeMax: ex.repRangeMax,
        isTimeBased: ex.isTimeBased,
        restSeconds: ex.restSeconds,
        notes: ex.rirTarget ? `Target effort: ${ex.rirTarget}` : undefined,
      })),
    };
  });
}

export function planToMealTemplates(plan: FitnessPlanVersion): MealTemplate[] {
  return plan.nutrition.mealSuggestions.map((m, idx) => ({
    id: `tpl-plan-v${plan.versionNumber}-${idx + 1}`,
    name: m.title,
    mealCategory: m.mealCategory,
    description: m.description,
    isDefault: true,
    isFavorite: true,
    items: m.items,
  }));
}

export function planToGoals(answers: OnboardingAnswers, plan: FitnessPlanVersion): UserGoal[] {
  const goals: UserGoal[] = [
    {
      id: 'goal-primary',
      title: plan.goalStrategy,
      category: 'physique',
      targetValue: `${plan.trainingSplitName} · ${plan.trainingDaysCount} days/week`,
      phaseWeeks: 'Weeks 1–12',
      completed: false,
    },
    {
      id: 'goal-protein',
      title: `Reach ${plan.nutrition.proteinTargetMin}–${plan.nutrition.proteinTargetMax}g daily protein`,
      category: 'nutrition',
      targetValue: `${answers.dietaryPattern.replace('_', ' ')} · ${answers.foodBudget} budget`,
      phaseWeeks: 'Weeks 1–12',
      completed: false,
    },
    {
      id: 'goal-sleep',
      title: `Build sleep consistency toward ${plan.recoveryPlan.sleepTargetHoursMin}–${plan.recoveryPlan.sleepTargetHoursMax} hours`,
      category: 'recovery',
      phaseWeeks: 'Weeks 1–12',
      completed: false,
    },
  ];
  for (const m of answers.priorityMuscles || []) {
    goals.push({
      id: `goal-muscle-${m}`,
      title: `Prioritize ${m.replace('_', ' ')} progression`,
      category: 'strength',
      phaseWeeks: 'Weeks 1–12',
      completed: false,
    });
  }
  return goals;
}

export function createInitialMeasurementFromAnswers(
  answers: OnboardingAnswers,
  todayISO: string
): BodyMeasurement | null {
  if (!answers.weightKg) return null;
  return {
    id: `bm-onboarding-${Date.now()}`,
    date: todayISO,
    weightKg: answers.weightKg,
    waistIn: answers.waistIn ?? undefined,
    notes: 'Initial onboarding measurement.',
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };
}
