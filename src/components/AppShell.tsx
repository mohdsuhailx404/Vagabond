'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Dumbbell,
  HeartPulse,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Utensils,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import { getProgrammeProgress } from '@/lib/analytics';
import { cn, ProgressBar } from '@/components/ui/primitives';
import { AccountModal } from '@/components/AccountModal';
import { VagabondEmblem, VagabondWordmark } from '@/components/VagabondLogo';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workout', label: 'Workout', icon: Dumbbell },
  { href: '/nutrition', label: 'Nutrition', icon: Utensils },
  { href: '/progress', label: 'Progress', icon: TrendingUp },
  { href: '/recovery', label: 'Recovery', icon: HeartPulse },
  { href: '/goals', label: 'Goals', icon: Target },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_ITEMS = NAV_ITEMS.slice(0, 5);

const TRAIL_POINTS: [number, number][] = [
  [6, 56],
  [20, 53],
  [33, 55],
  [47, 47],
  [61, 49],
  [74, 41],
  [88, 43],
  [102, 34],
  [115, 36],
  [129, 28],
  [143, 30],
  [156, 20],
];

function getInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'VG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    loading,
    isOnline,
    pendingSyncCount,
    activeAccount,
    authUser,
    profile,
    workoutSessions,
    todayISO,
    activeSession,
    restTimer,
    stopRestTimer,
    adjustRestTimer,
  } = useVagabond();

  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const prog = getProgrammeProgress(profile, workoutSessions, todayISO);
  const weekPct = Math.min(100, Math.max(8, Math.round((prog.currentWeek / 12) * 100)));
  const activeTrailPoints = TRAIL_POINTS.slice(0, Math.max(1, Math.min(12, prog.currentWeek)));
  const fullTrailPath = TRAIL_POINTS.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
  const activeTrailPath = activeTrailPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
  const currentTrailEnd = activeTrailPoints[activeTrailPoints.length - 1];

  const completedSessionCount = useMemo(
    () => workoutSessions.filter((s) => s.status === 'completed').length,
    [workoutSessions]
  );

  const dateLabel = useMemo(() => {
    try {
      return new Date(`${todayISO}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return todayISO;
    }
  }, [todayISO]);

  const pageHeader = useMemo(() => {
    const dayNum = Math.min(84, Math.max(1, prog.elapsedDays + 1));
    if (pathname === '/') {
      return {
        title: 'Field log',
        meta: `${dateLabel} · Day ${dayNum} · ${prog.phase.name}`,
      };
    }
    if (pathname.startsWith('/workout')) {
      return {
        title: 'Training',
        meta: `${profile.trainingFrequencyDays}-day split · Week ${prog.currentWeek} of 12`,
      };
    }
    if (pathname.startsWith('/nutrition')) {
      return {
        title: 'Fuel',
        meta: `Protein ${profile.proteinTargetMin}–${profile.proteinTargetMax} g · ${profile.calorieTargetMin}–${profile.calorieTargetMax} kcal`,
      };
    }
    if (pathname.startsWith('/progress')) {
      return {
        title: 'Progress',
        meta: `12-week composition & strength trajectory · Week ${prog.currentWeek}`,
      };
    }
    if (pathname.startsWith('/recovery')) {
      return {
        title: 'Recovery',
        meta: `Sleep goal ${profile.sleepTargetHours}h · Readiness & daily habits`,
      };
    }
    if (pathname.startsWith('/goals')) {
      return {
        title: 'Transformation roadmap',
        meta: `${prog.phase.name} · ${prog.remainingDays} days remaining`,
      };
    }
    if (pathname.startsWith('/settings')) {
      return {
        title: 'Settings',
        meta: `Targets, onboarding, reminders & export`,
      };
    }
    if (pathname.startsWith('/onboarding')) {
      return {
        title: 'Personalized setup',
        meta: `PROJECT RECOMP plan generator`,
      };
    }
    return {
      title: 'Vagabond',
      meta: `${dateLabel} · Week ${prog.currentWeek} of 12`,
    };
  }, [pathname, dateLabel, prog, profile]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const initials = getInitials(activeAccount.displayName);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop Left Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 border-r border-[var(--border-subtle)] bg-[var(--bg-rail)] z-30 px-3.5 py-5 gap-6 overflow-y-auto">
        <Link href="/" className="px-2 block">
          <VagabondWordmark />
        </Link>

        <nav className="flex-1 flex flex-col gap-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 min-h-[44px] px-3 rounded-[10px] text-[13.5px] font-medium transition-colors',
                  active
                    ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] shrink-0 transition-colors',
                    active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                  )}
                />
                <span>{item.label}</span>
                {item.href === '/workout' && activeSession && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Chapter / 12-Week Cycle Trail Card */}
        <div className="mt-auto space-y-3">
          <Link
            href="/goals"
            className="block rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] p-3.5 transition-colors"
          >
            <p className="micro">12-Week Cycle</p>
            <p className="font-display text-[15px] font-semibold mt-0.5 truncate text-[var(--text-primary)]">
              {prog.phase.name}
            </p>
            <svg
              className="block w-full h-auto my-2.5"
              viewBox="0 0 168 64"
              aria-hidden="true"
            >
              <path
                d={fullTrailPath}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d={activeTrailPath}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <circle cx={currentTrailEnd[0]} cy={currentTrailEnd[1]} r="3.5" fill="var(--accent)" />
            </svg>
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] mb-1.5">
              <span>Week {prog.currentWeek} of 12</span>
              <span className="tabular-nums">{weekPct}%</span>
            </div>
            <ProgressBar value={weekPct} max={100} />
          </Link>

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="w-full flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-left hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <span className="h-8 w-8 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] flex items-center justify-center text-[11px] font-semibold shrink-0 text-[var(--text-primary)]">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate">{activeAccount.displayName}</div>
              <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                {authUser ? `Synced · ${authUser.email ?? 'Google'}` : 'Switch Profile / Sync'}
              </div>
            </div>
          </button>

          <div className="flex items-center justify-between px-1 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isOnline ? 'bg-[var(--accent)]' : 'bg-[var(--accent-ember)]'
                )}
              />
              {isOnline ? 'Online · Local First' : 'Offline Mode'}
            </span>
            {pendingSyncCount > 0 && <span className="tabular-nums">{pendingSyncCount} saved</span>}
          </div>
        </div>
      </aside>

      {/* Workspace (Sticky Topbar + Content) */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0 min-h-screen">
        {/* Sticky Topbar (Desktop & Mobile) */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/95 backdrop-blur-md px-4 sm:px-7 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Link href="/" className="lg:hidden flex items-center gap-2 shrink-0">
              <div className="h-8 w-8 rounded-xl overflow-hidden border border-[var(--border-strong)] bg-[#121714]">
                <VagabondEmblem className="w-full h-full rounded-none" />
              </div>
            </Link>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-[21px] font-semibold leading-tight tracking-[-0.02em] truncate">
                {pageHeader.title}
              </h1>
              <p className="text-[11px] sm:text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                {pageHeader.meta}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex fl-pill">
              <span className={cn('fl-dot', !isOnline && 'fl-dot-ember')} />
              {isOnline ? (authUser ? 'Cloud Ready' : 'Local-first') : 'Offline'}
            </span>
            <span className="hidden md:inline-flex fl-pill tabular-nums">
              <span className="fl-dot" />
              {completedSessionCount} logged · {prog.adherencePct}% adh
            </span>
            <span className="sm:hidden inline-flex items-center justify-center p-1.5 rounded-full border border-[var(--border-subtle)]">
              {isOnline ? (
                <Wifi className="h-3 w-3 text-[var(--accent)]" />
              ) : (
                <WifiOff className="h-3 w-3 text-[var(--accent-ember)]" />
              )}
            </span>
            <Link
              href="/goals"
              aria-label="Goals"
              className={cn(
                'lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[9px] border border-[var(--border-subtle)] transition-colors',
                pathname.startsWith('/goals')
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent)] border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
              )}
            >
              <Target className="h-4 w-4" />
            </Link>
            <Link
              href="/settings"
              aria-label="Open settings"
              className={cn(
                'inline-flex items-center justify-center w-9 h-9 rounded-[9px] border border-[var(--border-subtle)] transition-colors',
                pathname.startsWith('/settings')
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent)] border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              )}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              aria-label={`Account switcher (${activeAccount.displayName})`}
              title={`${activeAccount.displayName} — Switch profile / Cloud sync`}
              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-semibold flex items-center justify-center hover:border-[var(--accent)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 pb-24 lg:pb-12 min-w-0">
          {/* Global Active Rest Timer Floating Pill */}
          {restTimer.active && (
            <div className="fixed bottom-20 right-4 left-4 sm:left-auto sm:w-80 lg:bottom-6 lg:right-6 z-40">
              <div className="rounded-2xl border border-[var(--accent)]/50 bg-[var(--bg-surface-elevated)]/95 backdrop-blur-md px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Timer className="h-5 w-5 text-[var(--accent)] shrink-0 animate-pulse" />
                  <div className="min-w-0">
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      Rest Timer · {restTimer.exerciseName}
                    </div>
                    <div className="text-lg font-bold tabular-nums text-[var(--accent)]">
                      {formatTimer(restTimer.secondsLeft)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustRestTimer(-15)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-muted)] text-xs font-medium hover:bg-[var(--border-subtle)] cursor-pointer"
                  >
                    -15s
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustRestTimer(15)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-muted)] text-xs font-medium hover:bg-[var(--border-subtle)] cursor-pointer"
                  >
                    +15s
                  </button>
                  <button
                    type="button"
                    onClick={stopRestTimer}
                    aria-label="Stop rest timer"
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="mx-auto max-w-[1360px] px-4 sm:px-7 py-5 sm:py-6">
            {!loading && profile.onboardingCompleted === false && pathname !== '/onboarding' && (
              <div className="mb-5 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs">
                  <Sparkles className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-sm">
                      Welcome, {activeAccount.displayName} — Let&apos;s build your personalized plan
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      Complete the quick onboarding questionnaire so your workout split, exercise list, calorie estimate, and meal templates fit your body, equipment, and diet.
                    </p>
                  </div>
                </div>
                <Link
                  href="/onboarding"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-foreground)] shrink-0"
                >
                  Start Onboarding →
                </Link>
              </div>
            )}
            {loading ? (
              <div className="space-y-4 py-8">
                <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                  <Activity className="h-5 w-5 text-[var(--accent)] animate-spin" />
                  <span className="text-sm font-medium">Loading Vagabond local workspace...</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-40 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse"
                    />
                  ))}
                </div>
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-rail)]/95 backdrop-blur-md px-1 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center min-h-[48px] py-1 rounded-xl text-[10.5px] font-medium transition-colors relative',
                  active
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                )}
              >
                <Icon className="h-4 w-4 mb-0.5" />
                <span>{item.label}</span>
                {item.href === '/workout' && activeSession && (
                  <span className="absolute top-1.5 right-4 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <AccountModal open={accountModalOpen} onClose={() => setAccountModalOpen(false)} />
    </div>
  );
}
