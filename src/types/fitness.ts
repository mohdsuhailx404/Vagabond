export type ThemeMode = 'dark' | 'light';

export type DayOfWeek =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type MuscleGroup =
  | 'Chest'
  | 'Upper Chest'
  | 'Triceps'
  | 'Back'
  | 'Lats'
  | 'Biceps'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Abs'
  | 'Shoulders'
  | 'Side Delts'
  | 'Rear Delts'
  | 'Posterior Chain'
  | 'Cardio'
  | 'Mobility';

export type ExerciseCategory = 'compound' | 'machine_compound' | 'isolation' | 'abs' | 'cardio' | 'mobility';

export interface UserProfile {
  id: string;
  name: string;
  age: number;
  ageNote: string;
  sex: 'Male' | 'Female' | 'Other';
  heightCm: number;
  startingWeightKg: number;
  startingWaistIn: number;
  experience: 'Beginner' | 'Intermediate' | 'Advanced';
  primaryGoal: string;
  physiqueGoal: string;
  trainingLocation: string;
  trainingFrequencyDays: number;
  optionalSixthDay: string;
  workoutDurationMin: number;
  workoutDurationMax: number;
  workoutTiming: string;
  sleepBaselineHours: string;
  dietType: string;
  foodBudget: string;
  eggsPerDay: string;
  chickenFrequency: string;
  supplementsPreference: string;
  physiquePriorities: string[];
  // Editable nutrition & lifestyle targets
  calorieTargetMin: number;
  calorieTargetMax: number;
  proteinTargetMin: number;
  proteinTargetMax: number;
  fatTargetMin: number;
  fatTargetMax: number;
  carbsTargetMin: number;
  carbsTargetMax: number;
  waterTargetLiters: number;
  sleepTargetHours: number;
  dailyWalkingTargetMin: number;
  // Programme & onboarding settings
  programmeStartDate: string; // YYYY-MM-DD
  onboardingEnabled: boolean;
  onboardingWeekOverride: number | null; // 1-4 or null for auto
  onboardingWeek1WeightPct: number; // default 75
  onboardingWeek1SetReduction: number; // default 1
  theme: ThemeMode;
  supabaseSyncEnabled: boolean;
  notificationsEnabled: boolean;
  onboardingCompleted?: boolean;
  photoStorageConsent?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  category: ExerciseCategory;
  equipment: string;
  defaultRestSeconds: number;
  illustrationKey: string;
  formCues: string[];
  isCustom?: boolean;
}

export interface WorkoutPlanExercise {
  id: string;
  workoutDayId: string;
  exerciseId: string;
  orderIndex: number;
  prescribedSets: number;
  repRangeMin: number;
  repRangeMax: number;
  isTimeBased?: boolean; // e.g., Plank 30-60s
  restSeconds: number;
  notes?: string;
}

export interface WorkoutDay {
  id: string;
  dayOfWeek: DayOfWeek;
  dayNumber: number; // 0 (Sun) - 6 (Sat) or 1 (Mon) - 7 (Sun)
  title: string;
  focus: string;
  targetMuscles: MuscleGroup[];
  isCompulsory: boolean;
  isRestDay: boolean;
  isActiveRecovery: boolean;
  estimatedDurationMin: number;
  cardioPrescription?: string;
  mobilityPrescription?: string;
  exercises: WorkoutPlanExercise[];
}

export interface WorkoutSetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  durationSeconds?: number;
  rir: number; // 0 - 5
  completed: boolean;
  isWarmup?: boolean;
  notes?: string;
  loggedAt: string;
}

export interface SessionExerciseEntry {
  exerciseId: string;
  orderIndex: number;
  prescribedSets: number;
  repRangeMin: number;
  repRangeMax: number;
  isTimeBased?: boolean;
  restSeconds: number;
  skipped: boolean;
  notes: string;
  sets: WorkoutSetLog[];
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: DayOfWeek;
  workoutDayId: string;
  title: string;
  status: 'in_progress' | 'completed' | 'incomplete_saved';
  startedAt: string;
  completedAt?: string;
  durationMinutes?: number;
  onboardingWeek?: number;
  overallNotes?: string;
  exercises: SessionExerciseEntry[];
  syncStatus?: 'synced' | 'pending';
}

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  highestWeightKg: number;
  highestWeightReps: number;
  highestWeightDate: string;
  bestRepsAtWeight: number;
  bestRepsWeightKg: number;
  bestRepsDate: string;
  estimatedOneRmKg: number;
  estimatedOneRmDate: string;
}

