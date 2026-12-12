'use client';

import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChartLine,
  Columns2,
  Plus,
  Ruler,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar,
} from 'recharts';
import { useVagabond } from '@/context/VagabondContext';
import {
  estimateOneRepMax,
  getLastNDaysISOs,
  getWeekStartISO,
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
} from '@/components/ui/primitives';
import { BodyMeasurement, PhotoAngle } from '@/types/fitness';

type ProgressTab = 'charts' | 'measurements' | 'photos' | 'prs';
type RangePreset = '7d' | '30d' | '90d' | 'custom';

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="h-52 flex items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)] text-center px-4">
      {label}
    </div>
  );
}

export default function ProgressPage() {
  const {
    todayISO,
    profile,
    exercises,
    workoutDays,
    workoutSessions,
    personalRecords,
    foodLogs,
    bodyMeasurements,
    progressPhotos,
    recoveryLogs,
    saveBodyMeasurement,
    deleteBodyMeasurement,
    saveProgressPhoto,
    deleteProgressPhoto,
    updateProfile,
  } = useVagabond();

  const [tab, setTab] = useState<ProgressTab>('charts');
  const [range, setRange] = useState<RangePreset>('30d');
  const [customStart, setCustomStart] = useState(() =>
    getLastNDaysISOs(30, new Date(`${todayISO}T00:00:00`))[0]
  );
  const [customEnd, setCustomEnd] = useState(todayISO);
  const [selectedStrengthExId, setSelectedStrengthExId] = useState('ex-machine-chest-press');

  // Measurement modal
  const [measModalOpen, setMeasModalOpen] = useState(false);
  const [mDate, setMDate] = useState(todayISO);
  const [mWeight, setMWeight] = useState(
    String(bodyMeasurements[bodyMeasurements.length - 1]?.weightKg ?? profile.startingWeightKg)
  );
  const [mWaist, setMWaist] = useState('');
  const [mChest, setMChest] = useState('');
  const [mShoulders, setMShoulders] = useState('');
  const [mArms, setMArms] = useState('');
  const [mForearms, setMForearms] = useState('');
  const [mThighs, setMThighs] = useState('');
  const [mCalves, setMCalves] = useState('');
  const [mNotes, setMNotes] = useState('');

  // Photo upload & comparison states
  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');
  const [photoDate, setPhotoDate] = useState(todayISO);
  const [photoNotes, setPhotoNotes] = useState('');
  const [photoFilterAngle, setPhotoFilterAngle] = useState<PhotoAngle | 'all'>('all');
  const [compareAngle, setCompareAngle] = useState<PhotoAngle>('front');
  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const dateBounds = useMemo(() => {
    if (range === '7d') {
      const days = getLastNDaysISOs(7, new Date(`${todayISO}T00:00:00`));
      return { start: days[0], end: days[days.length - 1] };
    }
    if (range === '30d') {
      const days = getLastNDaysISOs(30, new Date(`${todayISO}T00:00:00`));
      return { start: days[0], end: days[days.length - 1] };
    }
    if (range === '90d') {
      const days = getLastNDaysISOs(90, new Date(`${todayISO}T00:00:00`));
      return { start: days[0], end: days[days.length - 1] };
    }
    return { start: customStart, end: customEnd };
  }, [range, todayISO, customStart, customEnd]);

  const inRange = (d: string) => d >= dateBounds.start && d <= dateBounds.end;

  // Chart Datasets (strictly real recorded data)
  const weightWaistChestData = useMemo(
    () =>
      bodyMeasurements
        .filter((m) => inRange(m.date))
        .map((m) => ({
          date: m.date.slice(5),
          fullDate: m.date,
          weightKg: m.weightKg,
          waistIn: m.waistIn ?? null,
          chestIn: m.chestIn ?? null,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bodyMeasurements, dateBounds]
  );

  const strengthData = useMemo(() => {
    return workoutSessions
      .filter((s) => (s.status === 'completed' || s.status === 'incomplete_saved') && inRange(s.date))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((s) => {
        const entry = s.exercises.find((e) => e.exerciseId === selectedStrengthExId && !e.skipped);
        if (!entry) return null;
        const completedSets = entry.sets.filter((st) => st.completed && !st.isWarmup && st.weightKg > 0);
        if (completedSets.length === 0) return null;
        const topWeight = Math.max(...completedSets.map((st) => st.weightKg));
        const bestEst1Rm = Math.max(...completedSets.map((st) => estimateOneRepMax(st.weightKg, st.reps)));
        return {
          date: s.date.slice(5),
          topWeight,
          est1Rm: bestEst1Rm,
        };
      })
      .filter((x): x is { date: string; topWeight: number; est1Rm: number } => x !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutSessions, selectedStrengthExId, dateBounds]);

  const nutritionChartData = useMemo(() => {
    const byDay = new Map<string, { calories: number; protein: number }>();
    for (const f of foodLogs) {
      if (!inRange(f.date)) continue;
      const cur = byDay.get(f.date) ?? { calories: 0, protein: 0 };
      cur.calories += f.calories;
      cur.protein += f.protein;
      byDay.set(f.date, cur);
    }
    return Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date: date.slice(5),
        calories: Math.round(val.calories),
        protein: Math.round(val.protein),
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foodLogs, dateBounds]);

  const sleepChartData = useMemo(
    () =>
      recoveryLogs
        .filter((r) => inRange(r.date) && r.sleepHours > 0)
        .map((r) => ({
          date: r.date.slice(5),
          sleepHours: r.sleepHours,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recoveryLogs, dateBounds]
  );

  const weeklyAdherenceData = useMemo(() => {
    const compulsory = new Set(workoutDays.filter((d) => d.isCompulsory).map((d) => d.dayOfWeek));
    const byWeek = new Map<string, Set<string>>();
    for (const s of workoutSessions) {
      if (s.status !== 'completed' || !compulsory.has(s.dayOfWeek) || !inRange(s.date)) continue;
      const wk = getWeekStartISO(new Date(`${s.date}T00:00:00`));
      const set = byWeek.get(wk) ?? new Set<string>();
      set.add(s.date);
      byWeek.set(wk, set);
    }
    return Array.from(byWeek.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([wk, dates]) => ({
        week: wk.slice(5),
        adherence: Math.min(100, Math.round((dates.size / 5) * 100)),
        sessions: dates.size,
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutSessions, workoutDays, dateBounds]);

  const handleSaveMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(mWeight);
    if (isNaN(w) || w < 30 || w > 250) return;

    const optNum = (s: string) => {
      const n = parseFloat(s);
      return !isNaN(n) && n > 0 ? Math.round(n * 10) / 10 : undefined;
    };

    const entry: BodyMeasurement = {
      id: `bm-${mDate}-${Date.now()}`,
      date: mDate,
      weightKg: Math.round(w * 100) / 100,
      waistIn: optNum(mWaist),
      chestIn: optNum(mChest),
      shouldersIn: optNum(mShoulders),
      upperArmsIn: optNum(mArms),
      forearmsIn: optNum(mForearms),
      thighsIn: optNum(mThighs),
      calvesIn: optNum(mCalves),
      notes: mNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await saveBodyMeasurement(entry);
    setMeasModalOpen(false);
    setMWaist('');
    setMChest('');
    setMShoulders('');
    setMArms('');
    setMForearms('');
    setMThighs('');
    setMCalves('');
    setMNotes('');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const latestW = bodyMeasurements[bodyMeasurements.length - 1]?.weightKg;
      await saveProgressPhoto({
        id: `photo-${photoDate}-${photoAngle}-${Date.now()}`,
        date: photoDate,
        angle: photoAngle,
        dataUrl: reader.result, // Original unaltered image data
        weightAtDateKg: latestW,
        notes: photoNotes.trim() || undefined,
        createdAt: new Date().toISOString(),
      });
      setPhotoNotes('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const photosForCompare = useMemo(
    () =>
      progressPhotos
        .filter((p) => p.angle === compareAngle)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [progressPhotos, compareAngle]
  );

  const leftPhoto =
    photosForCompare.find((p) => p.id === compareLeftId) ?? photosForCompare[0] ?? null;
  const rightPhoto =
    photosForCompare.find((p) => p.id === compareRightId) ??
    photosForCompare[photosForCompare.length - 1] ??
    null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Body Progress &amp; Analytics</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Real recorded trends · Chronological photo comparisons · Actual vs estimated PRs
          </p>
        </div>
        <Button size="sm" onClick={() => setMeasModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Record Measurement
        </Button>
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 gap-1">
        {[
          { id: 'charts', label: 'Analytics Charts', icon: ChartLine },
          { id: 'measurements', label: `Measurements (${bodyMeasurements.length})`, icon: Ruler },
          { id: 'photos', label: `Photos (${progressPhotos.length})`, icon: Camera },
          { id: 'prs', label: `Personal Records (${personalRecords.length})`, icon: Trophy },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as ProgressTab)}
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

      {/* TAB 1: CHARTS */}
      {tab === 'charts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['7d', '30d', '90d', 'custom'] as RangePreset[]).map((r) => (
              <Button
                key={r}
                size="sm"
                variant={range === r ? 'primary' : 'outline'}
                onClick={() => setRange(r)}
              >
                {r === '7d' ? 'Weekly (7d)' : r === '30d' ? 'Monthly (30d)' : r === '90d' ? '90 Days' : 'Custom Range'}
              </Button>
            ))}
            {range === 'custom' && (
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  className="h-8 w-36 text-xs"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                />
                <span className="text-xs text-[var(--text-muted)]">to</span>
                <Input
                  type="date"
                  className="h-8 w-36 text-xs"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Weight Trend */}
            <Card>
              <CardHeader>
                <CardTitle>Body-Weight Trend (kg)</CardTitle>
                <CardDescription>Starting baseline: {profile.startingWeightKg} kg</CardDescription>
              </CardHeader>
              <CardContent>
                {weightWaistChestData.length === 0 ? (
                  <EmptyChart label="No weight entries in this date range." />
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={weightWaistChestData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#253328" />
                        <XAxis dataKey="date" stroke="#7c8477" fontSize={11} />
                        <YAxis stroke="#7c8477" fontSize={11} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#121a14',
                            borderColor: '#384833',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="weightKg"
                          name="Weight (kg)"
                          stroke="#e5dcc5"
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Waist & Chest Trend */}
            <Card>
              <CardHeader>
                <CardTitle>Waist &amp; Chest Measurement Trend (inches)</CardTitle>
                <CardDescription>Starting waist: {profile.startingWaistIn}&quot;</CardDescription>
              </CardHeader>
              <CardContent>
                {weightWaistChestData.every((d) => d.waistIn === null && d.chestIn === null) ? (
                  <EmptyChart label="Log waist or chest measurements to chart body recomposition." />
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={weightWaistChestData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#253328" />
                        <XAxis dataKey="date" stroke="#7c8477" fontSize={11} />
                        <YAxis stroke="#7c8477" fontSize={11} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#121a14',
                            borderColor: '#384833',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="waistIn"
                          name="Waist (in)"
                          stroke="#c8ae6d"
                          strokeWidth={2.5}
                          connectNulls
                          dot={{ r: 4 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="chestIn"
                          name="Chest (in)"
                          stroke="#6f9e6b"
                          strokeWidth={2}
                          connectNulls
                          dot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Strength Progression */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Strength Progression</CardTitle>
                  <CardDescription>Top working weight vs estimated 1RM</CardDescription>
                </div>
                <Select
                  className="w-48 h-8 text-xs"
                  value={selectedStrengthExId}
                  onChange={(e) => setSelectedStrengthExId(e.target.value)}
                >
                  {exercises.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              </CardHeader>
              <CardContent>
                {strengthData.length === 0 ? (
                  <EmptyChart label="Log completed sets for this exercise to chart strength progression." />
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={strengthData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#253328" />
                        <XAxis dataKey="date" stroke="#7c8477" fontSize={11} />
                        <YAxis stroke="#7c8477" fontSize={11} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#121a14',
                            borderColor: '#384833',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="topWeight"
                          name="Top Weight (kg)"
                          stroke="#e5dcc5"
                          strokeWidth={2.5}
                        />
                        <Line
                          type="monotone"
                          dataKey="est1Rm"
                          name="Est. 1RM (kg)"
                          stroke="#c8ae6d"
                          strokeDasharray="4 4"
                          strokeWidth={2}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Weekly Training Adherence */}
            <Card>
              <CardHeader>
                <CardTitle>Weekly Training Adherence (%)</CardTitle>
                <CardDescription>
                  Based on {profile.trainingFrequencyDays || 5} compulsory sessions/week
                </CardDescription>
              </CardHeader>
              <CardContent>
                {weeklyAdherenceData.length === 0 ? (
                  <EmptyChart label="Complete workouts to visualize weekly training adherence." />
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklyAdherenceData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#253328" />
                        <XAxis dataKey="week" stroke="#7c8477" fontSize={11} />
                        <YAxis stroke="#7c8477" fontSize={11} domain={[0, 100]} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#121a14',
                            borderColor: '#384833',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="adherence" name="Adherence (%)" fill="#6f9e6b" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Daily Protein & Calories */}
            <Card>
              <CardHeader>
                <CardTitle>Daily Protein &amp; Calorie Intake</CardTitle>
                <CardDescription>
                  Targets: {profile.proteinTargetMin}–{profile.proteinTargetMax}g P · {profile.calorieTargetMin}–{profile.calorieTargetMax} kcal
                </CardDescription>
              </CardHeader>
              <CardContent>
                {nutritionChartData.length === 0 ? (
                  <EmptyChart label="Log meals in Nutrition to chart daily protein and calories." />
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={nutritionChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#253328" />
                        <XAxis dataKey="date" stroke="#7c8477" fontSize={11} />
                        <YAxis yAxisId="left" stroke="#7c8477" fontSize={11} />
                        <YAxis yAxisId="right" orientation="right" stroke="#7c8477" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#121a14',
                            borderColor: '#384833',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Bar yAxisId="left" dataKey="calories" name="Calories (kcal)" fill="#e5dcc5" radius={[6, 6, 0, 0]} />
                        <Line yAxisId="right" type="monotone" dataKey="protein" name="Protein (g)" stroke="#c8ae6d" strokeWidth={2.5} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Sleep Duration */}
            <Card>
              <CardHeader>
                <CardTitle>Sleep Duration (hours)</CardTitle>
                <CardDescription>Baseline: {profile.sleepBaselineHours} · Goal: {profile.sleepTargetHours}h</CardDescription>
              </CardHeader>
              <CardContent>
                {sleepChartData.length === 0 ? (
                  <EmptyChart label="Record sleep in Dashboard or Recovery to plot sleep consistency." />
                ) : (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={sleepChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#253328" />
                        <XAxis dataKey="date" stroke="#7c8477" fontSize={11} />
                        <YAxis stroke="#7c8477" fontSize={11} domain={[4, 10]} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#121a14',
                            borderColor: '#384833',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="sleepHours"
                          name="Sleep (hrs)"
                          stroke="#c8ae6d"
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: BODY MEASUREMENTS */}
      {tab === 'measurements' && (
        <div className="space-y-3">
          {bodyMeasurements
            .slice()
            .reverse()
            .map((m) => (
              <Card key={m.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{m.date}</span>
                      <Badge variant="accent">{m.weightKg} kg</Badge>
                      {m.waistIn && <Badge variant="emerald">Waist {m.waistIn}&quot;</Badge>}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {m.chestIn && <span>Chest: {m.chestIn}&quot;</span>}
                      {m.shouldersIn && <span>Shoulders: {m.shouldersIn}&quot;</span>}
                      {m.upperArmsIn && <span>Upper Arms: {m.upperArmsIn}&quot;</span>}
                      {m.forearmsIn && <span>Forearms: {m.forearmsIn}&quot;</span>}
                      {m.thighsIn && <span>Thighs: {m.thighsIn}&quot;</span>}
                      {m.calvesIn && <span>Calves: {m.calvesIn}&quot;</span>}
                    </div>
                    {m.notes && <p className="text-xs text-[var(--text-muted)] mt-1">{m.notes}</p>}
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteBodyMeasurement(m.id)}
                    aria-label="Delete measurement"
                  >
                    <Trash2 className="h-4 w-4 text-rose-400" />
                  </Button>
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      {/* TAB 3: PROGRESS PHOTOGRAPHS */}
      {tab === 'photos' && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Upload Progress Photograph</CardTitle>
              <CardDescription>
                Stored privately on your device (and optional Supabase Storage). Photos are never altered or beautified.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!profile.photoStorageConsent ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs space-y-2.5">
                  <div className="font-semibold text-amber-300">
                    Privacy Permission Required for Progress Photographs
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    Progress photos stay private to your account ({profile.name}) and are never altered, beautified, or shared. Confirm below if you would like to store photos on this account.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => updateProfile({ photoStorageConsent: true })}
                  >
                    Allow Private Photo Storage
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                  <div>
                    <Label htmlFor="photo-date">Date</Label>
                    <Input
                      id="photo-date"
                      type="date"
                      value={photoDate}
                      onChange={(e) => setPhotoDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="photo-angle">Angle</Label>
                    <Select
                      id="photo-angle"
                      value={photoAngle}
                      onChange={(e) => setPhotoAngle(e.target.value as PhotoAngle)}
                    >
                      <option value="front">Front</option>
                      <option value="side">Side</option>
                      <option value="back">Back</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="photo-notes">Notes (optional)</Label>
                    <Input
                      id="photo-notes"
                      placeholder="Morning fasted, natural lighting..."
                      value={photoNotes}
                      onChange={(e) => setPhotoNotes(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="photo-file-input" className="sr-only">
                      Choose Image
                    </Label>
                    <label className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-foreground)] hover:brightness-95">
                      <Upload className="h-4 w-4" />
                      Upload Photo
                      <input
                        id="photo-file-input"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                      />
                    </label>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Side-by-Side Comparison */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Columns2 className="h-4 w-4 text-[var(--accent)]" />
                  Chronological Comparison
                </CardTitle>
                <CardDescription>Compare two dates side by side</CardDescription>
              </div>
              <Select
                className="w-32 h-8 text-xs"
                value={compareAngle}
                onChange={(e) => setCompareAngle(e.target.value as PhotoAngle)}
              >
                <option value="front">Front</option>
                <option value="side">Side</option>
                <option value="back">Back</option>
              </Select>
            </CardHeader>
            <CardContent>
              {photosForCompare.length < 2 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                  Upload at least 2 {compareAngle} photos from different dates to enable side-by-side comparison.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Select
                      value={leftPhoto?.id ?? ''}
                      onChange={(e) => setCompareLeftId(e.target.value)}
                    >
                      {photosForCompare.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.date} {p.weightAtDateKg ? `(${p.weightAtDateKg} kg)` : ''}
                        </option>
                      ))}
                    </Select>
                    {leftPhoto && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={leftPhoto.dataUrl}
                        alt={`Comparison left ${leftPhoto.date}`}
                        className="w-full h-72 object-cover rounded-xl border border-[var(--border-subtle)]"
                      />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Select
                      value={rightPhoto?.id ?? ''}
                      onChange={(e) => setCompareRightId(e.target.value)}
                    >
                      {photosForCompare.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.date} {p.weightAtDateKg ? `(${p.weightAtDateKg} kg)` : ''}
                        </option>
                      ))}
                    </Select>
                    {rightPhoto && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={rightPhoto.dataUrl}
                        alt={`Comparison right ${rightPhoto.date}`}
                        className="w-full h-72 object-cover rounded-xl border border-[var(--border-subtle)]"
                      />
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Gallery */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {(['all', 'front', 'side', 'back'] as const).map((a) => (
                <Button
                  key={a}
                  size="sm"
                  variant={photoFilterAngle === a ? 'primary' : 'outline'}
                  onClick={() => setPhotoFilterAngle(a)}
                  className="capitalize"
                >
                  {a}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {progressPhotos
                .filter((p) => photoFilterAngle === 'all' || p.angle === photoFilterAngle)
                .map((p) => (
                  <Card key={p.id} className="overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.dataUrl} alt={`${p.angle} ${p.date}`} className="w-full h-56 object-cover" />
                    <CardContent className="p-3 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold capitalize">
                          {p.angle} · {p.date}
                        </div>
                        {p.weightAtDateKg && (
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {p.weightAtDateKg} kg
                          </div>
                        )}
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteProgressPhoto(p.id)}
                        aria-label="Delete photo"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PERSONAL RECORDS */}
      {tab === 'prs' && (
        <div className="space-y-3">
          {personalRecords.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-xs text-[var(--text-muted)]">
                No personal records recorded yet. Log completed working sets in Workout to track actual PRs and estimated 1RMs.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {personalRecords.map((pr) => {
                const ex = exerciseMap.get(pr.exerciseId);
                return (
                  <Card key={pr.id}>
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold">{ex?.name ?? pr.exerciseId}</span>
                        <Badge variant="accent">PR Tracked</Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5">
                          <div className="text-[10px] text-[var(--text-muted)] uppercase">
                            Actual Heaviest
                          </div>
                          <div className="font-bold mt-0.5 tabular-nums">
                            {pr.highestWeightKg} kg × {pr.highestWeightReps}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {pr.highestWeightDate}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5">
                          <div className="text-[10px] text-[var(--text-muted)] uppercase">
                            Actual Rep PR
                          </div>
                          <div className="font-bold mt-0.5 tabular-nums">
                            {pr.bestRepsAtWeight} reps @ {pr.bestRepsWeightKg}kg
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {pr.bestRepsDate}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5">
                          <div className="text-[10px] text-amber-400 uppercase">
                            Est. 1RM (Epley)
                          </div>
                          <div className="font-bold mt-0.5 tabular-nums">
                            {pr.estimatedOneRmKg} kg
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {pr.estimatedOneRmDate}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Record Body Measurement */}
      <Modal
        open={measModalOpen}
        onClose={() => setMeasModalOpen(false)}
        title="Record Body Measurements"
        description="Weight is required; all circumference measurements (inches) are optional."
      >
        <form onSubmit={handleSaveMeasurement} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="m-date">Date</Label>
              <Input
                id="m-date"
                type="date"
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="m-weight">Weight (kg) *</Label>
              <Input
                id="m-weight"
                type="number"
                step="0.1"
                min="30"
                max="250"
                value={mWeight}
                onChange={(e) => setMWeight(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <Label htmlFor="m-waist">Waist (in)</Label>
              <Input id="m-waist" type="number" step="0.1" value={mWaist} onChange={(e) => setMWaist(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-chest">Chest (in)</Label>
              <Input id="m-chest" type="number" step="0.1" value={mChest} onChange={(e) => setMChest(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-shoulders">Shoulders (in)</Label>
              <Input id="m-shoulders" type="number" step="0.1" value={mShoulders} onChange={(e) => setMShoulders(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-arms">Upper Arms (in)</Label>
              <Input id="m-arms" type="number" step="0.1" value={mArms} onChange={(e) => setMArms(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-forearms">Forearms (in)</Label>
              <Input id="m-forearms" type="number" step="0.1" value={mForearms} onChange={(e) => setMForearms(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-thighs">Thighs (in)</Label>
              <Input id="m-thighs" type="number" step="0.1" value={mThighs} onChange={(e) => setMThighs(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="m-calves">Calves (in)</Label>
              <Input id="m-calves" type="number" step="0.1" value={mCalves} onChange={(e) => setMCalves(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="m-notes">Notes</Label>
            <Input id="m-notes" value={mNotes} onChange={(e) => setMNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setMeasModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Measurement</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
