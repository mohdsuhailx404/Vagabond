# Vagabond — Personal Fitness & Body Recomposition Platform

A single-user, offline-first Next.js App Router Progressive Web App (PWA) preconfigured with your 5-day hypertrophy split, Indian budget-friendly food database, progressive overload engine, body recomposition analytics, recovery tracker, and 12-week transformation programme.

## Features Implemented

1. **Command Centre Dashboard (`/`)**: Today's workout preview + one-click Start Workout, live daily nutrition & hydration bars, body composition baseline vs current trends, daily habits, weekly overview, quick-action modals, and Smart Fitness Assistant insights.
2. **Workout Management System (`/workout`)**: Preconfigured Mon–Sat split (Thursday Active Recovery & Sunday Complete Rest marked non-compulsory), 4-week onboarding adaptation phase, one-handed mobile set logging (Weight, Reps/Duration, RIR 0–5), configurable Rest Timer with automatic trigger on set completion, double-progression overload suggestions (requires explicit user confirmation), custom exercises, swap/reorder/skip, and session history.
3. **Nutrition & Budget Tracker (`/nutrition`)**: Searchable Indian food database with clear raw vs cooked labels, 6 meal categories, preconfigured & custom meal templates with dynamically computed macros, custom food creation, copy-previous-day meals, and a grocery price + **Cost per 20g Protein** analyzer.
4. **Body Progress & Analytics (`/progress`)**: Weight + optional circumference measurements, 6 Recharts visualizations (Weight, Waist/Chest, Strength & Est. 1RM, Weekly Adherence, Daily Protein/Calories, Sleep) with weekly/monthly/custom date ranges, unaltered progress photo uploads (Front/Side/Back) with chronological side-by-side comparison, and actual vs estimated 1RM Personal Records.
5. **Recovery, Cardio & Habits (`/recovery`)**: Sleep duration & 1–5 subjective recovery ratings, rule-based readiness recommendations, quick water logging, cardio logger with preconfigured Tue/Thu/Sun walking/jogging shortcuts, daily habit checklist + custom habits, and opt-in browser reminders.
6. **12-Week Programme & Smart Assistant (`/goals`)**: 4-phase transformation tracker (Adaptation, Foundation, Development, Evaluation), 7 physique priorities, editable goals, and transparent rule-based assistant analysis.
7. **Settings, Export & Offline Sync (`/settings`)**: Dark/Light theme toggle, editable nutritional/lifestyle targets, JSON backup export/import, Workouts & Nutrition CSV exports, and offline-first IndexedDB storage with optional Supabase sync.

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. All initial profile data, workout split, foods, templates, habits, and starting measurements (67 kg, 32" waist, 163 cm) seed automatically into IndexedDB on first load.

## Optional Supabase Cloud Sync & Google Sign-In

1. Create a Supabase project.
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor to create all relational tables, `user_sync_snapshots`, Row-Level Security policies (`auth.uid() = user_id`), and the private `progress-photos` Storage bucket.
3. To enable **Google Sign-In**, enable the **Google** provider under **Supabase Dashboard → Authentication → Providers** and add your Vercel deployment URL (e.g. `https://vagabond-ebon.vercel.app`) to **Authentication → URL Configuration → Redirect URLs**.
4. Copy `.env.example` to `.env.local` (and add to Vercel Project Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

When configured, signing in with Google isolates each person's account and syncs workouts, meals, measurements, and personalized plans across all logged-in devices. When unconfigured, multi-profile switching still works locally with isolated IndexedDB databases per profile.

## PWA & Offline Use

- `public/manifest.json` and `public/sw.js` enable installation on desktop and mobile ("Add to Home Screen") and cache the app shell for offline gym logging.

## Deployment (Vercel)

1. Push this repository to GitHub/GitLab/Bitbucket (or run `vercel` CLI).
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Project Environment Variables if using cloud sync.
3. Build command: `npm run build` · Output: Next.js App Router default.
