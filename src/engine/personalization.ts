import { EXERCISE_CATALOG, CatalogExercise } from './exerciseCatalog';
import {
  ActivityLevelOption,
  EquipmentKey,
  FitnessPlanVersion,
  GeneratedDaySchedule,
  GeneratedExercisePrescription,
  GeneratedMealSuggestion,
  InjuryTag,
  OnboardingAnswers,
  PlanAdjustmentHistoryEntry,
  UserFitnessProfile,
  UserPlanPreferences,
} from './types';

export const EXAMPLE_ONBOARDING_ANSWERS: OnboardingAnswers = {
  schemaVersion: 1,
  answeredAt: '2026-01-01T00:00:00.000Z',
  displayName: 'Example Athlete (Profile Fixture)',
  age: 22,
  sexForCalculation: 'male',
  heightCm: 163,
  weightKg: 67,
  waistIn: 32,
  primaryGoal: 'body_recomposition',
  secondaryGoals: ['muscle_building'],
  physiquePreference: 'lean_athletic',
  priorityMuscles: ['chest', 'shoulders', 'back'],
  weakAreaNote: 'Chest and shoulders feel weaker in pushing movements; want to gradually reduce belly fat.',
  experienceLevel: 'intermediate',
  currentlyExercising: false,
  currentSessionsPerWeek: 0,
  recentBreakWeeks: 4,
  previousSplit: 'PPL and individual muscle groups under gym guidance',
  trainingLocation: 'commercial_gym',
  availableEquipment: ['bodyweight', 'machines', 'cables', 'dumbbells', 'barbell_rack', 'pullup_bar', 'bench', 'cardio_machines'],
  realisticDaysPerWeek: 5,
  optionalExtraActivityDay: true,
  sessionDurationMinutes: 65,
  preferredWorkoutTime: '20:00',
  injuries: ['none'],
  activityLevel: 'lightly_active',
  dailyWalkingHabitMinutes: 20,
  sleepBracket: '6_to_7',
  highWorkStress: false,
  dietaryPattern: 'non_vegetarian',
  foodBudget: 'tight',
  eggsAvailable: true,
  chickenOrMeatFrequency: 'weekly',
  supplementPreference: 'food_only',
  mealsPerDay: 5,
  photoStorageConsent: true,
};

export function inferEquipmentFromLocation(answers: OnboardingAnswers): EquipmentKey[] {
  if (answers.availableEquipment && answers.availableEquipment.length > 0) {
    return Array.from(new Set<EquipmentKey>(['bodyweight', ...answers.availableEquipment]));
  }
  switch (answers.trainingLocation) {
    case 'commercial_gym':
      return ['bodyweight', 'machines', 'cables', 'dumbbells', 'barbell_rack', 'pullup_bar', 'bench', 'cardio_machines'];
    case 'home_gym':
      return ['bodyweight', 'dumbbells', 'bench', 'pullup_bar', 'resistance_bands'];
    case 'outdoor_calisthenics':
      return ['bodyweight', 'pullup_bar', 'resistance_bands'];
    case 'mixed':
      return ['bodyweight', 'dumbbells', 'resistance_bands', 'pullup_bar'];
    case 'home_bodyweight':
    default:
      return ['bodyweight'];
  }
}

export function validateAndClassifyInputs(
  answers: OnboardingAnswers,
  userId = 'user-local'
): {
  profile: UserFitnessProfile;
  warnings: string[];
  missingCritical: string[];
} {
  const warnings: string[] = [];
  const missingCritical: string[] = [];

  if (!answers.weightKg || answers.weightKg < 30 || answers.weightKg > 250) {
    missingCritical.push('Current body weight (kg) is missing or outside standard range.');
  }
  if (!answers.heightCm || answers.heightCm < 100 || answers.heightCm > 240) {
    warnings.push('Height was not provided; BMR energy equation cannot be computed accurately.');
  }
  if (!answers.age || answers.age < 13 || answers.age > 100) {
    warnings.push('Age was not provided; calorie estimates use conservative defaults.');
  }

  const now = new Date().toISOString();
  const equipment = inferEquipmentFromLocation(answers);

  const profile: UserFitnessProfile = {
    userId,
    age: {
      value: answers.age ?? null,
      provenance: answers.age ? 'user_reported' : 'unknown',
    },
    sexForCalculation: {
      value: answers.sexForCalculation,
      provenance: answers.sexForCalculation === 'prefer_not_to_say' ? 'unknown' : 'user_reported',
    },
    heightCm: {
      value: answers.heightCm ?? null,
      provenance: answers.heightCm ? 'user_reported' : 'unknown',
    },
    currentWeightKg: {
      value: answers.weightKg ?? null,
      provenance: answers.weightKg ? 'user_reported' : 'unknown',
    },
    waistIn: {
      value: answers.waistIn ?? null,
      provenance: answers.waistIn ? 'user_reported' : 'unknown',
    },
    experienceLevel: {
      value: answers.experienceLevel,
      provenance: answers.experienceLevel === 'unsure' ? 'unknown' : 'user_reported',
    },
    recentBreakWeeks: {
      value: answers.recentBreakWeeks ?? 0,
      provenance: answers.recentBreakWeeks !== undefined ? 'user_reported' : 'unknown',
    },
    injuriesOrLimitations: {
      value: answers.injuries?.length ? answers.injuries : ['none'],
      provenance: 'user_reported',
    },
    injuryDetails: answers.injuryDetails,
    activityLevel: {
      value: answers.activityLevel,
      provenance: 'user_estimated',
    },
    sleepBracket: {
      value: answers.sleepBracket,
      provenance: answers.sleepBracket === 'not_sure' ? 'unknown' : 'user_estimated',
    },
    dietaryPattern: {
      value: answers.dietaryPattern,
      provenance: 'user_reported',
    },
    foodBudget: {
      value: answers.foodBudget,
      provenance: answers.foodBudget === 'not_sure' ? 'unknown' : 'user_reported',
    },
    supplementPreference: {
      value: answers.supplementPreference,
      provenance: 'user_reported',
    },
    trainingLocation: {
      value: answers.trainingLocation,
      provenance: 'user_reported',
    },
    equipment: {
      value: equipment,
      provenance: answers.availableEquipment?.length ? 'user_reported' : 'system_recommended',
    },
    preferredDays: {
      value: Math.min(7, Math.max(1, answers.realisticDaysPerWeek || 3)),
      provenance: 'user_reported',
    },
    sessionDurationMinutes: {
      value: Math.min(120, Math.max(20, answers.sessionDurationMinutes || 60)),
      provenance: 'user_reported',
    },
    preferredWorkoutTime: {
      value: answers.preferredWorkoutTime || '18:00',
      provenance: 'user_reported',
    },
    primaryGoal: {
      value: answers.primaryGoal,
      provenance: 'user_reported',
    },
    secondaryGoals: {
      value: answers.secondaryGoals || [],
      provenance: 'user_reported',
    },
    physiquePreference: {
      value: answers.physiquePreference,
      provenance: 'user_reported',
    },
    priorityMuscles: {
      value: answers.priorityMuscles?.length ? answers.priorityMuscles : ['balanced'],
      provenance: 'user_reported',
    },
    onboardingCompletedAt: answers.answeredAt || now,
    updatedAt: now,
  };

  return { profile, warnings, missingCritical };
}

function isExerciseAllowed(
  ex: CatalogExercise,
  equipment: Set<EquipmentKey>,
  injuries: Set<InjuryTag>
): boolean {
  const hasEquipment = ex.requiredEquipment.every((req) => equipment.has(req));
  if (!hasEquipment) return false;
  const hasConflict = ex.cautionInjuries.some((inj) => injuries.has(inj));
  return !hasConflict;
}

