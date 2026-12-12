import {
  BodyMeasurement,
  DayOfWeek,
  Exercise,
  FoodLogEntry,
  OverloadSuggestion,
  PersonalRecord,
  RecoveryLog,
  SmartInsight,
  UserProfile,
  WorkoutDay,
  WorkoutSession,
} from '@/types/fitness';
import { TWELVE_WEEK_PHASES } from '@/data/seed';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayOfWeekFromDate(date: Date = new Date()): DayOfWeek {
  const days: DayOfWeek[] = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ];
  return days[date.getDay()];
}

export function getWeekStartISO(date: Date = new Date()): string {
  const copy = new Date(date);
  const day = copy.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return formatDateISO(copy);
}

export function getLastNDaysISOs(n: number, endDate: Date = new Date()): string[] {
  const res: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(d.getDate() - i);
    res.push(formatDateISO(d));
  }
  return res;
}

export function daysBetweenISO(startISO: string, endISO: string): number {
  const s = new Date(`${startISO}T00:00:00`);
  const e = new Date(`${endISO}T00:00:00`);
  return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
}

export function getProgrammeProgress(profile: UserProfile, sessions: WorkoutSession[], todayISO: string) {
  const elapsedDays = Math.max(0, daysBetweenISO(profile.programmeStartDate, todayISO));
  const currentWeek = Math.min(12, Math.max(1, Math.floor(elapsedDays / 7) + 1));
  const remainingDays = Math.max(0, 84 - elapsedDays);
  const phase =
    TWELVE_WEEK_PHASES.find((p) => p.weeks.includes(currentWeek)) ??
    TWELVE_WEEK_PHASES[TWELVE_WEEK_PHASES.length - 1];

  const weeklyTarget = Math.max(1, profile.trainingFrequencyDays || 5);
  const completedCompulsorySessions = sessions.filter((s) => s.status === 'completed').length;
  const elapsedWeeks = Math.max(1, Math.min(12, Math.ceil((elapsedDays + 1) / 7)));
  const expectedSessionsSoFar = Math.min(weeklyTarget * 12, elapsedWeeks * weeklyTarget);
  const adherencePct =
    expectedSessionsSoFar > 0
      ? Math.min(100, Math.round((completedCompulsorySessions / expectedSessionsSoFar) * 100))
      : 0;

  const onboardingWeek = profile.onboardingEnabled
    ? profile.onboardingWeekOverride ?? (currentWeek <= 4 ? currentWeek : null)
    : null;

  return {
    elapsedDays,
    currentWeek,
    remainingDays,
    phase,
    completedCompulsorySessions,
    expectedSessionsSoFar,
    adherencePct,
    onboardingWeek,
  };
}

export function getOnboardingGuidance(onboardingWeek: number | null, profile: UserProfile) {
  if (!onboardingWeek) return null;
  if (onboardingWeek === 1) {
    return {
      week: 1,
      title: 'Onboarding Week 1 — Re-acclimation',
      detail: `Use ~${profile.onboardingWeek1WeightPct}% (70–80%) of prior working weights and reduce sets by ${profile.onboardingWeek1SetReduction} where needed. Keep 2–3 RIR.`,
      setReduction: profile.onboardingWeek1SetReduction,
      weightMultiplier: profile.onboardingWeek1WeightPct / 100,
    };
  }
  if (onboardingWeek === 2) {
    return {
      week: 2,
      title: 'Onboarding Week 2 — Volume Return',
      detail: 'Gradually return to full prescribed working sets while keeping 2–3 RIR and crisp form.',
      setReduction: 0,
      weightMultiplier: 0.9,
    };
  }
  if (onboardingWeek === 3) {
    return {
      week: 3,
      title: 'Onboarding Week 3 — Overload Resumes',
      detail: 'Resume full double-progression overload across all compounds and isolations (1–3 RIR).',
      setReduction: 0,
      weightMultiplier: 1,
    };
  }
  return {
    week: 4,
    title: 'Onboarding Week 4 — Performance & Recovery Review',
    detail: 'Audit strength baselines, soreness, sleep, and waist measurements before Phase 2.',
    setReduction: 0,
    weightMultiplier: 1,
  };
}

export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  const clampedReps = Math.min(reps, 15);
  return Math.round(weightKg * (1 + clampedReps / 30) * 10) / 10;
}

