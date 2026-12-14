'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Camera } from 'lucide-react';
import {
  BodyMeasurement,
  PersonalRecord,
  ProgressPhoto,
  UserProfile,
  WorkoutSession,
} from '@/types/fitness';
import { formatDateISO } from '@/lib/analytics';

interface TrajectoryPoint {
  label: string;
  sublabel: string;
  weightKg: number;
  strengthIndex: number;
  sessionsCount: number;
  hasRecordedWeight: boolean;
}

export function RecompTrajectoryChart({
  profile,
  bodyMeasurements,
  workoutSessions,
  personalRecords,
  latestPhoto,
  todayISO,
}: {
  profile: UserProfile;
  bodyMeasurements: BodyMeasurement[];
  workoutSessions: WorkoutSession[];
  personalRecords: PersonalRecord[];
  latestPhoto: ProgressPhoto | null;
  todayISO: string;
}) {
  const [rangeWeeks, setRangeWeeks] = useState<4 | 12>(12);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const points = useMemo<TrajectoryPoint[]>(() => {
    const startWeight = profile.startingWeightKg || 67;
    const sortedWeights = [...bodyMeasurements].sort((a, b) => a.date.localeCompare(b.date));
    const completedSessions = workoutSessions
      .filter((s) => s.status === 'completed')
      .sort((a, b) => a.date.localeCompare(b.date));

    // Anchor baseline session tonnage for realistic relative strength index (100 = baseline)
    const getSessionVolume = (s: WorkoutSession) =>
      s.exercises.reduce(
        (sum, ex) =>
          sum +
          ex.sets.reduce((ss, st) => ss + (st.completed ? st.weightKg * Math.max(1, st.reps) : 0), 0),
        0
      );

    const firstWeekVol =
      completedSessions.length > 0 ? Math.max(100, getSessionVolume(completedSessions[0])) : 0;

    const today = new Date(`${todayISO}T00:00:00`);
    const result: TrajectoryPoint[] = [];
    let lastKnownWeight = startWeight;
    let lastStrength = 100;

    for (let i = rangeWeeks - 1; i >= 0; i--) {
      const end = new Date(today);
      end.setDate(end.getDate() - i * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);

      const startISO = formatDateISO(start);
      const endISO = formatDateISO(end);

      const weekWeights = sortedWeights.filter((m) => m.date >= startISO && m.date <= endISO);
      const hasRecordedWeight = weekWeights.length > 0;
      if (hasRecordedWeight) {
        const avg =
          weekWeights.reduce((acc, m) => acc + m.weightKg, 0) / weekWeights.length;
        lastKnownWeight = Math.round(avg * 10) / 10;
      }

      const weekSessions = completedSessions.filter(
        (s) => s.date >= startISO && s.date <= endISO
      );
      if (weekSessions.length > 0 && firstWeekVol > 0) {
        const avgVol =
          weekSessions.reduce((acc, s) => acc + getSessionVolume(s), 0) / weekSessions.length;
        const ratio = Math.round((avgVol / firstWeekVol) * 100);
        lastStrength = Math.max(85, Math.min(145, ratio));
      }

      result.push({
        label: `W${rangeWeeks - i}`,
        sublabel: `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
        weightKg: lastKnownWeight,
        strengthIndex: lastStrength,
        sessionsCount: weekSessions.length,
        hasRecordedWeight,
      });
    }

    return result;
  }, [bodyMeasurements, workoutSessions, profile.startingWeightKg, rangeWeeks, todayISO]);

  // SVG dimensions & scales
  const W = 680;
  const H = 250;
  const PL = 46;
  const PR = 48;
  const PT = 18;
  const PB = 28;
  const iw = W - PL - PR;
  const ih = H - PT - PB;

  const weights = points.map((p) => p.weightKg);
  const wMinRaw = Math.min(...weights, profile.startingWeightKg);
  const wMaxRaw = Math.max(...weights, profile.startingWeightKg);
  const wPad = Math.max(1.2, (wMaxRaw - wMinRaw) * 0.35);
  const wLo = Math.floor((wMinRaw - wPad) * 2) / 2;
  const wHi = Math.ceil((wMaxRaw + wPad) * 2) / 2;

  const strengths = points.map((p) => p.strengthIndex);
  const sMinRaw = Math.min(...strengths, 100);
  const sMaxRaw = Math.max(...strengths, 105);
  const sLo = Math.floor((sMinRaw - 4) / 2) * 2;
  const sHi = Math.ceil((sMaxRaw + 4) / 2) * 2;

  const x = (i: number) => PL + (points.length <= 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const yW = (v: number) => PT + ((wHi - v) / Math.max(0.5, wHi - wLo)) * ih;
  const yS = (v: number) => PT + ((sHi - v) / Math.max(2, sHi - sLo)) * ih;

  const weightPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${yW(p.weightKg).toFixed(1)}`)
    .join(' ');
  const strengthPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${yS(p.strengthIndex).toFixed(1)}`)
    .join(' ');

  const latestWeight =
    bodyMeasurements.length > 0
      ? bodyMeasurements[bodyMeasurements.length - 1].weightKg
      : profile.startingWeightKg;
  const weightDelta = Math.round((latestWeight - profile.startingWeightKg) * 10) / 10;

  const waistRows = bodyMeasurements.filter((m) => typeof m.waistIn === 'number' && m.waistIn > 0);
  const latestWaist =
    waistRows.length > 0 ? waistRows[waistRows.length - 1].waistIn! : profile.startingWaistIn;
  const waistDelta = Math.round((latestWaist - profile.startingWaistIn) * 10) / 10;

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;
  const hasTrendData = bodyMeasurements.length > 1 || workoutSessions.some((s) => s.status === 'completed');

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            Recomp trajectory
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Weight trend against strength index · real logged history
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-3.5 text-[11.5px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 rounded bg-[var(--accent)]" />
              Weight (kg)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-[var(--accent-ember)]" />
              Strength
            </span>
          </div>
          <div className="fl-seg" role="group" aria-label="Chart range">
            <button
              type="button"
              className="fl-seg-btn"
              aria-pressed={rangeWeeks === 12}
              onClick={() => {
                setRangeWeeks(12);
                setHoverIdx(null);
              }}
            >
              12 wk
            </button>
            <button
              type="button"
              className="fl-seg-btn"
              aria-pressed={rangeWeeks === 4}
              onClick={() => {
                setRangeWeeks(4);
                setHoverIdx(null);
              }}
            >
              4 wk
            </button>
          </div>
        </div>
      </div>

      <div className="relative mt-3" onMouseLeave={() => setHoverIdx(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full h-auto overflow-visible"
          role="img"
          aria-label="Weight trend vs strength index trajectory chart"
        >
          {[0, 1 / 3, 2 / 3, 1].map((f, idx) => {
            const y = PT + f * ih;
            const wTick = (wHi - f * (wHi - wLo)).toFixed(1);
            const sTick = Math.round(sHi - f * (sHi - sLo));
            return (
              <g key={idx}>
                <line
                  x1={PL}
                  y1={y}
                  x2={W - PR}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                />
                <text
                  x={PL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="var(--text-muted)"
                  fontSize="10"
                >
                  {wTick}
                </text>
                <text
                  x={W - PR + 8}
                  y={y + 3.5}
                  fill="var(--text-muted)"
                  fontSize="10"
                >
                  {sTick}
                </text>
              </g>
            );
          })}

          {points.map((p, i) =>
            i % 2 === 0 || i === points.length - 1 ? (
              <text
                key={p.label}
                x={x(i)}
                y={H - 8}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="10"
              >
                {p.label}
              </text>
            ) : null
          )}

          <path
            d={weightPath}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={strengthPath}
            fill="none"
            stroke="var(--accent-ember)"
            strokeWidth="2"
            strokeDasharray="6 5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((p, i) => {
            const cx = x(i);
            const cyW = yW(p.weightKg);
            const cyS = yS(p.strengthIndex);
            const active = hoverIdx === i;
            return (
              <g key={p.label}>
                <circle
                  cx={cx}
                  cy={cyW}
                  r={active ? 4.5 : 3}
                  fill="var(--bg-app)"
                  stroke="var(--accent)"
                  strokeWidth="2"
                />
                <circle
                  cx={cx}
                  cy={cyS}
                  r={active ? 4 : 2.6}
                  fill="var(--accent-ember)"
                />
                <circle
                  cx={cx}
                  cy={(cyW + cyS) / 2}
                  r="14"
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                />
              </g>
            );
          })}
        </svg>

        {activePoint && hoverIdx !== null && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[115%] rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-muted)] px-2.5 py-2 text-[11px] text-[var(--text-secondary)] shadow-xl whitespace-nowrap grid gap-0.5"
            style={{
              left: `${(x(hoverIdx) / W) * 100}%`,
              top: `${(Math.min(yW(activePoint.weightKg), yS(activePoint.strengthIndex)) / H) * 100}%`,
            }}
          >
            <strong className="text-xs font-semibold text-[var(--text-primary)]">
              {activePoint.label} · {activePoint.sublabel}
            </strong>
            <span className="tabular-nums">
              {activePoint.weightKg.toFixed(1)} kg {activePoint.hasRecordedWeight ? '(logged)' : '(baseline)'}
            </span>
            <span className="tabular-nums">
              {activePoint.strengthIndex} strength index · {activePoint.sessionsCount} workouts
            </span>
          </div>
        )}
      </div>

      {!hasTrendData && (
        <p className="text-[11px] text-[var(--text-muted)] mt-1">
          Showing starting baseline ({profile.startingWeightKg} kg). Log weigh-ins and completed workouts to plot your trend line.
        </p>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap mt-3 pt-3 border-t border-[var(--border-subtle)]">
        <div className="flex flex-wrap gap-2">
          <span className={`fl-delta ${weightDelta <= 0 ? 'fl-delta-good' : 'fl-delta-ember'} tabular-nums`}>
            {weightDelta === 0
              ? `Weight ${latestWeight} kg (start)`
              : `${weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg vs start`}
          </span>
          <span className={`fl-delta ${waistDelta <= 0 ? 'fl-delta-good' : 'fl-delta-ember'} tabular-nums`}>
            {waistDelta === 0
              ? `Waist ${latestWaist}" (start)`
              : `${waistDelta > 0 ? `+${waistDelta}` : waistDelta}" waist`}
          </span>
          <span className="fl-delta tabular-nums">
            {personalRecords.length} PRs tracked
          </span>
        </div>

        {latestPhoto ? (
          <Link
            href="/progress"
            className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={latestPhoto.dataUrl}
              alt={`Latest ${latestPhoto.angle} photo`}
              className="h-6 w-6 rounded object-cover border border-[var(--border-strong)]"
            />
            <span className="capitalize">{latestPhoto.angle} · {latestPhoto.date}</span>
          </Link>
        ) : (
          <Link
            href="/progress"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--accent)] hover:underline"
          >
            <Camera className="h-3.5 w-3.5" />
            Upload progress photo →
          </Link>
        )}
      </div>
    </div>
  );
}
