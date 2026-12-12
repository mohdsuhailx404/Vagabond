'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Flag,
  History,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import { TWELVE_WEEK_PHASES } from '@/data/seed';
import {
  generateSmartAssistantInsights,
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
  ProgressBar,
  Select,
} from '@/components/ui/primitives';
import { UserGoal } from '@/types/fitness';

export default function GoalsPage() {
  const {
    todayISO,
    profile,
    exercises,
    workoutSessions,
    foodLogs,
    bodyMeasurements,
    recoveryLogs,
    userGoals,
    activePlan,
    planVersions,
    planAdjustmentHistory,
    saveUserGoal,
    deleteUserGoal,
  } = useVagabond();

  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalCat, setNewGoalCat] = useState<UserGoal['category']>('strength');
  const [newGoalTarget, setNewGoalTarget] = useState('');

  const prog = useMemo(
    () => getProgrammeProgress(profile, workoutSessions, todayISO),
    [profile, workoutSessions, todayISO]
  );

  const latestMeasurement = bodyMeasurements[bodyMeasurements.length - 1];
  const currentWeight = latestMeasurement?.weightKg ?? profile.startingWeightKg;
  const waistList = bodyMeasurements.filter((m) => typeof m.waistIn === 'number');
  const currentWaist = waistList[waistList.length - 1]?.waistIn ?? profile.startingWaistIn;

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

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    await saveUserGoal({
      id: `goal-${Date.now()}`,
      title: newGoalTitle.trim(),
      category: newGoalCat,
      targetValue: newGoalTarget.trim() || undefined,
      phaseWeeks: 'Weeks 1–12',
      completed: false,
    });
    setNewGoalTitle('');
    setNewGoalTarget('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">12-Week Programme &amp; Goals</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Structured body recomposition roadmap · Plan rationale · Data-driven assistant
          </p>
        </div>
        <Link href="/onboarding">
          <Button size="sm" variant="outline">
            <Edit3 className="h-3.5 w-3.5" />
            Edit Onboarding &amp; Recalculate Plan
          </Button>
        </Link>
      </div>

      {/* Active Personalized Plan Rationale & Formula Transparency */}
      {activePlan && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge variant="emerald">Active Plan v{activePlan.versionNumber}</Badge>
                <CardTitle className="mt-1.5">
                  {activePlan.trainingSplitName} — Plan Rationale
                </CardTitle>
                <CardDescription>
                  Generated {activePlan.generatedAt.slice(0, 10)} · {activePlan.nutrition.formulaUsed}
                </CardDescription>
              </div>
              <Badge variant="outline">
                Calorie Status: {activePlan.nutrition.calorieStatus.replace(/_/g, ' ')}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[var(--text-secondary)]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3 space-y-1">
                <div className="font-semibold text-[var(--text-primary)]">Split &amp; Exercise Logic</div>
                <p>{activePlan.reasoning.splitSelection}</p>
                <p>{activePlan.reasoning.exerciseSelection}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3 space-y-1">
                <div className="font-semibold text-[var(--text-primary)]">Nutrition &amp; Ramp Logic</div>
                <p>{activePlan.reasoning.nutritionStrategy}</p>
                <p>{activePlan.reasoning.rampUpAdjustment}</p>
              </div>
            </div>

            {(planVersions.length > 1 || planAdjustmentHistory.length > 0) && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Plan Versions &amp; Adjustment History ({planVersions.length} versions)
                </div>
                {planAdjustmentHistory.slice(0, 5).map((adj) => (
                  <div key={adj.id} className="text-[11px] flex flex-wrap justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5">
                    <span>
                      <strong>{adj.previousValue}</strong> → <strong>{adj.newValue}</strong> ({adj.reason})
                    </span>
                    <span className="text-[var(--text-muted)]">{adj.timestamp.slice(0, 10)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 12-Week Overview Banner */}
      <Card className="border-[var(--accent)]/30">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge variant="accent">Week {prog.currentWeek} of 12</Badge>
              <CardTitle className="text-xl mt-2">{prog.phase.name}</CardTitle>
              <CardDescription className="mt-1">{prog.phase.summary}</CardDescription>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold tabular-nums text-[var(--accent)]">
                {prog.remainingDays} days
              </div>
              <div className="text-xs text-[var(--text-muted)]">remaining in 12-week cycle</div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ProgressBar value={prog.currentWeek} max={12} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Completed Workouts</div>
              <div className="text-lg font-bold tabular-nums">{prog.completedCompulsorySessions}</div>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Cycle Adherence</div>
              <div className="text-lg font-bold tabular-nums">{prog.adherencePct}%</div>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Weight (Start → Now)</div>
              <div className="text-lg font-bold tabular-nums">
                {profile.startingWeightKg} → {currentWeight} kg
              </div>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Waist (Start → Now)</div>
              <div className="text-lg font-bold tabular-nums">
                {profile.startingWaistIn}&quot; → {currentWaist}&quot;
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            Note: This 12-week roadmap structures your training, nutrition, and evaluation cycles. Specific physical outcomes are not guaranteed and depend on adherence, sleep, and progressive overload.
          </p>
        </CardContent>
      </Card>

      {/* Four Phases Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {TWELVE_WEEK_PHASES.map((phase) => {
          const isCurrent = phase.weeks.includes(prog.currentWeek);
          const isPast = Math.max(...phase.weeks) < prog.currentWeek;
          return (
            <Card
              key={phase.id}
              className={isCurrent ? 'border-[var(--accent)]/40' : ''}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{phase.name}</CardTitle>
                  <Badge variant={isCurrent ? 'accent' : isPast ? 'emerald' : 'outline'}>
                    {isCurrent ? 'Current Phase' : isPast ? 'Completed' : 'Upcoming'}
                  </Badge>
                </div>
                <CardDescription>{phase.summary}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                {phase.milestones.map((m, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <Flag className="h-3.5 w-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                    <span>{m}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Physique Priorities & Personal Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--accent)]" />
              7 Primary Physique Priorities
            </CardTitle>
            <CardDescription>
              Body recomposition focus — no aggressive bulking or crash cutting
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {profile.physiquePriorities.map((p, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2.5 text-xs"
              >
                <span className="h-5 w-5 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span>{p}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tracked Goals &amp; Milestones</CardTitle>
            <CardDescription>Toggle completion or add your own strength/physique milestones</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {userGoals.map((g) => (
                <div
                  key={g.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => saveUserGoal({ ...g, completed: !g.completed })}
                    className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                  >
                    {g.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="h-4 w-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div
                        className={`text-xs font-semibold ${
                          g.completed ? 'line-through text-[var(--text-muted)]' : ''
                        }`}
                      >
                        {g.title}
                      </div>
                      {g.targetValue && (
                        <div className="text-[11px] text-[var(--text-secondary)]">{g.targetValue}</div>
                      )}
                    </div>
                  </button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteUserGoal(g.id)}
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                  </Button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddGoal} className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="goal-title" className="sr-only">
                    Goal Title
                  </Label>
                  <Input
                    id="goal-title"
                    placeholder="New milestone (e.g., 3×12 Incline DB @ 22.5kg)"
                    value={newGoalTitle}
                    onChange={(e) => setNewGoalTitle(e.target.value)}
                  />
                </div>
                <Select
                  value={newGoalCat}
                  onChange={(e) => setNewGoalCat(e.target.value as UserGoal['category'])}
                >
                  <option value="strength">Strength</option>
                  <option value="physique">Physique</option>
                  <option value="nutrition">Nutrition</option>
                  <option value="recovery">Recovery</option>
                  <option value="habit">Habit</option>
                </Select>
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Target details (optional)"
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(e.target.value)}
                />
                <Button type="submit" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Add Goal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Full Smart Fitness Assistant Panel */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            Smart Fitness Assistant Analysis
          </CardTitle>
          <CardDescription>
            Transparent rule-based analysis of your pressing strength, protein consistency, waist/weight trend, sleep, and frequency
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {smartInsights.map((ins) => (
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
              <p className="text-xs">
                <span className="font-medium text-[var(--accent)]">Recommendation:</span>{' '}
                {ins.recommendation}
              </p>
              <div className="text-[11px] font-mono text-[var(--text-muted)]">{ins.dataPoints}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