export function computePersonalRecords(sessions: WorkoutSession[]): PersonalRecord[] {
  const byExercise = new Map<string, PersonalRecord>();

  const ordered = [...sessions]
    .filter((s) => s.status === 'completed' || s.status === 'incomplete_saved')
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const session of ordered) {
    for (const ex of session.exercises) {
      for (const set of ex.sets) {
        if (!set.completed || set.isWarmup || set.weightKg <= 0 || set.reps <= 0) continue;
        const est1rm = estimateOneRepMax(set.weightKg, set.reps);
        const existing = byExercise.get(ex.exerciseId);
        if (!existing) {
          byExercise.set(ex.exerciseId, {
            id: `pr-${ex.exerciseId}`,
            exerciseId: ex.exerciseId,
            highestWeightKg: set.weightKg,
            highestWeightReps: set.reps,
            highestWeightDate: session.date,
            bestRepsAtWeight: set.reps,
            bestRepsWeightKg: set.weightKg,
            bestRepsDate: session.date,
            estimatedOneRmKg: est1rm,
            estimatedOneRmDate: session.date,
          });
        } else {
          if (
            set.weightKg > existing.highestWeightKg ||
            (set.weightKg === existing.highestWeightKg && set.reps > existing.highestWeightReps)
          ) {
            existing.highestWeightKg = set.weightKg;
            existing.highestWeightReps = set.reps;
            existing.highestWeightDate = session.date;
          }
          if (
            set.reps > existing.bestRepsAtWeight ||
            (set.reps === existing.bestRepsAtWeight && set.weightKg > existing.bestRepsWeightKg)
          ) {
            existing.bestRepsAtWeight = set.reps;
            existing.bestRepsWeightKg = set.weightKg;
            existing.bestRepsDate = session.date;
          }
          if (est1rm > existing.estimatedOneRmKg) {
            existing.estimatedOneRmKg = est1rm;
            existing.estimatedOneRmDate = session.date;
          }
        }
      }
    }
  }

  return Array.from(byExercise.values());
}

export function computeDoubleProgressionSuggestion(
  exercise: Exercise,
  sessions: WorkoutSession[],
  repRangeMax: number,
  prescribedSets: number,
  isTimeBased?: boolean
): OverloadSuggestion | null {
  if (isTimeBased) return null;

  const relevantSessions = [...sessions]
    .filter((s) => s.status === 'completed')
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const session of relevantSessions) {
    const entry = session.exercises.find((e) => e.exerciseId === exercise.id && !e.skipped);
    if (!entry) continue;
    const workingSets = entry.sets.filter((s) => s.completed && !s.isWarmup && s.weightKg > 0);
    if (workingSets.length === 0) continue;

    const topWeight = Math.max(...workingSets.map((s) => s.weightKg));
    const setsAtTop = workingSets.filter((s) => s.weightKg >= topWeight);
    const allHitCeiling =
      setsAtTop.length >= Math.min(prescribedSets, entry.prescribedSets) &&
      setsAtTop.every((s) => s.reps >= repRangeMax && s.rir >= 1);

    if (allHitCeiling) {
      const increment =
        exercise.category === 'compound' || exercise.category === 'machine_compound' ? 2.5 : 1.25;
      const suggestedWeightKg = Math.round((topWeight + increment) * 4) / 4;
      return {
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        shouldIncrease: true,
        currentWeightKg: topWeight,
        suggestedWeightKg,
        reason: `Hit ${repRangeMax}+ reps across ${setsAtTop.length} sets at ${topWeight} kg with ≥1 RIR on ${session.date}.`,
        lastSessionDate: session.date,
      };
    }

    return {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      shouldIncrease: false,
      currentWeightKg: topWeight,
      suggestedWeightKg: topWeight,
      reason: `Keep building reps toward ${repRangeMax} across all ${prescribedSets} sets at ${topWeight} kg.`,
      lastSessionDate: session.date,
    };
  }

  return null;
}

export function getPreviousExercisePerformance(exerciseId: string, sessions: WorkoutSession[]) {
  const ordered = [...sessions]
    .filter((s) => s.status === 'completed' || s.status === 'incomplete_saved')
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const s of ordered) {
    const entry = s.exercises.find((e) => e.exerciseId === exerciseId && !e.skipped);
    if (entry && entry.sets.some((st) => st.completed)) {
      return {
        date: s.date,
        sets: entry.sets.filter((st) => st.completed),
      };
    }
  }
  return null;
}

export function computeSessionVolume(session: WorkoutSession): number {
  let total = 0;
  for (const ex of session.exercises) {
    if (ex.skipped) continue;
    for (const s of ex.sets) {
      if (s.completed && !s.isWarmup) {
        total += s.weightKg * s.reps;
      }
    }
  }
  return Math.round(total);
}