function pickBestExercise(
  candidateIds: string[],
  equipment: Set<EquipmentKey>,
  injuries: Set<InjuryTag>,
  fallbackMuscle?: CatalogExercise['primaryMuscle']
): CatalogExercise | null {
  for (const id of candidateIds) {
    const found = EXERCISE_CATALOG.find((e) => e.id === id);
    if (found && isExerciseAllowed(found, equipment, injuries)) return found;
  }
  if (fallbackMuscle) {
    const safeMatch = EXERCISE_CATALOG.find(
      (e) => e.primaryMuscle === fallbackMuscle && isExerciseAllowed(e, equipment, injuries)
    );
    if (safeMatch) return safeMatch;
  }
  return null;
}

function makePrescription(
  ex: CatalogExercise,
  sets: number,
  repMin: number,
  repMax: number,
  rirTarget: string,
  equipment: Set<EquipmentKey>,
  injuries: Set<InjuryTag>,
  isTimeBased = false
): GeneratedExercisePrescription {
  const safeSubs = ex.substitutes.filter((subId) => {
    const sub = EXERCISE_CATALOG.find((e) => e.id === subId);
    return sub ? isExerciseAllowed(sub, equipment, injuries) : false;
  });

  return {
    exerciseId: ex.id,
    name: ex.name,
    primaryMuscle: ex.primaryMuscle,
    secondaryMuscles: ex.secondaryMuscles,
    category: ex.category,
    equipment: ex.equipmentLabel,
    sets,
    repRangeMin: repMin,
    repRangeMax: repMax,
    isTimeBased,
    restSeconds: ex.defaultRestSeconds,
    rirTarget,
    substitutes: safeSubs,
    formCues: ex.formCues,
  };
}

