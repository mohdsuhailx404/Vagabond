'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  History,
  Info,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  SkipForward,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  Wrench,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import {
  computeDoubleProgressionSuggestion,
  computeSessionVolume,
  getOnboardingGuidance,
  getPreviousExercisePerformance,
  getProgrammeProgress,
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
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { ExerciseIllustration } from '@/components/ExerciseIllustration';
import { Exercise, ExerciseCategory, MuscleGroup, WorkoutDay, WorkoutSession } from '@/types/fitness';

type WorkoutTab = 'session' | 'planner' | 'history';

export default function WorkoutPage() {
  const {
    todayISO,
    profile,
    exercises,
    workoutDays,
    workoutSessions,
    personalRecords,
    activeSession,
    startWorkoutSession,
    resumeWorkoutSession,
    updateActiveSession,
    completeActiveSession,
    saveIncompleteActiveSession,
    deleteWorkoutSession,
    updateWorkoutDay,
    addCustomExercise,
    startRestTimer,
    updateProfile,
  } = useVagabond();

  const [tab, setTab] = useState<WorkoutTab>(activeSession ? 'session' : 'session');
  const [selectedDayId, setSelectedDayId] = useState<string>(workoutDays[0]?.id ?? 'day-monday');
  const [expandedCuesId, setExpandedCuesId] = useState<string | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');
  const [appliedSuggestions, setAppliedSuggestions] = useState<Record<string, boolean>>({});

  // Modals
  const [replaceModal, setReplaceModal] = useState<{
    mode: 'session' | 'plan';
    dayId?: string;
    index: number;
  } | null>(null);
  const [addExModal, setAddExModal] = useState<{ mode: 'session' | 'plan'; dayId?: string } | null>(null);
  const [selectedPickExId, setSelectedPickExId] = useState(exercises[0]?.id ?? '');
  const [customExModalOpen, setCustomExModalOpen] = useState(false);
  const [customExName, setCustomExName] = useState('');
  const [customExMuscle, setCustomExMuscle] = useState<MuscleGroup>('Chest');
  const [customExCategory, setCustomExCategory] = useState<ExerciseCategory>('machine_compound');
  const [customExEquip, setCustomExEquip] = useState('');
  const [customExRest, setCustomExRest] = useState('90');
  const [inspectSession, setInspectSession] = useState<WorkoutSession | null>(null);

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const prMap = useMemo(() => new Map(personalRecords.map((p) => [p.exerciseId, p])), [personalRecords]);
  const prog = useMemo(
    () => getProgrammeProgress(profile, workoutSessions, todayISO),
    [profile, workoutSessions, todayISO]
  );
  const onboarding = useMemo(
    () => getOnboardingGuidance(prog.onboardingWeek, profile),
    [prog.onboardingWeek, profile]
  );

  const selectedPlanDay = useMemo(
    () => workoutDays.find((d) => d.id === selectedDayId) ?? workoutDays[0],
    [workoutDays, selectedDayId]
  );

  // Active Session Handlers
  const updateSetField = async (
    exIdx: number,
    setIdx: number,
    patch: Partial<{ weightKg: number; reps: number; durationSeconds: number; rir: number; completed: boolean }>
  ) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((entry, idx) => {
      if (idx !== exIdx) return entry;
      const nextSets = entry.sets.map((st, sIdx) =>
        sIdx === setIdx ? { ...st, ...patch, loggedAt: new Date().toISOString() } : st
      );
      return { ...entry, sets: nextSets };
    });
    await updateActiveSession({ ...activeSession, exercises: nextExercises });
  };

  const toggleSetComplete = async (exIdx: number, setIdx: number) => {
    if (!activeSession) return;
    const entry = activeSession.exercises[exIdx];
    const targetSet = entry.sets[setIdx];
    const nextDone = !targetSet.completed;
    await updateSetField(exIdx, setIdx, { completed: nextDone });
    if (nextDone) {
      const ex = exerciseMap.get(entry.exerciseId);
      startRestTimer(entry.restSeconds, ex?.name ?? 'Exercise');
    }
  };

  const addSetToSessionExercise = async (exIdx: number) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((entry, idx) => {
      if (idx !== exIdx) return entry;
      const lastSet = entry.sets[entry.sets.length - 1];
      const newSet = {
        id: `set-${activeSession.id}-${entry.exerciseId}-${entry.sets.length + 1}-${Date.now()}`,
        sessionId: activeSession.id,
        exerciseId: entry.exerciseId,
        setNumber: entry.sets.length + 1,
        weightKg: lastSet?.weightKg ?? 0,
        reps: lastSet?.reps ?? entry.repRangeMin,
        durationSeconds: entry.isTimeBased ? lastSet?.durationSeconds ?? entry.repRangeMin : undefined,
        rir: lastSet?.rir ?? 2,
        completed: false,
        loggedAt: new Date().toISOString(),
      };
      return { ...entry, sets: [...entry.sets, newSet], prescribedSets: entry.sets.length + 1 };
    });
    await updateActiveSession({ ...activeSession, exercises: nextExercises });
  };

  const removeLastSetFromSessionExercise = async (exIdx: number) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((entry, idx) => {
      if (idx !== exIdx || entry.sets.length <= 1) return entry;
      return {
        ...entry,
        sets: entry.sets.slice(0, -1),
        prescribedSets: Math.max(1, entry.sets.length - 1),
      };
    });
    await updateActiveSession({ ...activeSession, exercises: nextExercises });
  };

  const applyOverloadWeight = async (exIdx: number, newWeight: number, exerciseId: string) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((entry, idx) => {
      if (idx !== exIdx) return entry;
      return {
        ...entry,
        sets: entry.sets.map((st) => (st.completed ? st : { ...st, weightKg: newWeight })),
      };
    });
    await updateActiveSession({ ...activeSession, exercises: nextExercises });
    setAppliedSuggestions((prev) => ({ ...prev, [exerciseId]: true }));
  };

  const toggleSkipExercise = async (exIdx: number) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((entry, idx) =>
      idx === exIdx ? { ...entry, skipped: !entry.skipped } : entry
    );
    await updateActiveSession({ ...activeSession, exercises: nextExercises });
  };

  const moveSessionExercise = async (exIdx: number, dir: -1 | 1) => {
    if (!activeSession) return;
    const target = exIdx + dir;
    if (target < 0 || target >= activeSession.exercises.length) return;
    const arr = [...activeSession.exercises];
    [arr[exIdx], arr[target]] = [arr[target], arr[exIdx]];
    const reindexed = arr.map((e, i) => ({ ...e, orderIndex: i + 1 }));
    await updateActiveSession({ ...activeSession, exercises: reindexed });
  };

  const updateSessionExerciseMeta = async (
    exIdx: number,
    patch: Partial<{ notes: string; restSeconds: number }>
  ) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((entry, idx) =>
      idx === exIdx ? { ...entry, ...patch } : entry
    );
    await updateActiveSession({ ...activeSession, exercises: nextExercises });
  };

  const removeSessionExercise = async (exIdx: number) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises
      .filter((_, idx) => idx !== exIdx)
      .map((e, i) => ({ ...e, orderIndex: i + 1 }));
    await updateActiveSession({ ...activeSession, exercises: nextExercises });
  };

  // Planner Handlers
  const modifyPlanExercise = async (
    day: WorkoutDay,
    exIdx: number,
    patch: Partial<{ prescribedSets: number; repRangeMin: number; repRangeMax: number; restSeconds: number }>
  ) => {
    const nextExs = day.exercises.map((item, idx) => (idx === exIdx ? { ...item, ...patch } : item));
    await updateWorkoutDay({ ...day, exercises: nextExs });
  };

  const movePlanExercise = async (day: WorkoutDay, exIdx: number, dir: -1 | 1) => {
    const target = exIdx + dir;
    if (target < 0 || target >= day.exercises.length) return;
    const arr = [...day.exercises];
    [arr[exIdx], arr[target]] = [arr[target], arr[exIdx]];
    await updateWorkoutDay({
      ...day,
      exercises: arr.map((e, i) => ({ ...e, orderIndex: i + 1 })),
    });
  };

  const removePlanExercise = async (day: WorkoutDay, exIdx: number) => {
    const next = day.exercises
      .filter((_, idx) => idx !== exIdx)
      .map((e, i) => ({ ...e, orderIndex: i + 1 }));
    await updateWorkoutDay({ ...day, exercises: next });
  };

  const handleConfirmReplace = async () => {
    if (!replaceModal || !selectedPickExId) return;
    const chosen = exerciseMap.get(selectedPickExId);
    if (!chosen) return;

    if (replaceModal.mode === 'session' && activeSession) {
      const nextExercises = activeSession.exercises.map((entry, idx) =>
        idx === replaceModal.index
          ? {
              ...entry,
              exerciseId: chosen.id,
              restSeconds: chosen.defaultRestSeconds,
              sets: entry.sets.map((st) => ({ ...st, exerciseId: chosen.id })),
            }
          : entry
      );
      await updateActiveSession({ ...activeSession, exercises: nextExercises });
    } else if (replaceModal.mode === 'plan' && replaceModal.dayId) {
      const day = workoutDays.find((d) => d.id === replaceModal.dayId);
      if (day) {
        const nextExs = day.exercises.map((item, idx) =>
          idx === replaceModal.index
            ? { ...item, exerciseId: chosen.id, restSeconds: chosen.defaultRestSeconds }
            : item
        );
        await updateWorkoutDay({ ...day, exercises: nextExs });
      }
    }
    setReplaceModal(null);
  };

  const handleConfirmAddExercise = async () => {
    if (!addExModal || !selectedPickExId) return;
    const chosen = exerciseMap.get(selectedPickExId);
    if (!chosen) return;

    if (addExModal.mode === 'session' && activeSession) {
      const newEntry = {
        exerciseId: chosen.id,
        orderIndex: activeSession.exercises.length + 1,
        prescribedSets: 3,
        repRangeMin: 8,
        repRangeMax: 12,
        restSeconds: chosen.defaultRestSeconds,
        skipped: false,
        notes: '',
        sets: Array.from({ length: 3 }, (_, idx) => ({
          id: `set-${activeSession.id}-${chosen.id}-${idx + 1}-${Date.now()}`,
          sessionId: activeSession.id,
          exerciseId: chosen.id,
          setNumber: idx + 1,
          weightKg: 0,
          reps: 10,
          rir: 2,
          completed: false,
          loggedAt: new Date().toISOString(),
        })),
      };
      await updateActiveSession({
        ...activeSession,
        exercises: [...activeSession.exercises, newEntry],
      });
    } else if (addExModal.mode === 'plan' && addExModal.dayId) {
      const day = workoutDays.find((d) => d.id === addExModal.dayId);
      if (day) {
        const nextExs = [
          ...day.exercises,
          {
            id: `wpe-custom-${Date.now()}`,
            workoutDayId: day.id,
            exerciseId: chosen.id,
            orderIndex: day.exercises.length + 1,
            prescribedSets: 3,
            repRangeMin: 8,
            repRangeMax: 12,
            restSeconds: chosen.defaultRestSeconds,
          },
        ];
        await updateWorkoutDay({ ...day, exercises: nextExs });
      }
    }
    setAddExModal(null);
  };

  const handleCreateCustomExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customExName.trim()) return;
    const newEx: Exercise = {
      id: `ex-custom-${Date.now()}`,
      name: customExName.trim(),
      primaryMuscle: customExMuscle,
      secondaryMuscles: [],
      category: customExCategory,
      equipment: customExEquip.trim() || 'Gym Equipment',
      defaultRestSeconds: Math.max(30, parseInt(customExRest, 10) || 90),
      illustrationKey: 'chest-press',
      formCues: ['Control the eccentric, keep 1–3 RIR on working sets.'],
      isCustom: true,
    };
    await addCustomExercise(newEx);
    setSelectedPickExId(newEx.id);
    setCustomExName('');
    setCustomExEquip('');
    setCustomExModalOpen(false);
  };

  const completedHistory = useMemo(
    () => workoutSessions.filter((s) => s.status !== 'in_progress'),
    [workoutSessions]
  );

  return (
    <div className="space-y-6">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workout Management</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {profile.trainingFrequencyDays || workoutDays.filter((d) => d.isCompulsory).length}-day personalized split · Double progression · 1–3 RIR discipline
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {[
            { id: 'session', label: activeSession ? 'Live Session ●' : 'Train Now', icon: Dumbbell },
            { id: 'planner', label: 'Split & Planner', icon: Wrench },
            { id: 'history', label: `History (${completedHistory.length})`, icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as WorkoutTab)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Onboarding & RIR Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="emerald">4-Week Onboarding</Badge>
              <span className="text-xs font-semibold">
                {onboarding ? onboarding.title : 'Full Overload Phase'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {onboarding
                ? onboarding.detail
                : 'Onboarding completed — full prescribed sets & progressive overload active.'}
            </p>
          </div>
          <Select
            className="w-full sm:w-32 h-8 text-xs shrink-0"
            aria-label="Onboarding week override"
            value={
              !profile.onboardingEnabled
                ? 'off'
                : profile.onboardingWeekOverride === null
                ? 'auto'
                : String(profile.onboardingWeekOverride)
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'off') {
                void updateProfile({ onboardingEnabled: false });
              } else if (v === 'auto') {
                void updateProfile({ onboardingEnabled: true, onboardingWeekOverride: null });
              } else {
                void updateProfile({ onboardingEnabled: true, onboardingWeekOverride: parseInt(v, 10) });
              }
            }}
          >
            <option value="auto">Auto (W{prog.currentWeek})</option>
            <option value="1">Week 1 (75%)</option>
            <option value="2">Week 2 (Full Sets)</option>
            <option value="3">Week 3 (Overload)</option>
            <option value="4">Week 4 (Review)</option>
            <option value="off">Off</option>
          </Select>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex items-start gap-3">
          <Info className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
          <div className="text-xs space-y-0.5">
            <div className="font-semibold">Intensity & Rest Protocol</div>
            <p className="text-[var(--text-secondary)]">
              Maintain <strong className="text-[var(--text-primary)]">1–3 RIR</strong> on working sets. Rest presets: Compounds 2–3 min · Machine compounds 90–150s · Isolations 60–90s · Abs 45–60s.
            </p>
          </div>
        </div>
      </div>

      {/* TAB 1: ACTIVE SESSION / TRAIN NOW */}
      {tab === 'session' && (
        <>
          {!activeSession ? (
            <div className="space-y-4">
              {completedHistory.some((s) => s.status === 'incomplete_saved') && (
                <Card className="border-amber-500/30">
                  <CardHeader>
                    <CardTitle className="text-sm text-amber-400">Saved Incomplete Session(s)</CardTitle>
                    <CardDescription>Resume where you left off</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {completedHistory
                      .filter((s) => s.status === 'incomplete_saved')
                      .slice(0, 3)
                      .map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5"
                        >
                          <div>
                            <div className="text-sm font-semibold">{s.title}</div>
                            <div className="text-xs text-[var(--text-muted)]">{s.date}</div>
                          </div>
                          <Button size="sm" onClick={() => resumeWorkoutSession(s.id)}>
                            Resume
                          </Button>
                        </div>
                      ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Choose a Training Day to Start</CardTitle>
                  <CardDescription>
                    Select any day from your Vagabond split to launch an interactive one-handed workout session
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {workoutDays.map((day) => {
                    const totalSets = day.exercises.reduce(
                      (s, ex) => s + Math.max(1, ex.prescribedSets - (onboarding?.setReduction ?? 0)),
                      0
                    );
                    return (
                      <div
                        key={day.id}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant={day.isCompulsory ? 'accent' : 'outline'}>
                              {day.dayOfWeek.toUpperCase()}
                            </Badge>
                            {!day.isCompulsory && (
                              <span className="text-[11px] text-emerald-400 font-medium">
                                Not compulsory
                              </span>
                            )}
                          </div>
                          <div className="text-base font-semibold mt-2">{day.title}</div>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{day.focus}</p>
                          <div className="text-xs text-[var(--text-muted)] mt-2 flex items-center gap-3">
                            <span>
                              <Clock className="inline h-3 w-3 mr-1" />
                              {day.estimatedDurationMin} min
                            </span>
                            {totalSets > 0 && <span>{totalSets} sets</span>}
                          </div>
                        </div>
                        {day.exercises.length > 0 ? (
                          <Button
                            onClick={() => startWorkoutSession(day, todayISO)}
                            className="w-full"
                          >
                            <Play className="h-4 w-4" />
                            Start {day.title}
                          </Button>
                        ) : (
                          <div className="text-xs text-[var(--text-secondary)] rounded-xl bg-[var(--bg-muted)] p-2.5">
                            {day.cardioPrescription ?? 'Complete rest & light walking.'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Active Session Top Controls */}
              <Card className="border-[var(--accent)]/35">
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="accent">LIVE SESSION</Badge>
                      <span className="text-xs text-[var(--text-muted)]">{activeSession.date}</span>
                    </div>
                    <h2 className="text-lg font-bold mt-1">{activeSession.title}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Completed sets:{' '}
                      {activeSession.exercises.reduce(
                        (s, e) => s + e.sets.filter((st) => st.completed).length,
                        0
                      )}{' '}
                      /{' '}
                      {activeSession.exercises
                        .filter((e) => !e.skipped)
                        .reduce((s, e) => s + e.sets.length, 0)}{' '}
                      · Total volume: {computeSessionVolume(activeSession).toLocaleString()} kg
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedPickExId(exercises[0]?.id ?? '');
                        setAddExModal({ mode: 'session' });
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Exercise
                    </Button>
                    <Button size="sm" variant="secondary" onClick={saveIncompleteActiveSession}>
                      <PauseCircle className="h-3.5 w-3.5" />
                      Save Incomplete
                    </Button>
                    <Button size="sm" onClick={() => completeActiveSession(sessionNotes)}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete Workout
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Exercise Cards (One-Handed Friendly) */}
              <div className="space-y-4">
                {activeSession.exercises.map((entry, exIdx) => {
                  const ex = exerciseMap.get(entry.exerciseId);
                  if (!ex) return null;
                  const prevPerf = getPreviousExercisePerformance(ex.id, completedHistory);
                  const pr = prMap.get(ex.id);
                  const overload = computeDoubleProgressionSuggestion(
                    ex,
                    completedHistory,
                    entry.repRangeMax,
                    entry.prescribedSets,
                    entry.isTimeBased
                  );
                  const cuesOpen = expandedCuesId === ex.id;

                  return (
                    <Card
                      key={`${entry.exerciseId}-${exIdx}`}
                      className={entry.skipped ? 'opacity-60' : ''}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <ExerciseIllustration
                              illustrationKey={ex.illustrationKey}
                              muscle={ex.primaryMuscle}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-base font-bold truncate">{ex.name}</h3>
                                {entry.skipped && <Badge variant="warning">Skipped</Badge>}
                              </div>
                              <div className="text-xs text-[var(--text-secondary)] mt-0.5 flex flex-wrap gap-x-2">
                                <span>{ex.primaryMuscle}</span>
                                <span>·</span>
                                <span>
                                  Target: {entry.prescribedSets} × {entry.repRangeMin}–{entry.repRangeMax}
                                  {entry.isTimeBased ? 's' : ' reps'}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2 mt-1.5 text-[11px]">
                                {prevPerf && (
                                  <span className="text-[var(--text-muted)]">
                                    Prev ({prevPerf.date}):{' '}
                                    {prevPerf.sets
                                      .map((s) => `${s.weightKg}kg×${entry.isTimeBased ? `${s.durationSeconds ?? s.reps}s` : s.reps}`)
                                      .join(', ')}
                                  </span>
                                )}
                                {pr && (
                                  <span className="text-amber-400 inline-flex items-center gap-1">
                                    <Trophy className="h-3 w-3" />
                                    PR: {pr.highestWeightKg}kg × {pr.highestWeightReps}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => moveSessionExercise(exIdx, -1)}
                              disabled={exIdx === 0}
                              aria-label="Move up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => moveSessionExercise(exIdx, 1)}
                              disabled={exIdx === activeSession.exercises.length - 1}
                              aria-label="Move down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setSelectedPickExId(ex.id);
                                setReplaceModal({ mode: 'session', index: exIdx });
                              }}
                              aria-label="Replace exercise"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => toggleSkipExercise(exIdx)}
                              aria-label="Skip exercise"
                            >
                              <SkipForward className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeSessionExercise(exIdx)}
                              aria-label="Remove exercise"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                            </Button>
                          </div>
                        </div>

                        {/* Progressive Overload Confirmation Banner */}
                        {overload?.shouldIncrease && !appliedSuggestions[ex.id] && (
                          <div className="mt-3 rounded-xl border border-lime-400/35 bg-lime-400/10 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="flex items-start gap-2">
                              <Sparkles className="h-4 w-4 text-lime-400 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-semibold text-lime-300">
                                  Double Progression Ready: +{overload.suggestedWeightKg - overload.currentWeightKg} kg
                                </span>
                                <p className="text-[var(--text-secondary)]">{overload.reason}</p>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              onClick={() => applyOverloadWeight(exIdx, overload.suggestedWeightKg, ex.id)}
                            >
                              Apply {overload.suggestedWeightKg} kg
                            </Button>
                          </div>
                        )}
                      </CardHeader>

                      {!entry.skipped && (
                        <CardContent className="space-y-3">
                          {/* Rest Timer Quick Bar + Cues Toggle */}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <Timer className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span className="text-[var(--text-secondary)]">Rest:</span>
                              <Select
                                className="h-7 w-24 text-xs py-0 px-2"
                                value={String(entry.restSeconds)}
                                onChange={(e) =>
                                  updateSessionExerciseMeta(exIdx, {
                                    restSeconds: parseInt(e.target.value, 10),
                                  })
                                }
                              >
                                <option value="50">50s (Abs)</option>
                                <option value="65">65s (Iso)</option>
                                <option value="75">75s (Iso)</option>
                                <option value="90">90s (Iso/Mod)</option>
                                <option value="120">120s (Mach)</option>
                                <option value="150">150s (Comp)</option>
                                <option value="180">180s (Heavy)</option>
                              </Select>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="h-7 px-2.5 text-[11px]"
                                onClick={() => startRestTimer(entry.restSeconds, ex.name)}
                              >
                                Start Timer
                              </Button>
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedCuesId(cuesOpen ? null : ex.id)}
                              className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                            >
                              {cuesOpen ? 'Hide Form Cues' : 'Show Form Cues'}
                            </button>
                          </div>

                          {cuesOpen && (
                            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5 text-xs space-y-1 text-[var(--text-secondary)]">
                              <div className="font-semibold text-[var(--text-primary)]">
                                {ex.equipment}
                              </div>
                              {ex.formCues.map((cue, i) => (
                                <div key={i}>• {cue}</div>
                              ))}
                            </div>
                          )}

                          {/* Sets Table — Large One-Handed Mobile Tap Targets */}
                          <div className="space-y-2">
                            <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-[var(--text-muted)] px-1">
                              <div className="col-span-2">Set</div>
                              <div className="col-span-3">{entry.isTimeBased ? 'Load (kg)' : 'Weight (kg)'}</div>
                              <div className="col-span-3">{entry.isTimeBased ? 'Sec' : 'Reps'}</div>
                              <div className="col-span-2">RIR</div>
                              <div className="col-span-2 text-right">Done</div>
                            </div>

                            {entry.sets.map((st, sIdx) => (
                              <div
                                key={st.id}
                                className={`grid grid-cols-12 gap-2 items-center rounded-xl border p-1.5 transition-colors ${
                                  st.completed
                                    ? 'border-emerald-500/35 bg-emerald-500/10'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]'
                                }`}
                              >
                                <div className="col-span-2 text-xs font-bold text-center tabular-nums">
                                  #{st.setNumber}
                                </div>
                                <div className="col-span-3">
                                  <Input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    aria-label={`Set ${st.setNumber} weight`}
                                    className="h-10 text-center tabular-nums px-1.5"
                                    value={st.weightKg}
                                    onChange={(e) =>
                                      updateSetField(exIdx, sIdx, {
                                        weightKg: Math.max(0, parseFloat(e.target.value) || 0),
                                      })
                                    }
                                  />
                                </div>
                                <div className="col-span-3">
                                  <Input
                                    type="number"
                                    min="0"
                                    aria-label={`Set ${st.setNumber} reps or seconds`}
                                    className="h-10 text-center tabular-nums px-1.5"
                                    value={entry.isTimeBased ? st.durationSeconds ?? st.reps : st.reps}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                      updateSetField(
                                        exIdx,
                                        sIdx,
                                        entry.isTimeBased ? { durationSeconds: val, reps: val } : { reps: val }
                                      );
                                    }}
                                  />
                                </div>
                                <div className="col-span-2">
                                  <Select
                                    aria-label={`Set ${st.setNumber} RIR`}
                                    className="h-10 px-1 text-center text-xs"
                                    value={String(st.rir)}
                                    onChange={(e) =>
                                      updateSetField(exIdx, sIdx, {
                                        rir: parseInt(e.target.value, 10),
                                      })
                                    }
                                  >
                                    {[0, 1, 2, 3, 4, 5].map((r) => (
                                      <option key={r} value={r}>
                                        {r}
                                      </option>
                                    ))}
                                  </Select>
                                </div>
                                <div className="col-span-2 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => toggleSetComplete(exIdx, sIdx)}
                                    aria-label={`Mark set ${st.setNumber} complete`}
                                    className={`h-10 w-full rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                      st.completed
                                        ? 'bg-emerald-500 text-black font-semibold'
                                        : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:bg-[var(--border-strong)]'
                                    }`}
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => addSetToSessionExercise(exIdx)}
                              >
                                + Add Set
                              </Button>
                              {entry.sets.length > 1 && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => removeLastSetFromSessionExercise(exIdx)}
                                >
                                  - Remove Set
                                </Button>
                              )}
                            </div>
                            <Input
                              placeholder="Exercise note (seat pin, cues, feel...)"
                              className="h-8 text-xs sm:max-w-xs"
                              value={entry.notes}
                              onChange={(e) =>
                                updateSessionExerciseMeta(exIdx, { notes: e.target.value })
                              }
                            />
                          </div>
                        </CardContent>
                      )}
                    </Card>
                  );
                })}
              </div>

              <Card>
                <CardContent className="p-4 space-y-3">
                  <Label htmlFor="session-overall-notes">Session Summary Notes</Label>
                  <Textarea
                    id="session-overall-notes"
                    placeholder="Energy, pump, joint feel, or notes for next week..."
                    value={sessionNotes}
                    onChange={(e) => setSessionNotes(e.target.value)}
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="danger" size="sm" onClick={() => deleteWorkoutSession(activeSession.id)}>
                      Discard Session
                    </Button>
                    <Button variant="secondary" onClick={saveIncompleteActiveSession}>
                      Save Incomplete
                    </Button>
                    <Button onClick={() => completeActiveSession(sessionNotes)}>
                      <CheckCircle2 className="h-4 w-4" />
                      Finish & Save Workout
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}

      {/* TAB 2: WEEKLY SPLIT & PLANNER */}
      {tab === 'planner' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {workoutDays.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDayId(d.id)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  selectedPlanDay?.id === d.id
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="capitalize">{d.dayOfWeek}</span>
                <span className="ml-1.5 opacity-75">· {d.title}</span>
              </button>
            ))}
          </div>

          {selectedPlanDay && (
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={selectedPlanDay.isCompulsory ? 'accent' : 'emerald'}>
                      {selectedPlanDay.isCompulsory ? 'Compulsory Gym Day' : 'Non-Compulsory Day'}
                    </Badge>
                    <span className="text-xs text-[var(--text-muted)]">
                      ~{selectedPlanDay.estimatedDurationMin} min
                    </span>
                  </div>
                  <CardTitle className="text-xl mt-1.5 capitalize">
                    {selectedPlanDay.dayOfWeek} — {selectedPlanDay.title}
                  </CardTitle>
                  <CardDescription>{selectedPlanDay.focus}</CardDescription>
                </div>

                {!selectedPlanDay.isRestDay && !selectedPlanDay.isActiveRecovery && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedPickExId(exercises[0]?.id ?? '');
                        setAddExModal({ mode: 'plan', dayId: selectedPlanDay.id });
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Exercise
                    </Button>
                    <Button
                      size="sm"
                      onClick={async () => {
                        await startWorkoutSession(selectedPlanDay, todayISO);
                        setTab('session');
                      }}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Start This Day
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-3">
                {selectedPlanDay.exercises.length === 0 ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 text-sm space-y-1.5">
                    <div className="font-semibold text-emerald-400">Recovery & Activity Guidance</div>
                    {selectedPlanDay.cardioPrescription && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        • {selectedPlanDay.cardioPrescription}
                      </p>
                    )}
                    {selectedPlanDay.mobilityPrescription && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        • {selectedPlanDay.mobilityPrescription}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedPlanDay.exercises.map((item, idx) => {
                      const ex = exerciseMap.get(item.exerciseId);
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <ExerciseIllustration
                              illustrationKey={ex?.illustrationKey ?? 'chest-press'}
                              muscle={ex?.primaryMuscle ?? 'Chest'}
                              className="w-10 h-10"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">
                                {idx + 1}. {ex?.name ?? item.exerciseId}
                              </div>
                              <div className="text-xs text-[var(--text-secondary)]">
                                {ex?.primaryMuscle} · {ex?.equipment}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1 text-xs">
                              <span className="text-[var(--text-muted)]">Sets</span>
                              <Input
                                type="number"
                                min="1"
                                max="10"
                                className="h-8 w-14 text-center px-1"
                                value={item.prescribedSets}
                                onChange={(e) =>
                                  modifyPlanExercise(selectedPlanDay, idx, {
                                    prescribedSets: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  })
                                }
                              />
                            </div>
                            <div className="flex items-center gap-1 text-xs">
                              <span className="text-[var(--text-muted)]">Reps</span>
                              <Input
                                type="number"
                                min="1"
                                className="h-8 w-14 text-center px-1"
                                value={item.repRangeMin}
                                onChange={(e) =>
                                  modifyPlanExercise(selectedPlanDay, idx, {
                                    repRangeMin: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  })
                                }
                              />
                              <span>–</span>
                              <Input
                                type="number"
                                min="1"
                                className="h-8 w-14 text-center px-1"
                                value={item.repRangeMax}
                                onChange={(e) =>
                                  modifyPlanExercise(selectedPlanDay, idx, {
                                    repRangeMax: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  })
                                }
                              />
                            </div>
                            <div className="flex items-center gap-1 text-xs">
                              <span className="text-[var(--text-muted)]">Rest</span>
                              <Input
                                type="number"
                                step="5"
                                min="15"
                                className="h-8 w-16 text-center px-1"
                                value={item.restSeconds}
                                onChange={(e) =>
                                  modifyPlanExercise(selectedPlanDay, idx, {
                                    restSeconds: Math.max(15, parseInt(e.target.value, 10) || 60),
                                  })
                                }
                              />
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => movePlanExercise(selectedPlanDay, idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move exercise up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => movePlanExercise(selectedPlanDay, idx, 1)}
                              disabled={idx === selectedPlanDay.exercises.length - 1}
                              aria-label="Move exercise down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setSelectedPickExId(item.exerciseId);
                                setReplaceModal({
                                  mode: 'plan',
                                  dayId: selectedPlanDay.id,
                                  index: idx,
                                });
                              }}
                              aria-label="Replace exercise"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removePlanExercise(selectedPlanDay, idx)}
                              aria-label="Remove exercise"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: SESSION HISTORY & OVERLOAD */}
      {tab === 'history' && (
        <div className="space-y-4">
          {completedHistory.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <Dumbbell className="h-10 w-10 text-[var(--text-muted)] mx-auto" />
                <div className="text-base font-semibold">No workouts logged yet</div>
                <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
                  Start your first ~8 PM session from the Train Now tab to record sets, RIR, personal records, and double progression.
                </p>
                <Button onClick={() => setTab('session')}>Go to Train Now</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {completedHistory.map((s) => (
                <Card key={s.id}>
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant={s.status === 'completed' ? 'emerald' : 'warning'}>
                          {s.status === 'completed' ? 'Completed' : 'Incomplete Saved'}
                        </Badge>
                        <span className="text-xs text-[var(--text-muted)]">{s.date}</span>
                        {s.durationMinutes && (
                          <span className="text-xs text-[var(--text-muted)]">
                            · {s.durationMinutes} min
                          </span>
                        )}
                      </div>
                      <div className="text-base font-semibold mt-1">{s.title}</div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Volume: {computeSessionVolume(s).toLocaleString()} kg ·{' '}
                        {s.exercises.reduce((sum, e) => sum + e.sets.filter((st) => st.completed).length, 0)}{' '}
                        sets completed
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => setInspectSession(s)}>
                        Inspect Sets
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteWorkoutSession(s.id)}
                        aria-label="Delete session"
                      >
                        <Trash2 className="h-4 w-4 text-rose-400" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Replace / Add Exercise Modals */}
      <Modal
        open={Boolean(replaceModal)}
        onClose={() => setReplaceModal(null)}
        title="Replace Exercise"
        description="Swap with an existing library movement or create a custom exercise"
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="replace-ex-select">Select Replacement Exercise</Label>
            <Select
              id="replace-ex-select"
              value={selectedPickExId}
              onChange={(e) => setSelectedPickExId(e.target.value)}
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.primaryMuscle})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-between items-center">
            <Button size="sm" variant="outline" onClick={() => setCustomExModalOpen(true)}>
              + Create Custom Exercise
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setReplaceModal(null)}>
                Cancel
              </Button>
              <Button onClick={handleConfirmReplace}>Replace</Button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(addExModal)}
        onClose={() => setAddExModal(null)}
        title="Add Exercise"
        description="Append an exercise from the library or create a new movement"
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="add-ex-select">Select Exercise</Label>
            <Select
              id="add-ex-select"
              value={selectedPickExId}
              onChange={(e) => setSelectedPickExId(e.target.value)}
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.primaryMuscle})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-between items-center">
            <Button size="sm" variant="outline" onClick={() => setCustomExModalOpen(true)}>
              + Create Custom Exercise
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setAddExModal(null)}>
                Cancel
              </Button>
              <Button onClick={handleConfirmAddExercise}>Add Exercise</Button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={customExModalOpen}
        onClose={() => setCustomExModalOpen(false)}
        title="Create Custom Exercise"
      >
        <form onSubmit={handleCreateCustomExercise} className="space-y-3">
          <div>
            <Label htmlFor="custom-ex-name">Exercise Name</Label>
            <Input
              id="custom-ex-name"
              placeholder="e.g., Smith Machine Incline Press"
              value={customExName}
              onChange={(e) => setCustomExName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="custom-ex-muscle">Primary Muscle</Label>
              <Select
                id="custom-ex-muscle"
                value={customExMuscle}
                onChange={(e) => setCustomExMuscle(e.target.value as MuscleGroup)}
              >
                {['Chest', 'Upper Chest', 'Triceps', 'Back', 'Lats', 'Biceps', 'Shoulders', 'Side Delts', 'Rear Delts', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs'].map(
                  (m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  )
                )}
              </Select>
            </div>
            <div>
              <Label htmlFor="custom-ex-cat">Category</Label>
              <Select
                id="custom-ex-cat"
                value={customExCategory}
                onChange={(e) => setCustomExCategory(e.target.value as ExerciseCategory)}
              >
                <option value="compound">Compound (2–3m rest)</option>
                <option value="machine_compound">Machine Compound (90–150s)</option>
                <option value="isolation">Isolation (60–90s)</option>
                <option value="abs">Abs (45–60s)</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="custom-ex-eq">Equipment</Label>
              <Input
                id="custom-ex-eq"
                placeholder="Cable / Dumbbell / Machine"
                value={customExEquip}
                onChange={(e) => setCustomExEquip(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="custom-ex-rest">Default Rest (sec)</Label>
              <Input
                id="custom-ex-rest"
                type="number"
                min="30"
                max="300"
                value={customExRest}
                onChange={(e) => setCustomExRest(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCustomExModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Exercise</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(inspectSession)}
        onClose={() => setInspectSession(null)}
        title={inspectSession?.title ?? 'Session Details'}
        description={inspectSession ? `${inspectSession.date} · Volume ${computeSessionVolume(inspectSession).toLocaleString()} kg` : ''}
        maxWidth="max-w-2xl"
      >
        {inspectSession && (
          <div className="space-y-3">
            {inspectSession.exercises.map((entry, idx) => {
              const ex = exerciseMap.get(entry.exerciseId);
              return (
                <div
                  key={`${entry.exerciseId}-${idx}`}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3"
                >
                  <div className="text-sm font-semibold">
                    {ex?.name ?? entry.exerciseId} {entry.skipped ? '(Skipped)' : ''}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {entry.sets.map((st) => (
                      <Badge key={st.id} variant={st.completed ? 'emerald' : 'outline'}>
                        #{st.setNumber}: {st.weightKg}kg × {entry.isTimeBased ? `${st.durationSeconds ?? st.reps}s` : st.reps} (RIR {st.rir})
                      </Badge>
                    ))}
                  </div>
                  {entry.notes && (
                    <p className="text-xs text-[var(--text-muted)] mt-1.5">Note: {entry.notes}</p>
                  )}
                </div>
              );
            })}
            {inspectSession.overallNotes && (
              <div className="text-xs text-[var(--text-secondary)]">
                Session Note: {inspectSession.overallNotes}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