export function generateRecoveryInsights(
  recoveryLogs: RecoveryLog[],
  sessions: WorkoutSession[],
  workoutDays: WorkoutDay[],
  todayISO: string
): { title: string; message: string; tone: 'positive' | 'caution' | 'neutral' }[] {
  const insights: { title: string; message: string; tone: 'positive' | 'caution' | 'neutral' }[] = [];
  const sortedLogs = [...recoveryLogs].sort((a, b) => b.date.localeCompare(a.date));
  const latest = sortedLogs[0];

  if (!latest) {
    insights.push({
      title: 'Log Today’s Recovery Check-in',
      message: 'Record your sleep duration, soreness, fatigue, and water intake to unlock tailored readiness guidance.',
      tone: 'neutral',
    });
    return insights;
  }

  if (latest.sleepHours < 6.5 && latest.fatigueLevel >= 4) {
    insights.push({
      title: 'Low Sleep + Elevated Fatigue',
      message: `Your latest sleep was ${latest.sleepHours}h with fatigue ${latest.fatigueLevel}/5. Consider keeping 2–3 RIR today and trimming 1 accessory set if bar speed drops.`,
      tone: 'caution',
    });
  }

  const recentTwo = sortedLogs.slice(0, 2);
  if (recentTwo.length === 2 && recentTwo.every((l) => l.muscleSoreness >= 4)) {
    insights.push({
      title: 'Persistent Muscle Soreness',
      message: 'Soreness has been 4+/5 across consecutive logs. Prioritize hydration, 10 min mobility, and avoid pushing sets to 0 RIR.',
      tone: 'caution',
    });
  }

  // Check missed compulsory workouts over past 7 days
  const last7 = getLastNDaysISOs(7, new Date(`${todayISO}T00:00:00`));
  const compulsoryDayNames = new Set(workoutDays.filter((d) => d.isCompulsory).map((d) => d.dayOfWeek));
  let scheduledCompulsoryCount = 0;
  let completedCount = 0;
  for (const iso of last7) {
    const dow = getDayOfWeekFromDate(new Date(`${iso}T00:00:00`));
    if (compulsoryDayNames.has(dow)) scheduledCompulsoryCount++;
    if (sessions.some((s) => s.date === iso && s.status === 'completed' && compulsoryDayNames.has(s.dayOfWeek))) {
      completedCount++;
    }
  }
  if (scheduledCompulsoryCount - completedCount >= 2 && sessions.length > 0) {
    insights.push({
      title: 'Missed Sessions Detected',
      message: 'Do not double up workouts to catch up. Return calmly to today’s scheduled split and rebuild rhythm.',
      tone: 'neutral',
    });
  }

  if (latest.sleepHours >= 7 && latest.fatigueLevel <= 2 && latest.muscleSoreness <= 3) {
    insights.push({
      title: 'Strong Training Readiness',
      message: `Sleep (${latest.sleepHours}h) and low fatigue (${latest.fatigueLevel}/5) support full working sets and double-progression focus today.`,
      tone: 'positive',
    });
  }

  if (insights.length === 0) {
    insights.push({
      title: 'Steady Baseline Recovery',
      message: `Readiness ${latest.readinessScore}/5. Stick to prescribed sets with 1–3 RIR and prioritize protein + hydration.`,
      tone: 'positive',
    });
  }

  return insights;
}