export interface OverloadSuggestion {
  exerciseId: string;
  exerciseName: string;
  shouldIncrease: boolean;
  currentWeightKg: number;
  suggestedWeightKg: number;
  reason: string;
  lastSessionDate: string;
}

export type FoodCategory = 'Protein' | 'Carbohydrates' | 'Fats & Nuts' | 'Dairy' | 'Vegetables & Fruits' | 'Snacks & Meals';
export type MealCategory = 'Breakfast' | 'Lunch' | 'Evening Snack' | 'Pre-workout' | 'Post-workout / Dinner' | 'Other';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  servingLabel: string; // e.g., "100g cooked", "1 large egg (50g)", "1 medium roti (35g)"
  servingGrams: number;
  state: 'raw' | 'cooked' | 'prepared' | 'whole';
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  defaultUnitPriceInr?: number; // optional local price per serving or per 100g/unit
  priceUnitLabel?: string;
  isCustom?: boolean;
}

export interface FoodLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mealCategory: MealCategory;
  foodId: string;
  foodName: string;
  quantity: number; // multiplier of servingLabel
  servingLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  estimatedCostInr?: number;
  loggedAt: string;
  syncStatus?: 'synced' | 'pending';
}

export interface MealTemplateItem {
  foodId: string;
  quantity: number;
}

export interface MealTemplate {
  id: string;
  name: string;
  mealCategory: MealCategory;
  description?: string;
  isDefault?: boolean;
  isFavorite?: boolean;
  items: MealTemplateItem[];
}

export interface BodyMeasurement {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  waistIn?: number;
  chestIn?: number;
  shouldersIn?: number;
  upperArmsIn?: number;
  forearmsIn?: number;
  thighsIn?: number;
  calvesIn?: number;
  notes?: string;
  createdAt: string;
  syncStatus?: 'synced' | 'pending';
}

export type PhotoAngle = 'front' | 'side' | 'back';

export interface ProgressPhoto {
  id: string;
  date: string; // YYYY-MM-DD
  angle: PhotoAngle;
  dataUrl: string; // stored locally in IndexedDB; optional remoteUrl in Supabase Storage
  remoteUrl?: string;
  weightAtDateKg?: number;
  notes?: string;
  createdAt: string;
}

export interface RecoveryLog {
  id: string;
  date: string; // YYYY-MM-DD
  sleepHours: number;
  sleepQuality: number; // 1-5
  muscleSoreness: number; // 1-5 (1 = fresh, 5 = very sore)
  fatigueLevel: number; // 1-5 (1 = energetic, 5 = exhausted)
  stressLevel: number; // 1-5 (1 = calm, 5 = very stressed)
  readinessScore: number; // 1-5 or computed
  waterLiters: number;
  isRestDay: boolean;
  notes?: string;
  updatedAt: string;
  syncStatus?: 'synced' | 'pending';
}

export type CardioActivityType = 'Walking' | 'Jogging' | 'Cycling' | 'Steps' | 'Outdoor';

export interface CardioLog {
  id: string;
  date: string; // YYYY-MM-DD
  activityType: CardioActivityType;
  durationMinutes: number;
  steps?: number;
  distanceKm?: number;
  notes?: string;
  loggedAt: string;
}

export interface DailyHabit {
  id: string;
  title: string;
  description?: string;
  isDefault: boolean;
  autoTrackKey?: 'workout' | 'protein' | 'calories' | 'water' | 'cardio' | 'sleep' | 'workout_log' | 'meal_log';
  orderIndex: number;
  active: boolean;
}

export interface HabitCompletionMap {
  id: string; // date YYYY-MM-DD
  date: string;
  completedHabitIds: string[];
}

export interface ReminderConfig {
  id: string;
  title: string;
  category: 'workout' | 'meal' | 'water' | 'sleep' | 'measurement';
  time: string; // HH:mm
  daysOfWeek: DayOfWeek[];
  enabled: boolean;
  lastTriggeredDate?: string;
}

export interface UserGoal {
  id: string;
  title: string;
  category: 'physique' | 'strength' | 'nutrition' | 'recovery' | 'habit';
  targetValue?: string;
  currentValue?: string;
  phaseWeeks?: string;
  completed: boolean;
  notes?: string;
}

export interface GroceryPriceEntry {
  foodId: string;
  priceInr: number; // cost per servingLabel
  updatedAt: string;
}

export interface SmartInsight {
  id: string;
  severity: 'positive' | 'warning' | 'info';
  category: 'strength' | 'nutrition' | 'body_comp' | 'recovery' | 'consistency';
  title: string;
  observation: string;
  recommendation: string;
  dataPoints: string;
}
