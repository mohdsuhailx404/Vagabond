'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Cloud,
  Download,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import {
  downloadFile,
  foodLogsToCsv,
  sessionsToCsv,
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
  Select,
  Switch,
} from '@/components/ui/primitives';

export default function SettingsPage() {
  const {
    profile,
    exercises,
    workoutSessions,
    foodLogs,
    isOnline,
    pendingSyncCount,
    supabaseConfigured,
    updateProfile,
    syncNow,
    exportSnapshotJson,
    importSnapshotJson,
    resetAllData,
  } = useVagabond();

  const [form, setForm] = useState(profile);
  const [statusMsg, setStatusMsg] = useState('');
  const [syncMsg, setSyncMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile(form);
    setStatusMsg('Profile and targets saved to local database.');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (typeof reader.result !== 'string') return;
        const parsed = JSON.parse(reader.result);
        await importSnapshotJson(parsed);
        setStatusMsg('Backup imported successfully.');
      } catch {
        setStatusMsg('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSync = async () => {
    const res = await syncNow();
    setSyncMsg(res.message);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings &amp; Data Control</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Personalized profile · Editable targets · Theme · Offline &amp; Google cloud sync
          </p>
        </div>
        <Link href="/onboarding">
          <Button size="sm" variant="outline">
            <Sparkles className="h-3.5 w-3.5" />
            Edit Onboarding &amp; Plan
          </Button>
        </Link>
      </div>

      {/* Appearance & Sync */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Appearance &amp; Theme</CardTitle>
            <CardDescription>Dark charcoal is default; switch to Light mode anytime</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-sm">
              {profile.theme === 'dark' ? (
                <Moon className="h-4 w-4 text-[var(--accent)]" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
              <span>{profile.theme === 'dark' ? 'Dark Mode (Default)' : 'Light Mode'}</span>
            </div>
            <Switch
              checked={profile.theme === 'dark'}
              onCheckedChange={(dark) => {
                const next = dark ? 'dark' : 'light';
                setForm((f) => ({ ...f, theme: next }));
                void updateProfile({ theme: next });
              }}
              label="Toggle dark mode"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-[var(--accent)]" />
              Persistence &amp; Synchronization
            </CardTitle>
            <CardDescription>
              Offline-first IndexedDB storage with optional Supabase PostgreSQL + Storage sync
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant={isOnline ? 'emerald' : 'warning'}>
                {isOnline ? 'Online' : 'Offline Mode'}
              </Badge>
              <Badge variant={supabaseConfigured ? 'accent' : 'outline'}>
                {supabaseConfigured ? 'Supabase Configured' : 'Local IndexedDB Mode'}
              </Badge>
              <span className="text-[var(--text-muted)]">
                Pending sync queue: {pendingSyncCount}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Button size="sm" variant="secondary" onClick={handleSync}>
                <RefreshCw className="h-3.5 w-3.5" />
                Sync / Verify Queue
              </Button>
              {syncMsg && <span className="text-xs text-[var(--text-secondary)]">{syncMsg}</span>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* User Profile & Nutritional Targets Form */}
      <form onSubmit={handleSaveTargets} className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Nutritional &amp; Lifestyle Targets</CardTitle>
            <CardDescription>
              Starting estimates for body recomposition — modify freely as your body responds
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="s-cal-min">Calories Min (kcal)</Label>
              <Input
                id="s-cal-min"
                type="number"
                value={form.calorieTargetMin}
                onChange={(e) =>
                  setForm({ ...form, calorieTargetMin: parseInt(e.target.value, 10) || 2200 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-cal-max">Calories Max (kcal)</Label>
              <Input
                id="s-cal-max"
                type="number"
                value={form.calorieTargetMax}
                onChange={(e) =>
                  setForm({ ...form, calorieTargetMax: parseInt(e.target.value, 10) || 2300 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-pro-min">Protein Min (g)</Label>
              <Input
                id="s-pro-min"
                type="number"
                value={form.proteinTargetMin}
                onChange={(e) =>
                  setForm({ ...form, proteinTargetMin: parseInt(e.target.value, 10) || 120 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-pro-max">Protein Max (g)</Label>
              <Input
                id="s-pro-max"
                type="number"
                value={form.proteinTargetMax}
                onChange={(e) =>
                  setForm({ ...form, proteinTargetMax: parseInt(e.target.value, 10) || 135 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-carb-min">Carbs Min (g)</Label>
              <Input
                id="s-carb-min"
                type="number"
                value={form.carbsTargetMin}
                onChange={(e) =>
                  setForm({ ...form, carbsTargetMin: parseInt(e.target.value, 10) || 250 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-carb-max">Carbs Max (g)</Label>
              <Input
                id="s-carb-max"
                type="number"
                value={form.carbsTargetMax}
                onChange={(e) =>
                  setForm({ ...form, carbsTargetMax: parseInt(e.target.value, 10) || 290 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-fat-min">Fat Min (g)</Label>
              <Input
                id="s-fat-min"
                type="number"
                value={form.fatTargetMin}
                onChange={(e) =>
                  setForm({ ...form, fatTargetMin: parseInt(e.target.value, 10) || 55 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-fat-max">Fat Max (g)</Label>
              <Input
                id="s-fat-max"
                type="number"
                value={form.fatTargetMax}
                onChange={(e) =>
                  setForm({ ...form, fatTargetMax: parseInt(e.target.value, 10) || 70 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-water">Water Target (Litres)</Label>
              <Input
                id="s-water"
                type="number"
                step="0.1"
                value={form.waterTargetLiters}
                onChange={(e) =>
                  setForm({ ...form, waterTargetLiters: parseFloat(e.target.value) || 2.8 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-sleep">Sleep Target (hours)</Label>
              <Input
                id="s-sleep"
                type="number"
                step="0.25"
                value={form.sleepTargetHours}
                onChange={(e) =>
                  setForm({ ...form, sleepTargetHours: parseFloat(e.target.value) || 7.5 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-walk">Daily Walking Target (min)</Label>
              <Input
                id="s-walk"
                type="number"
                value={form.dailyWalkingTargetMin}
                onChange={(e) =>
                  setForm({ ...form, dailyWalkingTargetMin: parseInt(e.target.value, 10) || 20 })
                }
              />
            </div>
            <div>
              <Label htmlFor="s-start">12-Week Programme Start Date</Label>
              <Input
                id="s-start"
                type="date"
                value={form.programmeStartDate}
                onChange={(e) => setForm({ ...form, programmeStartDate: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Personal Athlete Profile &amp; Adaptation Settings</CardTitle>
            <CardDescription>Preconfigured from your Vagabond baseline specs</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="p-name">Display Name</Label>
              <Input
                id="p-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="p-height">Height (cm)</Label>
              <Input
                id="p-height"
                type="number"
                value={form.heightCm}
                onChange={(e) => setForm({ ...form, heightCm: parseFloat(e.target.value) || 163 })}
              />
            </div>
            <div>
              <Label htmlFor="p-sw">Starting Weight (kg)</Label>
              <Input
                id="p-sw"
                type="number"
                step="0.1"
                value={form.startingWeightKg}
                onChange={(e) =>
                  setForm({ ...form, startingWeightKg: parseFloat(e.target.value) || 67 })
                }
              />
            </div>
            <div>
              <Label htmlFor="p-waist">Starting Waist (in)</Label>
              <Input
                id="p-waist"
                type="number"
                step="0.1"
                value={form.startingWaistIn}
                onChange={(e) =>
                  setForm({ ...form, startingWaistIn: parseFloat(e.target.value) || 32 })
                }
              />
            </div>
            <div>
              <Label htmlFor="p-timing">Workout Timing</Label>
              <Input
                id="p-timing"
                value={form.workoutTiming}
                onChange={(e) => setForm({ ...form, workoutTiming: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="p-exp">Training Experience</Label>
              <Select
                id="p-exp"
                value={form.experience}
                onChange={(e) =>
                  setForm({
                    ...form,
                    experience: e.target.value as 'Beginner' | 'Intermediate' | 'Advanced',
                  })
                }
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="p-w1-pct">Onboarding Week 1 Weight %</Label>
              <Input
                id="p-w1-pct"
                type="number"
                min="50"
                max="100"
                value={form.onboardingWeek1WeightPct}
                onChange={(e) =>
                  setForm({
                    ...form,
                    onboardingWeek1WeightPct: parseInt(e.target.value, 10) || 75,
                  })
                }
              />
            </div>
            <div>
              <Label htmlFor="p-w1-red">Onboarding Week 1 Set Reduction</Label>
              <Input
                id="p-w1-red"
                type="number"
                min="0"
                max="3"
                value={form.onboardingWeek1SetReduction}
                onChange={(e) =>
                  setForm({
                    ...form,
                    onboardingWeek1SetReduction: parseInt(e.target.value, 10) || 0,
                  })
                }
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                <Save className="h-4 w-4" />
                Save Profile &amp; Targets
              </Button>
            </div>
          </CardContent>
        </Card>

        {statusMsg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-400">
            {statusMsg}
          </div>
        )}
      </form>

      {/* Export / Import / Reset */}
      <Card>
        <CardHeader>
          <CardTitle>Data Export, Backup &amp; Reset</CardTitle>
          <CardDescription>
            Export all workouts, nutrition logs, measurements, photos, and settings anytime
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="secondary"
              onClick={() => {
                const snap = exportSnapshotJson();
                downloadFile(
                  `vagabond-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  JSON.stringify(snap, null, 2),
                  'application/json'
                );
              }}
            >
              <Download className="h-4 w-4" />
              Export Full JSON Backup
            </Button>

            <Button
              variant="secondary"
              onClick={() =>
                downloadFile(
                  `vagabond-workouts-${new Date().toISOString().slice(0, 10)}.csv`,
                  sessionsToCsv(workoutSessions, exercises),
                  'text/csv'
                )
              }
            >
              <Download className="h-4 w-4" />
              Export Workouts CSV
            </Button>

            <Button
              variant="secondary"
              onClick={() =>
                downloadFile(
                  `vagabond-nutrition-${new Date().toISOString().slice(0, 10)}.csv`,
                  foodLogsToCsv(foodLogs),
                  'text/csv'
                )
              }
            >
              <Download className="h-4 w-4" />
              Export Nutrition CSV
            </Button>

            <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] px-4 text-sm font-medium hover:bg-[var(--bg-muted)]">
              <Upload className="h-4 w-4" />
              Import JSON Backup
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportFile}
              />
            </label>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-secondary)]">
              Resetting restores the original Vagabond split, food database, and baseline measurements.
            </div>
            {!confirmReset ? (
              <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset All Data
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    await resetAllData();
                    setConfirmReset(false);
                    setStatusMsg('All data reset to Vagabond defaults.');
                  }}
                >
                  Confirm Full Reset
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