function computeNutritionEstimates(answers: OnboardingAnswers): FitnessPlanVersion['nutrition'] {
  const weight = answers.weightKg ?? 65;
  const height = answers.heightCm ?? null;
  const age = answers.age ?? null;

  let bmrEstimateKcal: number | null = null;
  let tdeeEstimateKcal: number | null = null;
  let formulaUsed = 'Conservative provisional estimate (height or age omitted)';

  if (height && age) {
    // Mifflin-St Jeor equation
    const base = 10 * weight + 6.25 * height - 5 * age;
    const sexConstant =
      answers.sexForCalculation === 'male'
        ? 5
        : answers.sexForCalculation === 'female'
        ? -161
        : -78; // neutral midpoint
    bmrEstimateKcal = Math.round(base + sexConstant);

    const activityMultiplierMap: Record<ActivityLevelOption, number> = {
      mostly_sedentary: 1.28,
      lightly_active: 1.44,
      moderately_active: 1.58,
      highly_active: 1.72,
    };
    const mult = activityMultiplierMap[answers.activityLevel] ?? 1.4;
    tdeeEstimateKcal = Math.round(bmrEstimateKcal * mult);
    formulaUsed = `Mifflin-St Jeor BMR (${bmrEstimateKcal} kcal) × ${mult} (${answers.activityLevel.replace('_', ' ')})`;
  }

  const baseMaintenance = tdeeEstimateKcal ?? Math.round(weight * 32);

  let calorieMin: number;
  let calorieMax: number;
  if (answers.primaryGoal === 'fat_loss') {
    calorieMin = Math.max(1450, Math.round((baseMaintenance - 420) / 50) * 50);
    calorieMax = Math.max(1550, Math.round((baseMaintenance - 270) / 50) * 50);
  } else if (answers.primaryGoal === 'body_recomposition') {
    calorieMin = Math.max(1600, Math.round((baseMaintenance - 120) / 50) * 50);
    calorieMax = Math.max(1700, Math.round((baseMaintenance + 30) / 50) * 50);
  } else if (answers.primaryGoal === 'muscle_building') {
    calorieMin = Math.round((baseMaintenance + 120) / 50) * 50;
    calorieMax = Math.round((baseMaintenance + 270) / 50) * 50;
  } else {
    calorieMin = Math.round((baseMaintenance - 80) / 50) * 50;
    calorieMax = Math.round((baseMaintenance + 80) / 50) * 50;
  }

  // Protein calculation (1.6 - 2.2 g/kg, practical budget/diet scaling)
  const lowBudgetOrVegan =
    answers.foodBudget === 'tight' || answers.dietaryPattern === 'vegan' || answers.dietaryPattern === 'vegetarian';
  const proteinLowMult = lowBudgetOrVegan ? 1.75 : 1.8;
  const proteinHighMult = lowBudgetOrVegan ? 2.0 : 2.15;
  const proteinMin = Math.round((weight * proteinLowMult) / 5) * 5;
  const proteinMax = Math.max(proteinMin + 10, Math.round((weight * proteinHighMult) / 5) * 5);

  const fatMin = Math.max(45, Math.round((weight * 0.8) / 5) * 5);
  const fatMax = Math.max(fatMin + 15, Math.round((weight * 1.05) / 5) * 5);

  const avgCal = (calorieMin + calorieMax) / 2;
  const avgProCal = ((proteinMin + proteinMax) / 2) * 4;
  const avgFatCal = ((fatMin + fatMax) / 2) * 9;
  const carbsBase = Math.max(120, Math.round((avgCal - avgProCal - avgFatCal) / 4));
  const carbsMin = Math.round((carbsBase - 20) / 5) * 5;
  const carbsMax = Math.round((carbsBase + 20) / 5) * 5;

  const waterMin = Math.max(2.0, Math.round(weight * 0.036 * 10) / 10);
  const waterMax = Math.max(waterMin + 0.5, Math.round(weight * 0.044 * 10) / 10);

  // Dietary pattern & budget guidance + meal suggestions (NEVER leak chicken/eggs into vegetarian/vegan!)
  const affordableFoodGuidance: string[] = [];
  const mealSuggestions: GeneratedMealSuggestion[] = [];

  if (answers.dietaryPattern === 'vegan') {
    affordableFoodGuidance.push(
      'Primary affordable plant proteins: Soy chunks (dry 50g = 26g protein), Sattu, Roasted Chana, Moong/Masoor/Toor Dal, Kabuli Chana, Rajma, Peanuts & Sprouts.',
      'Pair dals/legumes with roti or rice across the day for complete amino acid coverage; no animal products or supplements required.'
    );
    mealSuggestions.push(
      {
        mealCategory: 'Breakfast',
        title: 'Plant Protein Oats & Banana',
        description: 'Rolled oats, peanut butter, banana & sattu drink.',
        items: [
          { foodId: 'food-oats-raw', quantity: 1 },
          { foodId: 'food-peanut-butter', quantity: 1 },
          { foodId: 'food-banana', quantity: 1 },
          { foodId: 'food-sattu', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Lunch',
        title: 'Dal, Roti, Chickpeas & Sabzi',
        description: 'Whole wheat rotis, dal, boiled kabuli chana & vegetables.',
        items: [
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-toor-dal-cooked', quantity: 1 },
          { foodId: 'food-chickpeas-boiled', quantity: 1 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Post-workout / Dinner',
        title: 'Soy Chunks & Rice/Roti Recovery Meal',
        description: '50g dry soy chunks, rotis & mixed vegetables.',
        items: [
          { foodId: 'food-soy-chunks-dry', quantity: 1 },
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
        ],
      }
    );
  } else if (answers.dietaryPattern === 'vegetarian') {
    affordableFoodGuidance.push(
      'Vegetarian food-first protein staples: Soy chunks (50g dry = 26g protein), Paneer, Curd/Dahi, Toned Milk, Sattu, Roasted Chana, Moong/Toor/Masoor Dal, and Sprouts.',
      'Zero meat, fish, or eggs included. Combine soy chunks, dairy (curd/milk/paneer), and legumes to hit protein affordably.'
    );
    mealSuggestions.push(
      {
        mealCategory: 'Breakfast',
        title: 'Vegetarian Protein Breakfast',
        description: 'Rolled oats, 250ml toned milk, besan chilla & banana.',
        items: [
          { foodId: 'food-oats-raw', quantity: 1 },
          { foodId: 'food-toned-milk', quantity: 1 },
          { foodId: 'food-besan-chilla', quantity: 1 },
          { foodId: 'food-banana', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Lunch',
        title: 'Balanced Dal, Curd & Roti Lunch',
        description: '3 rotis, 1 bowl dal, 200g curd & vegetables.',
        items: [
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-toor-dal-cooked', quantity: 1 },
          { foodId: 'food-curd', quantity: 2 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Evening Snack',
        title: 'Roasted Chana / Sattu Snack',
        description: '50g roasted chana + seasonal fruit.',
        items: [
          { foodId: 'food-roasted-chana', quantity: 1 },
          { foodId: 'food-seasonal-fruit', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Post-workout / Dinner',
        title: 'Soy Chunks & Paneer/Curd Dinner',
        description: '50g dry soy chunks, 3 rotis, sabzi & 100g curd.',
        items: [
          { foodId: 'food-soy-chunks-dry', quantity: 1 },
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
          { foodId: 'food-curd', quantity: 1 },
        ],
      }
    );
  } else if (answers.dietaryPattern === 'eggetarian') {
    affordableFoodGuidance.push(
      'Eggetarian affordable staples: Whole eggs, egg whites, soy chunks, toned milk, curd, paneer, sattu, roasted chana & dals (no meat/fish).'
    );
    mealSuggestions.push(
      {
        mealCategory: 'Breakfast',
        title: 'Eggs, Milk & Bread/Poha Breakfast',
        description: '3 whole eggs, 250ml milk, bread & banana.',
        items: [
          { foodId: 'food-whole-egg', quantity: 3 },
          { foodId: 'food-toned-milk', quantity: 1 },
          { foodId: 'food-bread', quantity: 1 },
          { foodId: 'food-banana', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Lunch',
        title: 'Dal, Curd & Roti Lunch',
        description: '3 rotis, dal, 200g curd & sabzi.',
        items: [
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-toor-dal-cooked', quantity: 1 },
          { foodId: 'food-curd', quantity: 2 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Post-workout / Dinner',
        title: 'Soy Chunks & Roti Dinner',
        description: '50g dry soy chunks, 3 rotis, vegetables & curd.',
        items: [
          { foodId: 'food-soy-chunks-dry', quantity: 1 },
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
          { foodId: 'food-curd', quantity: 1 },
        ],
      }
    );
  } else {
    // Non-vegetarian (budget & chicken frequency aware)
    affordableFoodGuidance.push(
      answers.eggsAvailable !== false
        ? 'Daily anchor: 3–4 whole eggs plus budget Indian staples (soy chunks, milk, curd, dal, sattu, roasted chana).'
        : 'Focus on soy chunks, dal, milk, curd, sattu, and budget meat/fish portions.',
      answers.chickenOrMeatFrequency === 'weekly' || answers.chickenOrMeatFrequency === 'rarely'
        ? 'Chicken/fish kept optional (~once a week or less) to stay within food budget; no whey or supplements needed.'
        : 'Include lean chicken/fish alongside affordable eggs, dals, soy chunks, and dairy.'
    );
    mealSuggestions.push(
      {
        mealCategory: 'Breakfast',
        title: 'High-Protein Egg & Milk Breakfast',
        description: '3 whole eggs, 250ml milk, bread/poha & 1 banana.',
        items: [
          { foodId: 'food-whole-egg', quantity: 3 },
          { foodId: 'food-toned-milk', quantity: 1 },
          { foodId: 'food-bread', quantity: 1 },
          { foodId: 'food-banana', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Lunch',
        title: 'Indian Balanced Lunch',
        description: '3 rotis, 1 bowl dal, 200g curd & mixed vegetables.',
        items: [
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-toor-dal-cooked', quantity: 1 },
          { foodId: 'food-curd', quantity: 2 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Evening Snack',
        title: 'Budget Protein Evening Snack',
        description: '50g roasted chana + seasonal fruit.',
        items: [
          { foodId: 'food-roasted-chana', quantity: 1 },
          { foodId: 'food-seasonal-fruit', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Pre-workout',
        title: 'Pre-Workout Fuel',
        description: '1 banana + 2 slices bread/poha.',
        items: [
          { foodId: 'food-banana', quantity: 1 },
          { foodId: 'food-bread', quantity: 1 },
        ],
      },
      {
        mealCategory: 'Post-workout / Dinner',
        title: 'Post-Workout Soy & Roti Dinner',
        description: '50g dry soy chunks, 3 rotis, vegetables & 100g curd.',
        items: [
          { foodId: 'food-soy-chunks-dry', quantity: 1 },
          { foodId: 'food-roti', quantity: 3 },
          { foodId: 'food-mixed-sabzi', quantity: 1 },
          { foodId: 'food-curd', quantity: 1 },
        ],
      }
    );
  }

  return {
    bmrEstimateKcal,
    tdeeEstimateKcal,
    formulaUsed,
    calorieTargetMin: calorieMin,
    calorieTargetMax: calorieMax,
    calorieStatus: 'estimate_to_be_validated',
    proteinTargetMin: proteinMin,
    proteinTargetMax: proteinMax,
    proteinRationale: `Set at ~${proteinLowMult}–${proteinHighMult} g/kg around ${weight} kg body weight for resistance training; treat as a practical target to build toward steadily.`,
    fatTargetMin: fatMin,
    fatTargetMax: fatMax,
    carbsTargetMin: carbsMin,
    carbsTargetMax: carbsMax,
    waterTargetLitersMin: waterMin,
    waterTargetLitersMax: waterMax,
    supplementPreference: answers.supplementPreference,
    affordableFoodGuidance,
    mealSuggestions,
  };
}

export function generatePersonalizedPlan(
  answers: OnboardingAnswers,
  options?: {
    userId?: string;
    versionNumber?: number;
    existingPreferences?: UserPlanPreferences;
  }
): FitnessPlanVersion {
  const userId = options?.userId ?? 'user-local';
  const versionNumber = options?.versionNumber ?? 1;
  const equipment = new Set<EquipmentKey>(inferEquipmentFromLocation(answers));
  const injuries = new Set<InjuryTag>(answers.injuries?.length ? answers.injuries : ['none']);

  const lowSleepOrHighStress =
    answers.sleepBracket === 'under_5' ||
    answers.sleepBracket === '5_to_6' ||
    Boolean(answers.highWorkStress);

  const isBeginner = answers.experienceLevel === 'beginner' || answers.experienceLevel === 'novice';
  const rirTarget = isBeginner || (answers.recentBreakWeeks ?? 0) >= 3 ? '2–3 RIR' : '1–3 RIR';

  // Safety checks & clarifying prompts
  const safetyNotices: string[] = [];
  const clarifyingQuestions: string[] = [];

  if (injuries.has('red_flag_symptoms')) {
    safetyNotices.push(
      'Red-flag symptom reported (e.g., chest pain, fainting, unexplained breathlessness, or severe pain): stop strenuous training and seek prompt medical assessment before following a structured exercise plan.'
    );
  }
  if (injuries.has('medical_condition') || injuries.has('pregnancy_postpartum')) {
    safetyNotices.push(
      'Medical or pregnancy/postpartum considerations reported: consult an appropriately qualified clinician before starting or increasing training intensity.'
    );
  }

  const jointInjuries = (['shoulder_pain', 'knee_pain', 'lower_back_pain', 'wrist_elbow_pain', 'neck_pain'] as InjuryTag[]).filter(
    (j) => injuries.has(j)
  );
  if (jointInjuries.length > 0) {
    safetyNotices.push(
      `Reported limitation(s): ${jointInjuries.map((j) => j.replace(/_/g, ' ')).join(', ')}. Aggravating movements have been excluded automatically. Persistent or sharp pain is not normal soreness — seek professional evaluation.`
    );
    clarifyingQuestions.push(
      'Which specific movements or ranges of motion provoke your reported discomfort?',
      'Have you received clearance or movement guidelines from a physiotherapist or clinician?'
    );
  }

  // Decide effective gym training days (Respecting recovery, sleep, stress, never 7 hard gym days)
  let plannedGymDays = Math.min(6, Math.max(1, answers.realisticDaysPerWeek || 3));
  let stressVolumeCapApplied = false;

  if (answers.realisticDaysPerWeek >= 7) {
    plannedGymDays = 5;
    safetyNotices.push(
      'Seven hard resistance sessions/week are not prescribed by default; capped at 5 resistance days plus active recovery and rest.'
    );
  }
  if (plannedGymDays >= 6 && (isBeginner || lowSleepOrHighStress || answers.sessionDurationMinutes < 45)) {
    plannedGymDays = lowSleepOrHighStress ? 4 : 5;
    stressVolumeCapApplied = true;
    safetyNotices.push(
      `Adjusted from 6 requested days to ${plannedGymDays} gym days/week so training volume remains recoverable alongside ${
        lowSleepOrHighStress ? 'short sleep / high stress' : 'your experience and session duration'
      }.`
    );
  }

  // Volume scaling factor based on experience, session time, and stress/sleep
  const baseSetsCompound = isBeginner ? 2 : lowSleepOrHighStress ? 2 : answers.sessionDurationMinutes >= 60 ? 3 : 2;
  const baseSetsIso = isBeginner ? 2 : lowSleepOrHighStress ? 2 : 2;
  const extraPrioritySets = !isBeginner && !lowSleepOrHighStress && answers.sessionDurationMinutes >= 60 ? 3 : 2;

  const priorities = new Set(answers.priorityMuscles || []);
  const emphasizesChestOrShoulders = priorities.has('chest') || priorities.has('shoulders');

  const addPrescribed = (
    list: GeneratedExercisePrescription[],
    candidateIds: string[],
    sets: number,
    repMin: number,
    repMax: number,
    fallbackMuscle?: CatalogExercise['primaryMuscle'],
    isTimeBased = false
  ) => {
    const ex = pickBestExercise(candidateIds, equipment, injuries, fallbackMuscle);
    if (!ex) return;
    if (list.some((item) => item.exerciseId === ex.id)) return;
    list.push(makePrescription(ex, sets, repMin, repMax, rirTarget, equipment, injuries, isTimeBased));
  };

  // Build weekly schedule based on split decision guide
  let trainingSplitName = '';
  const weeklySchedule: GeneratedDaySchedule[] = [];
  const durationPref = answers.sessionDurationMinutes || 60;

  if (plannedGymDays <= 3) {
    // 1-3 Days -> Full Body
    trainingSplitName = plannedGymDays <= 2 ? '2-Day Full Body' : '3-Day Full Body (Technique & Foundation)';
    const gymDays: ('monday' | 'wednesday' | 'friday')[] =
      plannedGymDays === 1
        ? ['monday']
        : plannedGymDays === 2
        ? ['monday', 'friday']
        : ['monday', 'wednesday', 'friday'];

    const allDays: GeneratedDaySchedule['dayOfWeek'][] = [
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
      'sunday',
    ];

    let fbIndex = 0;
    for (const dow of allDays) {
      if (gymDays.includes(dow as 'monday' | 'wednesday' | 'friday')) {
        fbIndex++;
        const exs: GeneratedExercisePrescription[] = [];
        if (fbIndex % 2 === 1) {
          addPrescribed(exs, ['ex-squat-hack-squat', 'ex-leg-press', 'ex-goblet-squat', 'ex-bw-squat', 'ex-step-up'], baseSetsCompound, 8, 12, 'Quads');
          addPrescribed(exs, ['ex-machine-chest-press', 'ex-flat-db-press', 'ex-floor-db-press', 'ex-pushups'], baseSetsCompound, 8, 12, 'Chest');
          addPrescribed(exs, ['ex-chest-supported-row', 'ex-seated-cable-row', 'ex-one-arm-db-row', 'ex-inverted-row'], baseSetsCompound, 8, 12, 'Back');
          addPrescribed(exs, ['ex-db-lateral-raise', 'ex-cable-lateral-raise', 'ex-band-lateral-raise', 'ex-bw-y-raise'], baseSetsIso, 12, 15, 'Side Delts');
          addPrescribed(exs, ['ex-plank', 'ex-reverse-crunch'], 2, 30, 60, 'Abs', true);
        } else {
          addPrescribed(exs, ['ex-romanian-deadlift', 'ex-lying-leg-curl', 'ex-hip-thrust', 'ex-glute-bridge'], baseSetsCompound, 8, 12, 'Hamstrings');
          addPrescribed(exs, ['ex-incline-db-press', 'ex-incline-machine-chest-press', 'ex-decline-pushups', 'ex-pushups'], baseSetsCompound, 8, 12, 'Upper Chest');
          addPrescribed(exs, ['ex-lat-pulldown', 'ex-pullups-assisted', 'ex-inverted-row', 'ex-bw-superman-pull'], baseSetsCompound, 8, 12, 'Lats');
          addPrescribed(exs, ['ex-ez-bar-curl', 'ex-db-curl', 'ex-towel-curl'], baseSetsIso, 10, 12, 'Biceps');
          addPrescribed(exs, ['ex-rope-triceps-pushdown', 'ex-overhead-db-triceps', 'ex-diamond-pushups'], baseSetsIso, 10, 12, 'Triceps');
        }
        weeklySchedule.push({
          dayOfWeek: dow,
          type: 'gym',
          isCompulsory: true,
          title: `Full Body ${String.fromCharCode(64 + fbIndex)}`,
          focus: 'Balanced full-body movement patterns with repeatable technique',
          targetMuscles: ['Quads', 'Hamstrings', 'Chest', 'Back', 'Shoulders', 'Abs'],
          estimatedDurationMin: Math.min(durationPref, 55),
          exercises: exs,
        });
      } else if (dow === 'saturday' && answers.optionalExtraActivityDay) {
        weeklySchedule.push({
          dayOfWeek: dow,
          type: 'active_recovery',
          isCompulsory: false,
          title: 'Optional Light Activity',
          focus: 'Low-impact walking & gentle mobility',
          targetMuscles: ['Cardio', 'Mobility'],
          estimatedDurationMin: 25,
          cardioPrescription: '20–30 minutes relaxed walking',
          mobilityPrescription: '5–10 minutes full-body mobility',
          exercises: [],
        });
      } else {
        weeklySchedule.push({
          dayOfWeek: dow,
          type: 'rest',
          isCompulsory: false,
          title: 'Rest & Walking Habit',
          focus: 'Muscular recovery and daily step baseline',
          targetMuscles: ['Mobility'],
          estimatedDurationMin: 20,
          cardioPrescription: 'Optional 15–25 minutes easy walking',
          exercises: [],
        });
      }
    }
  } else if (plannedGymDays === 4) {
    // 4 Days -> Upper / Lower
    trainingSplitName = '4-Day Upper / Lower';
    const buildUpper = (variant: 'A' | 'B'): GeneratedExercisePrescription[] => {
      const exs: GeneratedExercisePrescription[] = [];
      if (variant === 'A') {
        addPrescribed(exs, ['ex-machine-chest-press', 'ex-flat-db-press', 'ex-floor-db-press', 'ex-pushups'], baseSetsCompound, 8, 12, 'Chest');
        addPrescribed(exs, ['ex-chest-supported-row', 'ex-seated-cable-row', 'ex-one-arm-db-row', 'ex-inverted-row'], baseSetsCompound, 8, 12, 'Back');
        addPrescribed(exs, ['ex-seated-shoulder-press-machine', 'ex-db-shoulder-press', 'ex-pike-pushups', 'ex-db-lateral-raise', 'ex-bw-y-raise'], baseSetsIso, 8, 12, 'Shoulders');
        addPrescribed(exs, ['ex-lat-pulldown', 'ex-pullups-assisted', 'ex-bw-superman-pull'], baseSetsIso, 10, 12, 'Lats');
        addPrescribed(exs, ['ex-rope-triceps-pushdown', 'ex-overhead-db-triceps', 'ex-diamond-pushups'], baseSetsIso, 10, 12, 'Triceps');
        addPrescribed(exs, ['ex-ez-bar-curl', 'ex-db-curl', 'ex-towel-curl'], baseSetsIso, 10, 12, 'Biceps');
      } else {
        addPrescribed(exs, ['ex-incline-db-press', 'ex-incline-machine-chest-press', 'ex-decline-pushups', 'ex-pushups'], baseSetsCompound, 8, 12, 'Upper Chest');
        addPrescribed(exs, ['ex-lat-pulldown', 'ex-pullups-assisted', 'ex-inverted-row'], baseSetsCompound, 8, 12, 'Lats');
        addPrescribed(exs, ['ex-db-lateral-raise', 'ex-cable-lateral-raise', 'ex-band-lateral-raise', 'ex-bw-y-raise'], extraPrioritySets, 12, 15, 'Side Delts');
        addPrescribed(exs, ['ex-reverse-pec-deck', 'ex-face-pulls', 'ex-bw-rear-delt-fly'], baseSetsIso, 12, 15, 'Rear Delts');
        addPrescribed(exs, ['ex-seated-cable-row', 'ex-one-arm-db-row', 'ex-bw-superman-pull'], baseSetsIso, 10, 12, 'Back');
      }
      return exs;
    };

    const buildLower = (variant: 'A' | 'B'): GeneratedExercisePrescription[] => {
      const exs: GeneratedExercisePrescription[] = [];
      if (variant === 'A') {
        addPrescribed(exs, ['ex-squat-hack-squat', 'ex-leg-press', 'ex-goblet-squat', 'ex-bw-squat', 'ex-step-up'], baseSetsCompound, 8, 12, 'Quads');
        addPrescribed(exs, ['ex-romanian-deadlift', 'ex-lying-leg-curl', 'ex-single-leg-glute-bridge'], baseSetsCompound, 8, 12, 'Hamstrings');
        addPrescribed(exs, ['ex-leg-extension', 'ex-split-squat', 'ex-step-up'], baseSetsIso, 12, 15, 'Quads');
        addPrescribed(exs, ['ex-standing-calf-raise'], 3, 12, 15, 'Calves');
        addPrescribed(exs, ['ex-hanging-knee-raise', 'ex-reverse-crunch'], 2, 12, 15, 'Abs');
      } else {
        addPrescribed(exs, ['ex-romanian-deadlift', 'ex-hip-thrust', 'ex-glute-bridge'], baseSetsCompound, 8, 12, 'Glutes');
        addPrescribed(exs, ['ex-leg-press', 'ex-goblet-squat', 'ex-split-squat', 'ex-step-up'], baseSetsCompound, 10, 12, 'Quads');
        addPrescribed(exs, ['ex-leg-curl', 'ex-lying-leg-curl', 'ex-single-leg-glute-bridge'], baseSetsIso, 10, 15, 'Hamstrings');
        addPrescribed(exs, ['ex-plank'], 3, 30, 60, 'Abs', true);
      }
      return exs;
    };

    weeklySchedule.push(
      { dayOfWeek: 'monday', type: 'gym', isCompulsory: true, title: 'Upper Body A', focus: 'Horizontal push/pull strength & arms', targetMuscles: ['Chest', 'Back', 'Shoulders', 'Triceps', 'Biceps'], estimatedDurationMin: durationPref, exercises: buildUpper('A') },
      { dayOfWeek: 'tuesday', type: 'gym', isCompulsory: true, title: 'Lower Body A + Abs', focus: 'Quad & hamstring compound strength', targetMuscles: ['Quads', 'Hamstrings', 'Calves', 'Abs'], estimatedDurationMin: durationPref, exercises: buildLower('A') },
      { dayOfWeek: 'wednesday', type: 'active_recovery', isCompulsory: false, title: 'Active Recovery', focus: 'Walking & mobility between upper/lower blocks', targetMuscles: ['Cardio', 'Mobility'], estimatedDurationMin: 25, cardioPrescription: '20–30 min walking', mobilityPrescription: '5–10 min mobility', exercises: [] },
      { dayOfWeek: 'thursday', type: 'gym', isCompulsory: true, title: 'Upper Body B', focus: 'Upper chest, vertical pull & deltoid width', targetMuscles: ['Upper Chest', 'Lats', 'Side Delts', 'Rear Delts'], estimatedDurationMin: durationPref, exercises: buildUpper('B') },
      { dayOfWeek: 'friday', type: 'gym', isCompulsory: true, title: 'Lower Body B + Core', focus: 'Posterior chain, glutes & core stability', targetMuscles: ['Glutes', 'Hamstrings', 'Quads', 'Abs'], estimatedDurationMin: durationPref, exercises: buildLower('B') },
      { dayOfWeek: 'saturday', type: answers.optionalExtraActivityDay ? 'active_recovery' : 'rest', isCompulsory: false, title: answers.optionalExtraActivityDay ? 'Optional Light Activity' : 'Rest Day', focus: 'Light outdoor walk / recovery', targetMuscles: ['Cardio', 'Mobility'], estimatedDurationMin: 25, cardioPrescription: 'Optional 20–30 min walking', exercises: [] },
      { dayOfWeek: 'sunday', type: 'rest', isCompulsory: false, title: 'Complete Rest', focus: 'Full recovery', targetMuscles: ['Mobility'], estimatedDurationMin: 15, exercises: [] }
    );
  } else if (plannedGymDays === 5) {
    // 5 Days -> Hybrid Split (Specialization for Chest/Shoulders when prioritized, otherwise Balanced 5-Day Upper/Lower + Specialization)
    trainingSplitName = emphasizesChestOrShoulders
      ? '5-Day Hybrid Split (Chest & Shoulder Emphasis)'
      : '5-Day Upper/Lower + Balanced Specialization';

    const monExs: GeneratedExercisePrescription[] = [];
    addPrescribed(monExs, ['ex-machine-chest-press', 'ex-flat-db-press', 'ex-floor-db-press', 'ex-pushups'], extraPrioritySets, 8, 12, 'Chest');
    addPrescribed(monExs, ['ex-incline-db-press', 'ex-incline-machine-chest-press', 'ex-decline-pushups'], extraPrioritySets, 8, 12, 'Upper Chest');
    addPrescribed(monExs, ['ex-cable-chest-fly', 'ex-pec-deck-fly', 'ex-wide-pushups'], baseSetsIso, 12, 15, 'Chest');
    addPrescribed(monExs, ['ex-rope-triceps-pushdown', 'ex-overhead-db-triceps', 'ex-diamond-pushups'], extraPrioritySets, 10, 12, 'Triceps');
    addPrescribed(monExs, ['ex-overhead-cable-triceps', 'ex-bw-triceps-ext'], baseSetsIso, 10, 15, 'Triceps');

    const tueExs: GeneratedExercisePrescription[] = [];
    addPrescribed(tueExs, ['ex-lat-pulldown', 'ex-pullups-assisted', 'ex-inverted-row'], extraPrioritySets, 8, 12, 'Lats');
    addPrescribed(tueExs, ['ex-chest-supported-row', 'ex-one-arm-db-row', 'ex-inverted-row'], extraPrioritySets, 8, 12, 'Back');
    addPrescribed(tueExs, ['ex-seated-cable-row', 'ex-bw-superman-pull'], baseSetsIso, 10, 12, 'Back');
    addPrescribed(tueExs, ['ex-straight-arm-pulldown', 'ex-bw-superman-pull'], baseSetsIso, 12, 15, 'Lats');
    addPrescribed(tueExs, ['ex-ez-bar-curl', 'ex-db-curl', 'ex-towel-curl'], extraPrioritySets, 8, 12, 'Biceps');
    addPrescribed(tueExs, ['ex-incline-db-curl', 'ex-db-curl'], baseSetsIso, 10, 12, 'Biceps');

    const wedExs: GeneratedExercisePrescription[] = [];
    addPrescribed(wedExs, ['ex-squat-hack-squat', 'ex-leg-press', 'ex-goblet-squat', 'ex-bw-squat', 'ex-step-up'], extraPrioritySets, 8, 12, 'Quads');
    addPrescribed(wedExs, ['ex-leg-press', 'ex-split-squat', 'ex-step-up'], baseSetsIso, 10, 12, 'Quads');
    addPrescribed(wedExs, ['ex-romanian-deadlift', 'ex-lying-leg-curl', 'ex-single-leg-glute-bridge'], extraPrioritySets, 8, 12, 'Hamstrings');
    addPrescribed(wedExs, ['ex-leg-extension', 'ex-bw-squat'], baseSetsIso, 12, 15, 'Quads');
    addPrescribed(wedExs, ['ex-lying-leg-curl', 'ex-single-leg-glute-bridge'], baseSetsIso, 10, 15, 'Hamstrings');
    addPrescribed(wedExs, ['ex-standing-calf-raise'], 3, 12, 15, 'Calves');
    addPrescribed(wedExs, ['ex-hanging-knee-raise', 'ex-reverse-crunch'], 3, 12, 15, 'Abs');
    addPrescribed(wedExs, ['ex-cable-crunch', 'ex-reverse-crunch'], 2, 12, 15, 'Abs');

    const friExs: GeneratedExercisePrescription[] = [];
    addPrescribed(friExs, ['ex-incline-machine-chest-press', 'ex-incline-db-press', 'ex-decline-pushups'], extraPrioritySets, 8, 12, 'Upper Chest');
    addPrescribed(friExs, ['ex-flat-db-press', 'ex-floor-db-press', 'ex-pushups'], baseSetsIso, 10, 12, 'Chest');
    addPrescribed(friExs, ['ex-pec-deck-fly', 'ex-cable-chest-fly', 'ex-wide-pushups'], baseSetsIso, 12, 15, 'Chest');
    addPrescribed(friExs, ['ex-seated-shoulder-press-machine', 'ex-db-shoulder-press', 'ex-pike-pushups'], baseSetsIso, 8, 12, 'Shoulders');
    addPrescribed(friExs, ['ex-db-lateral-raise', 'ex-band-lateral-raise', 'ex-bw-y-raise'], extraPrioritySets, 12, 15, 'Side Delts');
    addPrescribed(friExs, ['ex-cable-lateral-raise', 'ex-bw-y-raise'], baseSetsIso, 12, 15, 'Side Delts');
    addPrescribed(friExs, ['ex-reverse-pec-deck', 'ex-face-pulls', 'ex-bw-rear-delt-fly'], baseSetsIso, 12, 15, 'Rear Delts');

    const satExs: GeneratedExercisePrescription[] = [];
    addPrescribed(satExs, ['ex-pullups-assisted', 'ex-lat-pulldown', 'ex-inverted-row'], extraPrioritySets, 8, 12, 'Lats');
    addPrescribed(satExs, ['ex-one-arm-db-row', 'ex-chest-supported-row', 'ex-inverted-row'], extraPrioritySets, 10, 12, 'Back');
    addPrescribed(satExs, ['ex-seated-cable-row', 'ex-bw-superman-pull'], baseSetsIso, 10, 12, 'Back');
    addPrescribed(satExs, ['ex-face-pulls', 'ex-reverse-pec-deck', 'ex-bw-rear-delt-fly'], baseSetsIso, 12, 15, 'Rear Delts');
    addPrescribed(satExs, ['ex-leg-curl', 'ex-lying-leg-curl', 'ex-single-leg-glute-bridge'], extraPrioritySets, 10, 12, 'Hamstrings');
    addPrescribed(satExs, ['ex-hip-thrust', 'ex-glute-bridge'], baseSetsIso, 10, 12, 'Glutes');
    addPrescribed(satExs, ['ex-plank'], 3, 30, 60, 'Abs', true);

    weeklySchedule.push(
      { dayOfWeek: 'monday', type: 'gym', isCompulsory: true, title: 'Chest + Triceps', focus: 'Pressing strength, mid/upper chest & triceps', targetMuscles: ['Chest', 'Upper Chest', 'Triceps'], estimatedDurationMin: durationPref, exercises: monExs },
      { dayOfWeek: 'tuesday', type: 'gym', isCompulsory: true, title: 'Back + Biceps', focus: 'Back width, mid-back thickness & biceps', targetMuscles: ['Lats', 'Back', 'Biceps'], estimatedDurationMin: Math.min(75, durationPref + 5), cardioPrescription: 'Optional 15–20 minutes brisk walking', exercises: tueExs },
      { dayOfWeek: 'wednesday', type: 'gym', isCompulsory: true, title: 'Legs + Abs', focus: 'Lower-body strength & core definition', targetMuscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs'], estimatedDurationMin: Math.min(75, durationPref + 10), exercises: wedExs },
      { dayOfWeek: 'thursday', type: 'active_recovery', isCompulsory: false, title: 'Active Recovery', focus: 'Low-impact cardio & mobility (Non-compulsory)', targetMuscles: ['Cardio', 'Mobility'], estimatedDurationMin: 35, cardioPrescription: '20–30 minutes walking + optional 15 minutes light jogging', mobilityPrescription: '5–10 minutes shoulder, thoracic & hip mobility', exercises: [] },
      { dayOfWeek: 'friday', type: 'gym', isCompulsory: true, title: 'Chest + Shoulders', focus: 'Upper chest & lateral/rear deltoid development', targetMuscles: ['Upper Chest', 'Chest', 'Side Delts', 'Shoulders', 'Rear Delts'], estimatedDurationMin: Math.min(75, durationPref + 5), exercises: friExs },
      { dayOfWeek: 'saturday', type: 'gym', isCompulsory: true, title: 'Back + Posterior Chain', focus: 'Back volume, hamstrings, glutes & core stability', targetMuscles: ['Lats', 'Back', 'Rear Delts', 'Hamstrings', 'Glutes', 'Abs'], estimatedDurationMin: Math.min(75, durationPref + 5), exercises: satExs },
      { dayOfWeek: 'sunday', type: 'rest', isCompulsory: false, title: 'Complete Rest', focus: 'Systemic & muscular recovery (Non-compulsory)', targetMuscles: ['Mobility'], estimatedDurationMin: 20, cardioPrescription: 'Optional 20–30 minutes relaxed walking', exercises: [] }
    );
  } else {
    // 6 Days -> Push / Pull / Legs x 2
    trainingSplitName = '6-Day Push / Pull / Legs';
    const buildPush = (): GeneratedExercisePrescription[] => {
      const exs: GeneratedExercisePrescription[] = [];
      addPrescribed(exs, ['ex-machine-chest-press', 'ex-flat-db-press', 'ex-pushups'], baseSetsCompound, 8, 12, 'Chest');
      addPrescribed(exs, ['ex-incline-db-press', 'ex-incline-machine-chest-press', 'ex-decline-pushups'], baseSetsCompound, 8, 12, 'Upper Chest');
      addPrescribed(exs, ['ex-seated-shoulder-press-machine', 'ex-db-shoulder-press', 'ex-pike-pushups'], baseSetsIso, 8, 12, 'Shoulders');
      addPrescribed(exs, ['ex-db-lateral-raise', 'ex-cable-lateral-raise', 'ex-bw-y-raise'], baseSetsCompound, 12, 15, 'Side Delts');
      addPrescribed(exs, ['ex-rope-triceps-pushdown', 'ex-overhead-db-triceps', 'ex-diamond-pushups'], baseSetsIso, 10, 12, 'Triceps');
      return exs;
    };
    const buildPull = (): GeneratedExercisePrescription[] => {
      const exs: GeneratedExercisePrescription[] = [];
      addPrescribed(exs, ['ex-lat-pulldown', 'ex-pullups-assisted', 'ex-inverted-row'], baseSetsCompound, 8, 12, 'Lats');
      addPrescribed(exs, ['ex-chest-supported-row', 'ex-seated-cable-row', 'ex-one-arm-db-row', 'ex-inverted-row'], baseSetsCompound, 8, 12, 'Back');
      addPrescribed(exs, ['ex-face-pulls', 'ex-reverse-pec-deck', 'ex-bw-rear-delt-fly'], baseSetsIso, 12, 15, 'Rear Delts');
      addPrescribed(exs, ['ex-ez-bar-curl', 'ex-db-curl', 'ex-towel-curl'], baseSetsIso, 10, 12, 'Biceps');
      return exs;
    };
    const buildLegs = (): GeneratedExercisePrescription[] => {
      const exs: GeneratedExercisePrescription[] = [];
      addPrescribed(exs, ['ex-squat-hack-squat', 'ex-leg-press', 'ex-goblet-squat', 'ex-bw-squat'], baseSetsCompound, 8, 12, 'Quads');
      addPrescribed(exs, ['ex-romanian-deadlift', 'ex-lying-leg-curl', 'ex-single-leg-glute-bridge'], baseSetsCompound, 8, 12, 'Hamstrings');
      addPrescribed(exs, ['ex-standing-calf-raise'], 3, 12, 15, 'Calves');
      addPrescribed(exs, ['ex-hanging-knee-raise', 'ex-plank'], 2, 12, 15, 'Abs');
      return exs;
    };
    weeklySchedule.push(
      { dayOfWeek: 'monday', type: 'gym', isCompulsory: true, title: 'Push A', focus: 'Chest, shoulders & triceps', targetMuscles: ['Chest', 'Shoulders', 'Triceps'], estimatedDurationMin: durationPref, exercises: buildPush() },
      { dayOfWeek: 'tuesday', type: 'gym', isCompulsory: true, title: 'Pull A', focus: 'Lats, mid-back, rear delts & biceps', targetMuscles: ['Lats', 'Back', 'Rear Delts', 'Biceps'], estimatedDurationMin: durationPref, exercises: buildPull() },
      { dayOfWeek: 'wednesday', type: 'gym', isCompulsory: true, title: 'Legs A + Abs', focus: 'Quads, hamstrings, calves & core', targetMuscles: ['Quads', 'Hamstrings', 'Calves', 'Abs'], estimatedDurationMin: durationPref, exercises: buildLegs() },
      { dayOfWeek: 'thursday', type: 'gym', isCompulsory: true, title: 'Push B', focus: 'Upper chest, lateral delts & triceps', targetMuscles: ['Upper Chest', 'Side Delts', 'Triceps'], estimatedDurationMin: durationPref, exercises: buildPush() },
      { dayOfWeek: 'friday', type: 'gym', isCompulsory: true, title: 'Pull B', focus: 'Back thickness, width & arm flexion', targetMuscles: ['Back', 'Lats', 'Biceps'], estimatedDurationMin: durationPref, exercises: buildPull() },
      { dayOfWeek: 'saturday', type: 'gym', isCompulsory: true, title: 'Legs B + Core', focus: 'Posterior chain & lower body', targetMuscles: ['Hamstrings', 'Quads', 'Abs'], estimatedDurationMin: durationPref, exercises: buildLegs() },
      { dayOfWeek: 'sunday', type: 'rest', isCompulsory: false, title: 'Complete Rest', focus: 'Full recovery', targetMuscles: ['Mobility'], estimatedDurationMin: 20, exercises: [] }
    );
  }

  // Return-to-training ramp (4 weeks if break >= 3 weeks or beginner returning)
  const needsRamp = (answers.recentBreakWeeks ?? 0) >= 3;
  const onboardingRamp: FitnessPlanVersion['onboardingRamp'] = {
    needed: needsRamp,
    weeks: needsRamp
      ? [
          {
            week: 1,
            label: 'Week 1: Reintroduction',
            weightReferencePct: 75,
            setReduction: 1,
            guidance: 'Use ~70–80% of prior working weights as a rough reference, trim 1 set if needed, and keep 2–3 RIR.',
          },
          {
            week: 2,
            label: 'Week 2: Adaptation',
            weightReferencePct: 90,
            setReduction: 0,
            guidance: 'Gradually return to full prescribed working sets with controlled technique.',
          },
          {
            week: 3,
            label: 'Week 3: Progression If Recovered',
            weightReferencePct: 100,
            setReduction: 0,
            guidance: 'Resume double-progression overload if soreness and sleep are solid.',
          },
          {
            week: 4,
            label: 'Week 4: Review',
            weightReferencePct: 100,
            setReduction: 0,
            guidance: 'Review performance, sleep, waist, and weight trends before Phase 2.',
          },
        ]
      : [],
  };

  const nutrition = computeNutritionEstimates(answers);

  const sleepTargetMap: Record<OnboardingAnswers['sleepBracket'], [number, number]> = {
    under_5: [6.5, 7.5],
    '5_to_6': [7, 8],
    '6_to_7': [7.5, 8.5],
    '7_to_8': [7.5, 8.5],
    '8_plus': [7.5, 9],
    not_sure: [7, 8.5],
  };
  const [sleepMin, sleepMax] = sleepTargetMap[answers.sleepBracket] ?? [7, 8.5];

  const goalStrategyLabel: Record<OnboardingAnswers['primaryGoal'], string> = {
    body_recomposition: 'Body Recomposition (build lean muscle while gradually reducing waist/body fat)',
    muscle_building: 'Lean Hypertrophy (progressive overload with controlled nutrition)',
    fat_loss: 'Sustainable Fat Loss (modest calorie deficit while preserving muscle)',
    strength_development: 'Strength & Hypertrophy',
    cardiovascular_fitness: 'Cardiovascular Fitness + Resistance Foundation',
    general_health: 'General Fitness & Longevity',
    sport_specific: 'Sport-Specific Conditioning & Strength',
    mobility_functional: 'Mobility & Functional Strength',
  };

  const planName =
    answers.primaryGoal === 'body_recomposition'
      ? '12-Week Body Recomposition'
      : `12-Week ${trainingSplitName}`;

  const priorityListText = answers.priorityMuscles?.length
    ? answers.priorityMuscles.join(', ')
    : 'overall balanced development';

  const equipmentNote =
    answers.trainingLocation === 'home_bodyweight'
      ? 'Bodyweight-only movements selected because no gym/external equipment was reported.'
      : `Exercises filtered strictly for your reported location (${answers.trainingLocation.replace('_', ' ')}) and available equipment (${Array.from(equipment).join(', ')}).`;

  return {
    id: `plan-v${versionNumber}-${Date.now()}`,
    userId,
    versionNumber,
    generatedAt: new Date().toISOString(),
    planName,
    goalStrategy: goalStrategyLabel[answers.primaryGoal],
    trainingSplitName,
    trainingDaysCount: plannedGymDays,
    optionalActivityDay: answers.optionalExtraActivityDay,
    weeklySchedule,
    nutrition,
    onboardingRamp,
    cardioPlan: {
      baselineWalkingMin: answers.dailyWalkingHabitMinutes ?? 20,
      weeklyNotes: [
        `Maintain ${answers.dailyWalkingHabitMinutes ?? 20}+ min daily walking baseline without aggressive high-intensity cardio that harms recovery.`,
        ...(answers.optionalExtraActivityDay
          ? ['Optional light activity / brisk walking scheduled on non-compulsory recovery day.']
          : []),
      ],
    },
    recoveryPlan: {
      sleepTargetHoursMin: sleepMin,
      sleepTargetHoursMax: sleepMax,
      stressVolumeCapApplied,
      notes: [
        `Aim to move sleep toward ${sleepMin}–${sleepMax} hours/night where practical.`,
        ...(lowSleepOrHighStress
          ? ['Short sleep or elevated work stress detected — starting set volume kept conservative with emphasis on 2–3 RIR and rest days.']
          : ['Rest days are built into the schedule; adjust effort down on nights after poor sleep.']),
      ],
    },
    reasoning: {
      goalInterpretation: `Selected ${goalStrategyLabel[answers.primaryGoal]} based on your goal (${answers.primaryGoal.replace('_', ' ')}) and desired physique (${answers.physiquePreference.replace('_', ' ')}). Avoids crash dieting or extreme bulking; spot reduction is not promised.`,
      trainingFrequency: `Scheduled ${plannedGymDays} compulsory gym sessions/week${
        answers.optionalExtraActivityDay ? ' plus an optional low-intensity activity day' : ''
      } around your preferred ${answers.preferredWorkoutTime} window (~${durationPref} min/session).`,
      splitSelection: `Chose ${trainingSplitName} as a practical starting structure prioritizing ${priorityListText} while leaving adequate recovery days. Treat this split as a starting hypothesis to evaluate against adherence and performance.`,
      exerciseSelection: `${equipmentNote}${
        jointInjuries.length > 0
          ? ` Excluded movements conflicting with ${jointInjuries.map((j) => j.replace('_', ' ')).join(', ')}.`
          : ''
      }`,
      rampUpAdjustment: needsRamp
        ? `Because you reported ~${answers.recentBreakWeeks} weeks away from consistent training, a 4-week gradual ramp-up (starting around ~70–80% reference load in Week 1) is enabled.`
        : 'No extended layoff reported; start with manageable baseline loads at 1–3 RIR and confirm double-progression increases manually.',
      nutritionStrategy: `Provisional target of ${nutrition.calorieTargetMin}–${nutrition.calorieTargetMax} kcal/day (${nutrition.formulaUsed}) and ${nutrition.proteinTargetMin}–${nutrition.proteinTargetMax}g protein/day tailored to ${answers.dietaryPattern.replace('_', ' ')} diet & ${answers.foodBudget} food budget. Reassess every 2–4 weeks from weight & waist trends.`,
      recoveryAndCardio: `Includes sustainable walking baseline and recovery-first adjustments tailored to your ${answers.sleepBracket.replace('_', '–')} sleep pattern.`,
    },
    safetyNotices,
    clarifyingQuestions,
    status: 'active',
  };
}

export function preparePlanChangeConfirmation(params: {
  userId: string;
  currentPlan: FitnessPlanVersion;
  nextAnswers: OnboardingAnswers;
  reason: string;
  triggeringData: string;
}): {
  proposedPlan: FitnessPlanVersion;
  summaryChanges: string[];
  historyEntry: PlanAdjustmentHistoryEntry;
} {
  const { userId, currentPlan, nextAnswers, reason, triggeringData } = params;
  const proposedPlan = generatePersonalizedPlan(nextAnswers, {
    userId,
    versionNumber: currentPlan.versionNumber + 1,
  });

  const summaryChanges: string[] = [];
  if (currentPlan.goalStrategy !== proposedPlan.goalStrategy) {
    summaryChanges.push(`Goal strategy: "${currentPlan.goalStrategy}" → "${proposedPlan.goalStrategy}"`);
  }
  if (currentPlan.trainingSplitName !== proposedPlan.trainingSplitName) {
    summaryChanges.push(`Split: "${currentPlan.trainingSplitName}" → "${proposedPlan.trainingSplitName}"`);
  }
  if (
    currentPlan.nutrition.calorieTargetMin !== proposedPlan.nutrition.calorieTargetMin ||
    currentPlan.nutrition.calorieTargetMax !== proposedPlan.nutrition.calorieTargetMax
  ) {
    summaryChanges.push(
      `Calories (estimate): ${currentPlan.nutrition.calorieTargetMin}–${currentPlan.nutrition.calorieTargetMax} → ${proposedPlan.nutrition.calorieTargetMin}–${proposedPlan.nutrition.calorieTargetMax} kcal`
    );
  }
  if (
    currentPlan.nutrition.proteinTargetMin !== proposedPlan.nutrition.proteinTargetMin ||
    currentPlan.nutrition.proteinTargetMax !== proposedPlan.nutrition.proteinTargetMax
  ) {
    summaryChanges.push(
      `Protein target: ${currentPlan.nutrition.proteinTargetMin}–${currentPlan.nutrition.proteinTargetMax}g → ${proposedPlan.nutrition.proteinTargetMin}–${proposedPlan.nutrition.proteinTargetMax}g`
    );
  }
  if (summaryChanges.length === 0) {
    summaryChanges.push('Exercise prescriptions, recovery guidance, or meal templates updated to match revised answers.');
  }

  const historyEntry: PlanAdjustmentHistoryEntry = {
    id: `adj-${Date.now()}`,
    userId,
    timestamp: new Date().toISOString(),
    field: 'active_fitness_plan',
    previousValue: `v${currentPlan.versionNumber}: ${currentPlan.trainingSplitName} (${currentPlan.nutrition.calorieTargetMin}-${currentPlan.nutrition.calorieTargetMax} kcal)`,
    newValue: `v${proposedPlan.versionNumber}: ${proposedPlan.trainingSplitName} (${proposedPlan.nutrition.calorieTargetMin}-${proposedPlan.nutrition.calorieTargetMax} kcal)`,
    reason,
    triggeringData,
    userApproved: false, // becomes true only after user confirms!
  };

  return { proposedPlan, summaryChanges, historyEntry };
}
