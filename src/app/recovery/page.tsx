'use client';

import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Circle,
  Droplets,
  Footprints,
  HeartPulse,
  Moon,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import { generateRecoveryInsights } from '@/lib/analytics';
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
  Switch,
} from '@/components/ui/primitives';
import { CardioActivityType, DayOfWeek, RecoveryLog } from '@/types/fitness';

export default function RecoveryPage() {
  const {
    todayISO,
    profile,
    workoutDays,
    workoutSessions,
    recoveryLogs,
    cardioLogs,
    dailyHabits,
    habitCompletions,
    reminders,
    foodLogs,
    upsertRecoveryLog,
    quickAddWater,
    saveCardioLog,
    deleteCardioLog,
    toggleHabitCompletion,
    addCustomHabit,
    deleteHabit,
    saveReminder,
    updateProfile,
  } = useVagabond();

  const [selectedDate, setSelectedDate] = useState(todayISO);
  const existingLog = recoveryLogs.find((r) => r.date === selectedDate);

  const [sleepHours, setSleepHours] = useState(String(existingLog?.sleepHours ?? 7));
  const [sleepQuality, setSleepQuality] = useState(String(existingLog?.sleepQuality ?? 3));
  const [soreness, setSoreness] = useState(String(existingLog?.muscleSoreness ?? 2));
  const [fatigue, setFatigue] = useState(String(existingLog?.fatigueLevel ?? 2));
  const [stress, setStress] = useState(String(existingLog?.stressLevel ?? 2));
  const [readiness, setReadiness] = useState(String(existingLog?.readinessScore ?? 4));
  const [waterLiters, setWaterLiters] = useState(String(existingLog?.waterLiters ?? 0));
  const [isRestDay, setIsRestDay] = useState(existingLog?.isRestDay ?? false);
  const [savedNotice, setSavedNotice] = useState('');

  // Cardio state
  const [cardioType, setCardioType] = useState<CardioActivityType>('Walking');
  const [cardioDuration, setCardioDuration] = useState('25');
  const [cardioSteps, setCardioSteps] = useState('');
  const [cardioNotes, setCardioNotes] = useState('');

  // Custom habit state
  const [newHabitTitle, setNewHabitTitle] = useState('');

  const handleDateChange = (d: string) => {
    setSelectedDate(d);
    const found = recoveryLogs.find((r) => r.date === d);
    setSleepHours(String(found?.sleepHours ?? 7));
    setSleepQuality(String(found?.sleepQuality ?? 3));
    setSoreness(String(found?.muscleSoreness ?? 2));
    setFatigue(String(found?.fatigueLevel ?? 2));
    setStress(String(found?.stressLevel ?? 2));
    setReadiness(String(found?.readinessScore ?? 4));
    setWaterLiters(String(found?.waterLiters ?? 0));
    setIsRestDay(found?.isRestDay ?? false);
  };

  const handleSaveRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    const log: RecoveryLog = {
      id: existingLog?.id ?? `rec-${selectedDate}`,
      date: selectedDate,
      sleepHours: Math.max(0, Math.min(20, parseFloat(sleepHours) || 0)),
      sleepQuality: parseInt(sleepQuality, 10) || 3,
      muscleSoreness: parseInt(soreness, 10) || 2,
      fatigueLevel: parseInt(fatigue, 10) || 2,
      stressLevel: parseInt(stress, 10) || 2,
      readinessScore: parseInt(readiness, 10) || 3,
      waterLiters: Math.max(0, parseFloat(waterLiters) || 0),
      isRestDay,
      updatedAt: new Date().toISOString(),
    };
    await upsertRecoveryLog(log);
    setSavedNotice('Recovery check-in saved.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleAddCardio = async (e: React.FormEvent) => {
    e.preventDefault();
    const dur = parseInt(cardioDuration, 10);
    if (isNaN(dur) || dur <= 0) return;
    await saveCardioLog({
      id: `cardio-${Date.now()}`,
      date: selectedDate,
      activityType: cardioType,
      durationMinutes: dur,
      steps: cardioSteps ? parseInt(cardioSteps, 10) || undefined : undefined,
      notes: cardioNotes.trim() || undefined,
      loggedAt: new Date().toISOString(),
    });
    setCardioSteps('');
    setCardioNotes('');
  };

  const handleRequestNotifications = async (enabled: boolean) => {
    if (!enabled) {
      await updateProfile({ notificationsEnabled: false });
      return;
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        await updateProfile({ notificationsEnabled: true });
      } else {
        await updateProfile({ notificationsEnabled: false });
      }
    }
  };

  const insights = useMemo(
    () => generateRecoveryInsights(recoveryLogs, workoutSessions, workoutDays, todayISO),
    [recoveryLogs, workoutSessions, workoutDays, todayISO]
  );

  // Habit auto-status
  const dayFoodTotals = useMemo(() => {
    const logs = foodLogs.filter((f) => f.date === selectedDate);
    return logs.reduce(
      (acc, l) => ({ cal: acc.cal + l.calories, pro: acc.pro + l.protein, count: acc.count + 1 }),
      { cal: 0, pro: 0, count: 0 }
    );
  }, [foodLogs, selectedDate]);

  const daySession = workoutSessions.find((s) => s.date === selectedDate);
  const dayCardioMinutes = cardioLogs
    .filter((c) => c.date === selectedDate)
    .reduce((s, c) => s + c.durationMinutes, 0);
  const manualCompleted = new Set(
    habitCompletions.find((h) => h.date === selectedDate)?.completedHabitIds ?? []
  );

  const isHabitDone = (key?: string, id?: string) => {
    if (id && manualCompleted.has(id)) return true;
    switch (key) {
      case 'workout':
        return daySession?.status === 'completed';
      case 'protein':
        return dayFoodTotals.pro >= profile.proteinTargetMin;
      case 'calories':
        return (
          dayFoodTotals.cal >= profile.calorieTargetMin - 150 &&
          dayFoodTotals.cal <= profile.calorieTargetMax + 100
        );
      case 'water':
        return (existingLog?.waterLiters ?? 0) >= profile.waterTargetLiters;
      case 'cardio':
        return dayCardioMinutes >= profile.dailyWalkingTargetMin;
      case 'sleep':
        return (existingLog?.sleepHours ?? 0) >= profile.sleepTargetHours - 0.5;
      case 'workout_log':
        return Boolean(daySession?.exercises.some((e) => e.sets.some((st) => st.completed)));
      case 'meal_log':
        return dayFoodTotals.count > 0;
      default:
        return false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recovery, Cardio &amp; Habits</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Sleep, readiness, hydration, cardio schedule &amp; daily discipline checklist
          </p>
        </div>
        <Input
          type="date"
          aria-label="Recovery date"
          className="w-40 h-9 text-xs"
          value={selectedDate}
          onChange={(e) => handleDateChange(e.target.value)}
        />
      </div>

      {/* Recovery Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-[var(--accent)]" />
            Recovery Readiness Guidance
          </CardTitle>
          <CardDescription>
            Rule-based training adjustments from your sleep, soreness, fatigue, and adherence (informational only, not medical advice)
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((ins, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{ins.title}</span>
                <Badge
                  variant={
                    ins.tone === 'positive'
                      ? 'emerald'
                      : ins.tone === 'caution'
                      ? 'warning'
                      : 'outline'
                  }
                >
                  {ins.tone}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{ins.message}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Check-in Form + Water & Cardio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recovery Log Form */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-indigo-400" />
              Daily Recovery &amp; Sleep Check-in
            </CardTitle>
            <CardDescription>Subjective metrics rated 1–5</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveRecovery} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="rec-sleep-hrs">Sleep Duration (hrs)</Label>
                  <Input
                    id="rec-sleep-hrs"
                    type="number"
                    step="0.25"
                    min="0"
                    max="20"
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="rec-sleep-qual">Sleep Quality (1–5)</Label>
                  <Select
                    id="rec-sleep-qual"
                    value={sleepQuality}
                    onChange={(e) => setSleepQuality(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="rec-soreness">Muscle Soreness (1=fresh, 5=very sore)</Label>
                  <Select
                    id="rec-soreness"
                    value={soreness}
                    onChange={(e) => setSoreness(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="rec-fatigue">General Fatigue (1=fresh, 5=exhausted)</Label>
                  <Select
                    id="rec-fatigue"
                    value={fatigue}
                    onChange={(e) => setFatigue(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="rec-stress">Stress Level (1=calm, 5=high)</Label>
                  <Select
                    id="rec-stress"
                    value={stress}
                    onChange={(e) => setStress(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="rec-readiness">Training Readiness (1–5)</Label>
                  <Select
                    id="rec-readiness"
                    value={readiness}
                    onChange={(e) => setReadiness(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <Label htmlFor="rec-water">Water Consumption (L)</Label>
                  <Input
                    id="rec-water"
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={waterLiters}
                    onChange={(e) => setWaterLiters(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 h-10">
                  <span className="text-xs font-medium">Rest Day</span>
                  <Switch checked={isRestDay} onCheckedChange={setIsRestDay} label="Rest day" />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-emerald-400">{savedNotice}</span>
                <Button type="submit">Save Recovery Log</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Hydration + Cardio Tracker */}
        <div className="lg:col-span-6 space-y-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-sky-400" />
                  Water Intake
                </CardTitle>
                <CardDescription>
                  Target: 2.5–3.0 L/day ({profile.waterTargetLiters} L configured)
                </CardDescription>
              </div>
              <div className="text-lg font-bold tabular-nums text-sky-400">
                {(existingLog?.waterLiters ?? 0).toFixed(2)} L
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <ProgressBar
                value={existingLog?.waterLiters ?? 0}
                max={profile.waterTargetLiters}
                indicatorClassName="bg-sky-400"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await quickAddWater(0.25, selectedDate);
                    setWaterLiters(String(((existingLog?.waterLiters ?? 0) + 0.25).toFixed(2)));
                  }}
                >
                  +250 ml
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await quickAddWater(0.5, selectedDate);
                    setWaterLiters(String(((existingLog?.waterLiters ?? 0) + 0.5).toFixed(2)));
                  }}
                >
                  +500 ml
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await quickAddWater(1.0, selectedDate);
                    setWaterLiters(String(((existingLog?.waterLiters ?? 0) + 1.0).toFixed(2)));
                  }}
                >
                  +1.0 L Bottle
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Footprints className="h-4 w-4 text-[var(--accent)]" />
                Cardio &amp; Daily Activity
              </CardTitle>
              <CardDescription>
                Preconfigured schedule: Tue 15–20m brisk walk · Thu 20–25m walk/jog · Sun 20–30m relaxed walk
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    saveCardioLog({
                      id: `cardio-${Date.now()}`,
                      date: selectedDate,
                      activityType: 'Walking',
                      durationMinutes: 20,
                      notes: 'Tuesday optional brisk walk (15–20 min)',
                      loggedAt: new Date().toISOString(),
                    })
                  }
                >
                  + Tue 20m Walk
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    saveCardioLog({
                      id: `cardio-${Date.now()}`,
                      date: selectedDate,
                      activityType: 'Jogging',
                      durationMinutes: 25,
                      notes: 'Thursday active recovery walk / light jog (20–25 min)',
                      loggedAt: new Date().toISOString(),
                    })
                  }
                >
                  + Thu 25m Walk/Jog
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    saveCardioLog({
                      id: `cardio-${Date.now()}`,
                      date: selectedDate,
                      activityType: 'Walking',
                      durationMinutes: 25,
                      notes: 'Sunday relaxed walk (20–30 min)',
                      loggedAt: new Date().toISOString(),
                    })
                  }
                >
                  + Sun 25m Walk
                </Button>
              </div>

              <form onSubmit={handleAddCardio} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                <div>
                  <Label htmlFor="c-type">Activity</Label>
                  <Select
                    id="c-type"
                    value={cardioType}
                    onChange={(e) => setCardioType(e.target.value as CardioActivityType)}
                  >
                    <option value="Walking">Walking</option>
                    <option value="Jogging">Jogging</option>
                    <option value="Cycling">Cycling</option>
                    <option value="Steps">Steps</option>
                    <option value="Outdoor">Outdoor</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="c-dur">Minutes</Label>
                  <Input
                    id="c-dur"
                    type="number"
                    min="1"
                    value={cardioDuration}
                    onChange={(e) => setCardioDuration(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="c-steps">Steps (opt)</Label>
                  <Input
                    id="c-steps"
                    type="number"
                    min="0"
                    placeholder="e.g. 7500"
                    value={cardioSteps}
                    onChange={(e) => setCardioSteps(e.target.value)}
                  />
                </div>
                <Button type="submit">Log Cardio</Button>
              </form>

              <div className="space-y-1.5">
                {cardioLogs
                  .filter((c) => c.date === selectedDate)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold">{c.activityType}</span> · {c.durationMinutes} min
                        {c.steps ? ` · ${c.steps.toLocaleString()} steps` : ''}
                        {c.notes ? <span className="text-[var(--text-muted)]"> — {c.notes}</span> : ''}
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteCardioLog(c.id)}
                        aria-label="Delete cardio"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                      </Button>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Daily Checklist + Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Daily Checklist &amp; Custom Habits</CardTitle>
            <CardDescription>
              Tap any habit to toggle manually, or let logged workouts/meals auto-complete it
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              {dailyHabits.map((h) => {
                const done = isHabitDone(h.autoTrackKey, h.id);
                return (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHabitCompletion(h.id, selectedDate)}
                      className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="text-xs font-semibold">{h.title}</div>
                        {h.description && (
                          <div className="text-[11px] text-[var(--text-muted)]">{h.description}</div>
                        )}
                      </div>
                    </button>
                    {!h.isDefault && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteHabit(h.id)}
                        aria-label="Delete habit"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newHabitTitle.trim()) return;
                await addCustomHabit(newHabitTitle.trim());
                setNewHabitTitle('');
              }}
              className="flex gap-2 pt-1"
            >
              <Input
                placeholder="Add custom daily habit (e.g., 10 min stretching)"
                value={newHabitTitle}
                onChange={(e) => setNewHabitTitle(e.target.value)}
              />
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--accent)]" />
                Configurable Reminders
              </CardTitle>
              <CardDescription>
                Notifications are strictly opt-in and only fire after browser permission is granted
              </CardDescription>
            </div>
            <Switch
              checked={profile.notificationsEnabled}
              onCheckedChange={handleRequestNotifications}
              label="Enable browser notifications"
            />
          </CardHeader>
          <CardContent className="space-y-2.5">
            {!profile.notificationsEnabled && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-2.5 text-xs text-[var(--text-secondary)] flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
                Browser notifications are currently off. Toggle the switch above to grant explicit permission.
              </div>
            )}

            {reminders.map((rem) => (
              <div
                key={rem.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{rem.title}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {rem.daysOfWeek.length === 7
                      ? 'Every day'
                      : rem.daysOfWeek.map((d: DayOfWeek) => d.slice(0, 3)).join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <Input
                    type="time"
                    className="h-8 w-28 text-xs"
                    value={rem.time}
                    onChange={(e) => saveReminder({ ...rem, time: e.target.value })}
                  />
                  <Switch
                    checked={rem.enabled}
                    onCheckedChange={(checked) => saveReminder({ ...rem, enabled: checked })}
                    label={`Toggle ${rem.title}`}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
