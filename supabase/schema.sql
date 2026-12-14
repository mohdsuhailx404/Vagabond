-- Vagabond Personal Fitness & Body Recomposition Platform
-- Relational PostgreSQL Schema for Supabase (single-user personal deployment)

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Users & Profiles
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.user_profiles (
  id uuid primary key references public.users(id) on delete cascade,
  name text not null default 'Athlete',
  age int not null default 22,
  age_note text default 'Almost 23',
  sex text not null default 'Male',
  height_cm numeric(5,1) not null default 163,
  starting_weight_kg numeric(5,2) not null default 67,
  starting_waist_in numeric(4,1) not null default 32,
  experience text not null default 'Intermediate',
  primary_goal text not null default 'Muscle building + body recomposition',
  physique_goal text not null default 'Lean, athletic and aesthetic',
  training_location text not null default 'Commercial gym',
  training_frequency_days int not null default 5,
  optional_sixth_day text default 'Light activity',
  workout_duration_min int not null default 60,
  workout_duration_max int not null default 75,
  workout_timing text default 'Approximately 8 PM',
  sleep_baseline_hours text default '6-7 hours',
  diet_type text default 'Non-vegetarian',
  food_budget text default 'Limited',
  eggs_per_day text default '3-4 daily',
  chicken_frequency text default 'Once a week or less',
  supplements_preference text default 'Food-based nutrition; no supplements',
  physique_priorities jsonb not null default '[]'::jsonb,
  calorie_target_min int not null default 2200,
  calorie_target_max int not null default 2300,
  protein_target_min int not null default 120,
  protein_target_max int not null default 135,
  fat_target_min int not null default 55,
  fat_target_max int not null default 70,
  carbs_target_min int not null default 250,
  carbs_target_max int not null default 290,
  water_target_liters numeric(3,1) not null default 2.8,
  sleep_target_hours numeric(3,1) not null default 7.5,
  daily_walking_target_min int not null default 20,
  programme_start_date date not null default current_date,
  onboarding_enabled boolean not null default true,
  onboarding_week_override int,
  onboarding_week1_weight_pct int not null default 75,
  onboarding_week1_set_reduction int not null default 1,
  theme text not null default 'dark',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Exercises & Workout Programming
create table if not exists public.exercises (
  id text primary key,
  user_id uuid references public.users(id) on delete cascade,
  name text not null,
  primary_muscle text not null,
  secondary_muscles jsonb not null default '[]'::jsonb,
  category text not null,
  equipment text not null,
  default_rest_seconds int not null default 90,
  illustration_key text not null,
  form_cues jsonb not null default '[]'::jsonb,
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null default 'Vagabond 5-Day Recomposition Split',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.workout_days (
  id text primary key,
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  day_of_week text not null,
  day_number int not null,
  title text not null,
  focus text not null,
  target_muscles jsonb not null default '[]'::jsonb,
  is_compulsory boolean not null default true,
  is_rest_day boolean not null default false,
  is_active_recovery boolean not null default false,
  estimated_duration_min int not null default 65,
  cardio_prescription text,
  mobility_prescription text
);

create table if not exists public.workout_exercises (
  id text primary key,
  workout_day_id text not null references public.workout_days(id) on delete cascade,
  exercise_id text not null references public.exercises(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  order_index int not null,
  prescribed_sets int not null,
  rep_range_min int not null,
  rep_range_max int not null,
  is_time_based boolean not null default false,
  rest_seconds int not null,
  notes text
);

-- 3. Workout Sessions, Sets & PRs
create table if not exists public.workout_sessions (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  session_date date not null,
  day_of_week text not null,
  workout_day_id text not null,
  title text not null,
  status text not null check (status in ('in_progress', 'completed', 'incomplete_saved')),
  started_at timestamptz not null,
  completed_at timestamptz,
  duration_minutes int,
  onboarding_week int,
  overall_notes text,
  exercises_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.workout_sets (
  id text primary key,
  session_id text not null references public.workout_sessions(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  exercise_id text not null,
  set_number int not null,
  weight_kg numeric(6,2) not null,
  reps int not null,
  duration_seconds int,
  rir int not null check (rir between 0 and 5),
  completed boolean not null default true,
  is_warmup boolean not null default false,
  notes text,
  logged_at timestamptz not null default now()
);

create table if not exists public.personal_records (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  exercise_id text not null,
  highest_weight_kg numeric(6,2) not null,
  highest_weight_reps int not null,
  highest_weight_date date not null,
  best_reps_at_weight int not null,
  best_reps_weight_kg numeric(6,2) not null,
  best_reps_date date not null,
  estimated_one_rm_kg numeric(6,2) not null,
  estimated_one_rm_date date not null,
  unique (user_id, exercise_id)
);

-- 4. Nutrition, Foods & Meals
create table if not exists public.foods (
  id text primary key,
  user_id uuid references public.users(id) on delete cascade,
  name text not null,
  category text not null,
  serving_label text not null,
  serving_grams numeric(6,1) not null,
  state text not null,
  calories numeric(7,1) not null,
  protein numeric(6,1) not null,
  carbs numeric(6,1) not null,
  fat numeric(6,1) not null,
  default_unit_price_inr numeric(7,2),
  price_unit_label text,
  is_custom boolean not null default false
);

create table if not exists public.meals (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  meal_category text not null,
  description text,
  is_default boolean not null default false,
  is_favorite boolean not null default false,
  items jsonb not null default '[]'::jsonb
);

create table if not exists public.food_logs (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null,
  meal_category text not null,
  food_id text not null,
  food_name text not null,
  quantity numeric(6,2) not null,
  serving_label text not null,
  calories numeric(7,1) not null,
  protein numeric(6,1) not null,
  carbs numeric(6,1) not null,
  fat numeric(6,1) not null,
  estimated_cost_inr numeric(7,2),
  logged_at timestamptz not null default now()
);

-- 5. Body Measurements & Progress Photos
create table if not exists public.body_measurements (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  measurement_date date not null,
  weight_kg numeric(5,2) not null,
  waist_in numeric(4,1),
  chest_in numeric(4,1),
  shoulders_in numeric(4,1),
  upper_arms_in numeric(4,1),
  forearms_in numeric(4,1),
  thighs_in numeric(4,1),
  calves_in numeric(4,1),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.progress_photos (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  photo_date date not null,
  angle text not null check (angle in ('front', 'side', 'back')),
  storage_path text not null,
  weight_at_date_kg numeric(5,2),
  notes text,
  created_at timestamptz not null default now()
);

-- 6. Recovery, Sleep, Water & Cardio
create table if not exists public.sleep_logs (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null,
  sleep_hours numeric(4,2) not null,
  sleep_quality int not null check (sleep_quality between 1 and 5),
  unique (user_id, log_date)
);

create table if not exists public.water_logs (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null,
  water_liters numeric(4,2) not null,
  unique (user_id, log_date)
);

create table if not exists public.recovery_logs (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null,
  sleep_hours numeric(4,2) not null,
  sleep_quality int not null check (sleep_quality between 1 and 5),
  muscle_soreness int not null check (muscle_soreness between 1 and 5),
  fatigue_level int not null check (fatigue_level between 1 and 5),
  stress_level int not null check (stress_level between 1 and 5),
  readiness_score int not null check (readiness_score between 1 and 5),
  water_liters numeric(4,2) not null,
  is_rest_day boolean not null default false,
  notes text,
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create table if not exists public.cardio_logs (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null,
  activity_type text not null,
  duration_minutes int not null,
  steps int,
  distance_km numeric(5,2),
  notes text,
  logged_at timestamptz not null default now()
);

-- 7. Habits, Goals & Reminders
create table if not exists public.daily_habits (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text,
  is_default boolean not null default false,
  auto_track_key text,
  order_index int not null,
  active boolean not null default true,
  completed_dates jsonb not null default '[]'::jsonb
);

create table if not exists public.user_goals (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  category text not null,
  target_value text,
  current_value text,
  phase_weeks text,
  completed boolean not null default false,
  notes text
);

create table if not exists public.reminders (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  category text not null,
  reminder_time text not null,
  days_of_week jsonb not null default '[]'::jsonb,
  enabled boolean not null default true
);

-- Row Level Security Policies (Private Single-User Isolation)
alter table public.users enable row level security;
alter table public.user_profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_days enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
alter table public.personal_records enable row level security;
alter table public.foods enable row level security;
alter table public.meals enable row level security;
alter table public.food_logs enable row level security;
alter table public.body_measurements enable row level security;
alter table public.progress_photos enable row level security;
alter table public.sleep_logs enable row level security;
alter table public.water_logs enable row level security;
alter table public.recovery_logs enable row level security;
alter table public.cardio_logs enable row level security;
alter table public.daily_habits enable row level security;
alter table public.user_goals enable row level security;
alter table public.reminders enable row level security;

-- Owner policies
drop policy if exists "Users manage own user record" on public.users;
create policy "Users manage own user record" on public.users for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "Users manage own profile" on public.user_profiles;
create policy "Users manage own profile" on public.user_profiles for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "Users read global or own exercises" on public.exercises;
create policy "Users read global or own exercises" on public.exercises for select to authenticated using (user_id is null or auth.uid() = user_id);
drop policy if exists "Users modify own exercises" on public.exercises;
create policy "Users modify own exercises" on public.exercises for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own workout plans" on public.workout_plans;
create policy "Users manage own workout plans" on public.workout_plans for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own workout days" on public.workout_days;
create policy "Users manage own workout days" on public.workout_days for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own workout exercises" on public.workout_exercises;
create policy "Users manage own workout exercises" on public.workout_exercises for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own workout sessions" on public.workout_sessions;
create policy "Users manage own workout sessions" on public.workout_sessions for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own workout sets" on public.workout_sets;
create policy "Users manage own workout sets" on public.workout_sets for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own PRs" on public.personal_records;
create policy "Users manage own PRs" on public.personal_records for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users read global or own foods" on public.foods;
create policy "Users read global or own foods" on public.foods for select to authenticated using (user_id is null or auth.uid() = user_id);
drop policy if exists "Users modify own foods" on public.foods;
create policy "Users modify own foods" on public.foods for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own meals" on public.meals;
create policy "Users manage own meals" on public.meals for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own food logs" on public.food_logs;
create policy "Users manage own food logs" on public.food_logs for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own measurements" on public.body_measurements;
create policy "Users manage own measurements" on public.body_measurements for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own progress photos" on public.progress_photos;
create policy "Users manage own progress photos" on public.progress_photos for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own sleep logs" on public.sleep_logs;
create policy "Users manage own sleep logs" on public.sleep_logs for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own water logs" on public.water_logs;
create policy "Users manage own water logs" on public.water_logs for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own recovery logs" on public.recovery_logs;
create policy "Users manage own recovery logs" on public.recovery_logs for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own cardio logs" on public.cardio_logs;
create policy "Users manage own cardio logs" on public.cardio_logs for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own habits" on public.daily_habits;
create policy "Users manage own habits" on public.daily_habits for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own goals" on public.user_goals;
create policy "Users manage own goals" on public.user_goals for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own reminders" on public.reminders;
create policy "Users manage own reminders" on public.reminders for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private Storage bucket for Progress Photographs
insert into storage.buckets (id, name, public)
values ('progress-photos', 'progress-photos', false)
on conflict (id) do nothing;

drop policy if exists "Users manage own progress photos storage" on storage.objects;
create policy "Users manage own progress photos storage"
on storage.objects for all to authenticated
using (bucket_id = 'progress-photos' and auth.uid()::text = (storage.foldername(name))[1])
with check (bucket_id = 'progress-photos' and auth.uid()::text = (storage.foldername(name))[1]);

-- 8. Personalization Engine & Multi-User Plan Tables (PROJECT RECOMP)
create table if not exists public.user_fitness_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  age jsonb,
  sex_for_calculation jsonb not null,
  height_cm jsonb,
  current_weight_kg jsonb,
  waist_in jsonb,
  experience_level jsonb not null,
  recent_break_weeks jsonb not null,
  injuries_or_limitations jsonb not null default '[]'::jsonb,
  injury_details text,
  activity_level jsonb not null,
  sleep_bracket jsonb not null,
  dietary_pattern jsonb not null,
  food_budget jsonb not null,
  supplement_preference jsonb not null,
  training_location jsonb not null,
  equipment jsonb not null default '[]'::jsonb,
  preferred_days jsonb not null,
  session_duration_minutes jsonb not null,
  preferred_workout_time jsonb not null,
  primary_goal jsonb not null,
  secondary_goals jsonb not null default '[]'::jsonb,
  physique_preference jsonb not null,
  priority_muscles jsonb not null default '[]'::jsonb,
  onboarding_completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.onboarding_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  schema_version int not null default 1,
  answers jsonb not null,
  answered_at timestamptz not null default now()
);

create table if not exists public.fitness_plan_versions (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  version_number int not null,
  generated_at timestamptz not null default now(),
  goal text not null,
  training_split text not null,
  weekly_schedule jsonb not null,
  exercise_plan jsonb not null default '[]'::jsonb,
  calorie_target jsonb not null,
  protein_target jsonb not null,
  carbohydrate_target jsonb not null,
  fat_target jsonb not null,
  cardio_plan jsonb not null,
  recovery_plan jsonb not null,
  reasoning jsonb not null,
  status text not null check (status in ('active', 'archived'))
);

create table if not exists public.user_plan_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  preferred_training_days jsonb,
  excluded_food_ids jsonb not null default '[]'::jsonb,
  exercise_substitutions jsonb not null default '{}'::jsonb,
  custom_targets jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.plan_adjustment_history (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  field text not null,
  previous_value text not null,
  new_value text not null,
  reason text not null,
  triggering_data text not null,
  user_approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Cross-device full workspace snapshot sync per authenticated user
create table if not exists public.user_sync_snapshots (
  user_id uuid primary key references public.users(id) on delete cascade,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_fitness_profiles enable row level security;
alter table public.onboarding_answers enable row level security;
alter table public.fitness_plan_versions enable row level security;
alter table public.user_plan_preferences enable row level security;
alter table public.plan_adjustment_history enable row level security;
alter table public.user_sync_snapshots enable row level security;

drop policy if exists "Users manage own fitness profile" on public.user_fitness_profiles;
create policy "Users manage own fitness profile" on public.user_fitness_profiles for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own onboarding answers" on public.onboarding_answers;
create policy "Users manage own onboarding answers" on public.onboarding_answers for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own plan versions" on public.fitness_plan_versions;
create policy "Users manage own plan versions" on public.fitness_plan_versions for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own plan preferences" on public.user_plan_preferences;
create policy "Users manage own plan preferences" on public.user_plan_preferences for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own plan adjustment history" on public.plan_adjustment_history;
create policy "Users manage own plan adjustment history" on public.plan_adjustment_history for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own sync snapshots" on public.user_sync_snapshots;
create policy "Users manage own sync snapshots" on public.user_sync_snapshots for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Explicit role grants required when executing SQL in Supabase projects without default table grants
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
