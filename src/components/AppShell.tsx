'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Compass,
  Dumbbell,
  HeartPulse,
  LayoutDashboard,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
  UserCircle2,
  Utensils,
  Wifi,
  WifiOff,
  Timer,
  X,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import { getProgrammeProgress } from '@/lib/analytics';
import { cn } from '@/components/ui/primitives';
import { AccountModal } from '@/components/AccountModal';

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

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] z-30">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-[var(--border-subtle)]">
          <div className="h-9 w-9 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/35 flex items-center justify-center">
            <Compass className="h-5 w-5 text-[var(--accent)]" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight">Vagabond</div>
            <div className="text-[11px] text-[var(--text-secondary)]">Recomposition OS</div>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-secondary)]">12-Week Cycle</span>
              <span className="font-semibold text-[var(--accent)] tabular-nums">
                Week {prog.currentWeek}/12
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              {prog.phase.name}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  active
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/25'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.href === '/workout' && activeSession && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--border-subtle)] space-y-2.5 text-xs">
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="w-full flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-left hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <UserCircle2 className="h-5 w-5 text-[var(--accent)] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold truncate">{activeAccount.displayName}</div>
              <div className="text-[10px] text-[var(--text-muted)] truncate">
                {authUser ? `Synced · ${authUser.email ?? 'Google'}` : 'Switch Profile / Sign In'}
              </div>
            </div>
          </button>
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              )}
              {isOnline ? 'Online · Local First' : 'Offline Mode'}
            </span>
            {pendingSyncCount > 0 && (
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {pendingSyncCount} saved
              </span>
            )}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Target: {profile.calorieTargetMin || '—'}–{profile.calorieTargetMax || '—'} kcal · {profile.proteinTargetMin || '—'}–{profile.proteinTargetMax || '—'}g P
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/35 flex items-center justify-center">
            <Compass className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight">Vagabond</span>
            <span className="ml-2 text-[11px] font-medium text-[var(--accent)]">
              W{prog.currentWeek}/12
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            aria-label="Accounts and Google Sign-In"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] cursor-pointer"
          >
            <UserCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="max-w-[70px] truncate">{activeAccount.displayName}</span>
          </button>
          <span
            className={cn(
              'inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] border',
              isOnline
                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
            )}
          >
            {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          </span>
          <Link
            href="/goals"
            aria-label="Goals"
            className={cn(
              'p-2 rounded-xl transition-colors',
              pathname.startsWith('/goals')
                ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            )}
          >
            <Target className="h-4 w-4" />
          </Link>
          <Link
            href="/settings"
            aria-label="Settings"
            className={cn(
              'p-2 rounded-xl transition-colors',
              pathname.startsWith('/settings')
                ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            )}
          >
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10 min-w-0">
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

        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 sm:py-6">
          {!loading && profile.onboardingCompleted === false && pathname !== '/onboarding' && (
            <div className="mb-5 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                className="inline-flex h-9 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-foreground)] shrink-0"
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

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-1 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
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
                className={cn(
                  'flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium transition-colors relative',
                  active
                    ? 'text-[var(--accent)] bg-[var(--accent)]/10'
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
