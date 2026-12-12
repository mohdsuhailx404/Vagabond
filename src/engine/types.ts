export type ProvenanceTag =
  | 'user_reported'
  | 'user_estimated'
  | 'calculated'
  | 'system_recommended'
  | 'unknown';

export interface TrackedValue<T> {
  value: T;
  provenance: ProvenanceTag;
  note?: string;
}

export type PhysiologicalSex = 'male' | 'female' | 'prefer_not_to_say';

export type PrimaryGoalOption =
  | 'muscle_building'
  | 'fat_loss'
  | 'body_recomposition'
  | 'strength_development'
  | 'cardiovascular_fitness'
  | 'general_health'
  | 'sport_specific'
  | 'mobility_functional';

export type PhysiquePreferenceOption =
  | 'lean_athletic'
  | 'muscular_larger'
  | 'slimmer_defined'
  | 'strength_focused'
  | 'general_fitness'
  | 'not_sure';

export type ExperienceLevelOption =
  | 'beginner'
  | 'novice'
  | 'intermediate'
  | 'advanced'
  | 'unsure';

export type TrainingLocationOption =
  | 'commercial_gym'
  | 'home_gym'
  | 'home_bodyweight'
  | 'outdoor_calisthenics'
  | 'mixed';

export type EquipmentKey =
  | 'bodyweight'
  | 'machines'
  | 'cables'
  | 'dumbbells'
  | 'barbell_rack'
  | 'pullup_bar'
  | 'resistance_bands'
  | 'bench'
  | 'cardio_machines';

export type ActivityLevelOption =
  | 'mostly_sedentary'
  | 'lightly_active'
  | 'moderately_active'
  | 'highly_active';

export type SleepDurationBracket =
  | 'under_5'
  | '5_to_6'
  | '6_to_7'
  | '7_to_8'
  | '8_plus'
  | 'not_sure';

export type DietaryPatternOption =
  | 'vegetarian'
  | 'eggetarian'
  | 'non_vegetarian'
  | 'vegan'
  | 'other';

export type FoodBudgetOption = 'tight' | 'moderate' | 'flexible' | 'not_sure';

export type InjuryTag =
  | 'shoulder_pain'
  | 'knee_pain'
  | 'lower_back_pain'
  | 'wrist_elbow_pain'
  | 'neck_pain'
  | 'medical_condition'
  | 'pregnancy_postpartum'
  | 'red_flag_symptoms'
  | 'none';

export type MusclePriorityOption =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'legs'
  | 'glutes'
  | 'balanced'
  | 'sport_specific';

export interface OnboardingAnswers {
  schemaVersion: number;
  answeredAt: string;
  displayName?: string;
  // Q1-Q3 Basic
  age?: number | null;
  sexForCalculation: PhysiologicalSex;
  heightCm?: number | null;
  weightKg?: number | null;
  waistIn?: number | null;
  // Q4-Q6 Goals
  primaryGoal: PrimaryGoalOption;
  secondaryGoals: PrimaryGoalOption[];
  physiquePreference: PhysiquePreferenceOption;
  priorityMuscles: MusclePriorityOption[];
  weakAreaNote?: string;
  // Q7-Q9 Experience & History
  experienceLevel: ExperienceLevelOption;
  currentlyExercising?: boolean | 'not_sure';
  currentSessionsPerWeek?: number;
  recentBreakWeeks?: number; // e.g. 4 weeks = ~1 month away
  previousSplit?: string;
  // Q10-Q13 Location, Equipment, Schedule
  trainingLocation: TrainingLocationOption;
  availableEquipment: EquipmentKey[];
  realisticDaysPerWeek: number; // 1-7
  optionalExtraActivityDay: boolean;
  sessionDurationMinutes: number; // 25, 40, 55, 65, 80, 95
  preferredWorkoutTime: string; // e.g. "20:00" or "morning" | "evening"
  // Q14-Q16 Health, Activity, Sleep
  injuries: InjuryTag[];
  injuryDetails?: string;
  activityLevel: ActivityLevelOption;
  dailyWalkingHabitMinutes?: number;
  sleepBracket: SleepDurationBracket;
  highWorkStress?: boolean;
  // Q17 Nutrition
  dietaryPattern: DietaryPatternOption;
  allergiesOrAvoided?: string;
  foodBudget: FoodBudgetOption;
  eggsAvailable?: boolean | 'occasionally';
  chickenOrMeatFrequency?: 'daily' | 'weekly' | 'rarely' | 'never';
  supplementPreference: 'food_only' | 'open_to_supplements' | 'currently_using';
  mealsPerDay?: number;
  // Privacy & consent
  photoStorageConsent?: boolean;
}