export function generateSmartAssistantInsights(params: {
  profile: UserProfile;
  exercises: Exercise[];
  workoutSessions: WorkoutSession[];
  foodLogs: FoodLogEntry[];
  bodyMeasurements: BodyMeasurement[];
  recoveryLogs: RecoveryLog[];
  todayISO: string;
}): SmartInsight[] {
  const { profile, exercises, workoutSessions, foodLogs, bodyMeasurements, recoveryLogs, todayISO } = params;
  const insights: SmartInsight[] = [];

  const completedSessions = [...workoutSessions]
    .filter((s) => s.status === 'completed')
    .sort((a, b) => a.date.localeCompare(b.date));

  // 1. Pressing plateau detection (3 consecutive sessions without load or total-rep gain)
  const priorityPressIds = [
    'ex-machine-chest-press',
    'ex-incline-db-press',
    'ex-incline-machine-chest-press',
    'ex-flat-db-press',
    'ex-seated-shoulder-press-machine',
  ];
  for (const exId of priorityPressIds) {
    const ex = exercises.find((e) => e.id === exId);
    if (!ex) continue;
    const history: { date: string; topWeight: number; volume: number }[] = [];
    for (const s of completedSessions) {
      const entry = s.exercises.find((e) => e.exerciseId === exId && !e.skipped);
      if (!entry) continue;
      const sets = entry.sets.filter((st) => st.completed && !st.isWarmup && st.weightKg > 0);
      if (sets.length === 0) continue;
      history.push({
        date: s.date,
        topWeight: Math.max(...sets.map((st) => st.weightKg)),
        volume: sets.reduce((sum, st) => sum + st.weightKg * st.reps, 0),
      });
    }
    if (history.length >= 3) {
      const last3 = history.slice(-3);
      const noWeightGain = last3[2].topWeight <= last3[0].topWeight && last3[1].topWeight <= last3[0].topWeight;
      const noVolumeGain = last3[2].volume <= last3[0].volume;
      if (noWeightGain && noVolumeGain) {
        insights.push({
          id: `insight-plateau-${exId}`,
          severity: 'warning',
          category: 'strength',
          title: `${ex.name} has plateaued across 3 sessions`,
          observation: `Top weight (${last3[2].topWeight} kg) and working volume did not increase across your last 3 logged sessions.`,
          recommendation: 'Verify sleep (target 7.5h), hit ≥120g protein, rest a full 2–2.5 min between pressing sets, and focus on adding 1 clean rep on set 1.',
          dataPoints: last3.map((h) => `${h.date}: ${h.topWeight}kg`).join(' → '),
        });
      }
    }
  }

  // 2. Protein consistency check over last 4 logged days
  const dailyFoodTotals = new Map<string, { protein: number; calories: number }>();
  for (const log of foodLogs) {
    const cur = dailyFoodTotals.get(log.date) ?? { protein: 0, calories: 0 };
    cur.protein += log.protein;
    cur.calories += log.calories;
    dailyFoodTotals.set(log.date, cur);
  }
  const loggedDates = Array.from(dailyFoodTotals.keys()).sort();
  if (loggedDates.length >= 4) {
    const last4 = loggedDates.slice(-4);
    const lowProteinDays = last4.filter((d) => (dailyFoodTotals.get(d)?.protein ?? 0) < profile.proteinTargetMin);
    if (lowProteinDays.length >= 3) {
      const avgP = Math.round(
        last4.reduce((sum, d) => sum + (dailyFoodTotals.get(d)?.protein ?? 0), 0) / 4
      );
      insights.push({
        id: 'insight-low-protein',
        severity: 'warning',
        category: 'nutrition',
        title: `Protein below ${profile.proteinTargetMin}g target recently`,
        observation: `In your last 4 logged food days, ${lowProteinDays.length} days fell below ${profile.proteinTargetMin}g (4-day avg: ${avgP}g).`,
        recommendation: 'Add 50g dry soy chunks (+26g protein) or 3–4 whole eggs (+19–25g) + 200g curd (+7g) to close the gap affordably.',
        dataPoints: last4.map((d) => `${d}: ${Math.round(dailyFoodTotals.get(d)!.protein)}g`).join(', '),
      });
    }
  }

  // 3. Body Recomposition checks (waist vs weight vs strength)
  const measurementsWithWaist = [...bodyMeasurements]
    .filter((m) => typeof m.waistIn === 'number' && m.waistIn > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (measurementsWithWaist.length >= 2) {
    const first = measurementsWithWaist[0];
    const latest = measurementsWithWaist[measurementsWithWaist.length - 1];
    const waistDelta = (latest.waistIn ?? 0) - (first.waistIn ?? 0);
    const weightDelta = latest.weightKg - first.weightKg;

    if (waistDelta <= -0.25 && completedSessions.length >= 2) {
      insights.push({
        id: 'insight-recomp-waist-down',
        severity: 'positive',
        category: 'body_comp',
        title: 'Waist trending down — recomposition on track',
        observation: `Waist moved from ${first.waistIn}" to ${latest.waistIn}" (${waistDelta.toFixed(1)}") across recorded check-ins.`,
        recommendation: 'Maintain current 2,200–2,300 kcal intake and keep pushing double progression.',
        dataPoints: `${first.date}: ${first.waistIn}" → ${latest.date}: ${latest.waistIn}"`,
      });
    } else if (weightDelta >= 0.4 && Math.abs(waistDelta) <= 0.25) {
      insights.push({
        id: 'insight-lean-gain',
        severity: 'positive',
        category: 'body_comp',
        title: 'Body weight rising with stable waist',
        observation: `Weight changed by +${weightDelta.toFixed(1)} kg while waist stayed steady around ${latest.waistIn}".`,
        recommendation: 'This points to quality lean tissue / glycogen gain without excess abdominal fat. Stay consistent.',
        dataPoints: `${first.weightKg}kg (${first.waistIn}") → ${latest.weightKg}kg (${latest.waistIn}")`,
      });
    }
  }

  // 4. Sleep consistently low
  const recentRecovery = [...recoveryLogs].sort((a, b) => a.date.localeCompare(b.date)).slice(-5);
  if (recentRecovery.length >= 3) {
    const avgSleep = recentRecovery.reduce((s, r) => s + r.sleepHours, 0) / recentRecovery.length;
    if (avgSleep < 6.5) {
      insights.push({
        id: 'insight-sleep-low',
        severity: 'warning',
        category: 'recovery',
        title: `Sleep averaging ${avgSleep.toFixed(1)}h across recent logs`,
        observation: `Your last ${recentRecovery.length} sleep logs average below 6.5 hours, which can blunt hypertrophy and pressing recovery.`,
        recommendation: 'After your ~8 PM workout, aim for lights-out by 11:30 PM to build toward 7.5 hours.',
        dataPoints: recentRecovery.map((r) => `${r.date}: ${r.sleepHours}h`).join(', '),
      });
    }
  }

  // 5. Training frequency check (last 14 days)
  const last14 = getLastNDaysISOs(14, new Date(`${todayISO}T00:00:00`));
  if (completedSessions.length >= 1) {
    const firstSessionDate = completedSessions[0].date;
    if (daysBetweenISO(firstSessionDate, todayISO) >= 7) {
      const recent14Count = completedSessions.filter((s) => last14.includes(s.date)).length;
      if (recent14Count < 6) {
        insights.push({
          id: 'insight-frequency-drop',
          severity: 'info',
          category: 'consistency',
          title: 'Training frequency below 5 sessions/week target',
          observation: `Logged ${recent14Count} completed sessions over the past 14 days (target: ~10 compulsory sessions).`,
          recommendation: 'Stick to the 8 PM routine on Mon/Tue/Wed/Fri/Sat. Consistency beats intensity spikes.',
          dataPoints: `${recent14Count} sessions in last 14 days`,
        });
      }
    }
  }

  if (insights.length === 0) {
    insights.push({
      id: 'insight-baseline',
      severity: 'info',
      category: 'consistency',
      title: 'Assistant ready — collecting your training & diet data',
      observation: 'All observations are strictly calculated from your logged workouts, meals, measurements, and sleep.',
      recommendation: 'Log your first gym session at ~8 PM, record your meals, and update morning weight/sleep to generate live trend insights.',
      dataPoints: `${completedSessions.length} workouts · ${foodLogs.length} food logs · ${bodyMeasurements.length} weigh-ins`,
    });
  }

  return insights;
}

export function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function sessionsToCsv(sessions: WorkoutSession[], exercises: Exercise[]): string {
  const exMap = new Map(exercises.map((e) => [e.id, e.name]));
  const rows = [
    ['Date', 'Day', 'Workout Title', 'Status', 'Exercise', 'Set', 'Weight (kg)', 'Reps', 'Duration (s)', 'RIR', 'Completed'].join(','),
  ];
  for (const s of sessions) {
    for (const entry of s.exercises) {
      const name = (exMap.get(entry.exerciseId) ?? entry.exerciseId).replace(/"/g, '""');
      for (const st of entry.sets) {
        rows.push(
          [
            s.date,
            s.dayOfWeek,
            `"${s.title.replace(/"/g, '""')}"`,
            s.status,
            `"${name}"`,
            st.setNumber,
            st.weightKg,
            st.reps,
            st.durationSeconds ?? '',
            st.rir,
            st.completed ? 'Yes' : 'No',
          ].join(',')
        );
      }
    }
  }
  return rows.join('\n');
}

export function foodLogsToCsv(foodLogs: FoodLogEntry[]): string {
  const rows = [
    ['Date', 'Meal Category', 'Food', 'Quantity', 'Serving', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Cost (INR)'].join(','),
  ];
  for (const f of foodLogs) {
    rows.push(
      [
        f.date,
        `"${f.mealCategory}"`,
        `"${f.foodName.replace(/"/g, '""')}"`,
        f.quantity,
        `"${f.servingLabel.replace(/"/g, '""')}"`,
        f.calories,
        f.protein,
        f.carbs,
        f.fat,
        f.estimatedCostInr ?? '',
      ].join(',')
    );
  }
  return rows.join('\n');
}