export interface UserFitnessProfile {
  userId: string;
  age: TrackedValue<number | null>;
  sexForCalculation: TrackedValue<PhysiologicalSex>;
  heightCm: TrackedValue<number | null>;
  currentWeightKg: TrackedValue<number | null>;
  waistIn: TrackedValue<number | null>;
  experienceLevel: TrackedValue<ExperienceLevelOption>;
  recentBreakWeeks: TrackedValue<number>;
  injuriesOrLimitations: TrackedValue<InjuryTag[]>;
  injuryDetails?: string;
  activityLevel: TrackedValue<ActivityLevelOption>;
  sleepBracket: TrackedValue<SleepDurationBracket>;
  dietaryPattern: TrackedValue<DietaryPatternOption>;
  foodBudget: TrackedValue<FoodBudgetOption>;
  supplementPreference: TrackedValue<'food_only' | 'open_to_supplements' | 'currently_using'>;
  trainingLocation: TrackedValue<TrainingLocationOption>;
  equipment: TrackedValue<EquipmentKey[]>;
  preferredDays: TrackedValue<number>;
  sessionDurationMinutes: TrackedValue<number>;
  preferredWorkoutTime: TrackedValue<string>;
  primaryGoal: TrackedValue<PrimaryGoalOption>;
  secondaryGoals: TrackedValue<PrimaryGoalOption[]>;
  physiquePreference: TrackedValue<PhysiquePreferenceOption>;
  priorityMuscles: TrackedValue<MusclePriorityOption[]>;
  onboardingCompletedAt: string;
  updatedAt: string;
}

export interface GeneratedExercisePrescription {
  exerciseId: string;
  name: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  category: 'compound' | 'machine_compound' | 'isolation' | 'abs';
  equipment: string;
  sets: number;
  repRangeMin: number;
  repRangeMax: number;
  isTimeBased?: boolean;
  restSeconds: number;
  rirTarget: string;
  substitutes: string[];
  formCues: string[];
}

export interface GeneratedDaySchedule {
  dayOfWeek:
    | 'monday'
    | 'tuesday'
    | 'wednesday'
    | 'thursday'
    | 'friday'
    | 'saturday'
    | 'sunday';
  type: 'gym' | 'active_recovery' | 'rest';
  isCompulsory: boolean;
  title: string;
  focus: string;
  targetMuscles: string[];
  estimatedDurationMin: number;
  cardioPrescription?: string;
  mobilityPrescription?: string;
  exercises: GeneratedExercisePrescription[];
}

export interface GeneratedMealSuggestion {
  mealCategory: 'Breakfast' | 'Lunch' | 'Evening Snack' | 'Pre-workout' | 'Post-workout / Dinner';
  title: string;
  description: string;
  items: { foodId: string; quantity: number }[];
}

export interface FitnessPlanVersion {
  id: string;
  userId: string;
  versionNumber: number;
  generatedAt: string;
  planName: string;
  goalStrategy: string;
  trainingSplitName: string;
  trainingDaysCount: number;
  optionalActivityDay: boolean;
  weeklySchedule: GeneratedDaySchedule[];
  nutrition: {
    bmrEstimateKcal: number | null;
    tdeeEstimateKcal: number | null;
    formulaUsed: string;
    calorieTargetMin: number;
    calorieTargetMax: number;
    calorieStatus: 'estimate_to_be_validated';
    proteinTargetMin: number;
    proteinTargetMax: number;
    proteinRationale: string;
    fatTargetMin: number;
    fatTargetMax: number;
    carbsTargetMin: number;
    carbsTargetMax: number;
    waterTargetLitersMin: number;
    waterTargetLitersMax: number;
    supplementPreference: 'food_only' | 'open_to_supplements' | 'currently_using';
    affordableFoodGuidance: string[];
    mealSuggestions: GeneratedMealSuggestion[];
  };
  onboardingRamp: {
    needed: boolean;
    weeks: {
      week: number;
      label: string;
      weightReferencePct: number;
      setReduction: number;
      guidance: string;
    }[];
  };
  cardioPlan: {
    baselineWalkingMin: number;
    weeklyNotes: string[];
  };
  recoveryPlan: {
    sleepTargetHoursMin: number;
    sleepTargetHoursMax: number;
    stressVolumeCapApplied: boolean;
    notes: string[];
  };
  reasoning: {
    goalInterpretation: string;
    trainingFrequency: string;
    splitSelection: string;
    exerciseSelection: string;
    rampUpAdjustment: string;
    nutritionStrategy: string;
    recoveryAndCardio: string;
  };
  safetyNotices: string[];
  clarifyingQuestions: string[];
  status: 'active' | 'archived';
}

export interface UserPlanPreferences {
  userId: string;
  preferredTrainingDays?: string[];
  excludedFoodIds: string[];
  exerciseSubstitutions: Record<string, string>;
  customTargets?: {
    calorieMin?: number;
    calorieMax?: number;
    proteinMin?: number;
    proteinMax?: number;
  };
}

export interface PlanAdjustmentHistoryEntry {
  id: string;
  userId: string;
  timestamp: string;
  field: string;
  previousValue: string;
  newValue: string;
  reason: string;
  triggeringData: string;
  userApproved: boolean;
}
