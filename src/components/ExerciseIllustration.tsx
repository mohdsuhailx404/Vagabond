'use client';

import React from 'react';
import { MuscleGroup } from '@/types/fitness';

export function ExerciseIllustration({
  illustrationKey,
  muscle,
  className = 'w-12 h-12',
}: {
  illustrationKey: string;
  muscle: MuscleGroup;
  className?: string;
}) {
  const accent = '#e5dcc5';
  const body = '#7c8477';
  const equip = '#c8ae6d';

  const renderGlyph = () => {
    switch (illustrationKey) {
      case 'chest-press':
      case 'incline-press':
        return (
          <g>
            {/* Bench */}
            <line x1="10" y1="36" x2="34" y2={illustrationKey === 'incline-press' ? '22' : '36'} stroke={equip} strokeWidth="2.5" strokeLinecap="round" />
            {/* Torso + head */}
            <circle cx={illustrationKey === 'incline-press' ? 32 : 34} cy={illustrationKey === 'incline-press' ? 18 : 30} r="3" fill={body} />
            <line x1="16" y1="32" x2="30" y2={illustrationKey === 'incline-press' ? 22 : 31} stroke={body} strokeWidth="3" strokeLinecap="round" />
            {/* Pressing arms + arrow */}
            <line x1="25" y1="26" x2="25" y2="12" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
            <line x1="19" y1="12" x2="31" y2="12" stroke={equip} strokeWidth="3" strokeLinecap="round" />
            <path d="M25 6 L22 10 M25 6 L28 10" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'cable-fly':
      case 'rear-delt':
        return (
          <g>
            <circle cx="24" cy="13" r="3" fill={body} />
            <line x1="24" y1="16" x2="24" y2="33" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <path d="M10 20 Q17 24 23 22" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M38 20 Q31 24 25 22" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <circle cx="9" cy="20" r="2" fill={equip} />
            <circle cx="39" cy="20" r="2" fill={equip} />
          </g>
        );
      case 'triceps-pushdown':
      case 'overhead-triceps':
      case 'straight-arm-pulldown':
        return (
          <g>
            <line x1="12" y1="8" x2="36" y2="8" stroke={equip} strokeWidth="2" strokeLinecap="round" />
            <circle cx="22" cy="15" r="3" fill={body} />
            <line x1="22" y1="18" x2="22" y2="35" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <line x1="22" y1="20" x2="28" y2="25" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
            <line x1="28" y1="25" x2="28" y2="34" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
            <line x1="28" y1="8" x2="28" y2="25" stroke={equip} strokeWidth="1.2" strokeDasharray="2 2" />
          </g>
        );
      case 'lat-pulldown':
      case 'pullup':
        return (
          <g>
            <line x1="10" y1="10" x2="38" y2="10" stroke={equip} strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="24" cy="20" r="3" fill={body} />
            <line x1="24" y1="23" x2="24" y2="38" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <path d="M13 10 L17 22 L24 23 L31 22 L35 10" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'supported-row':
      case 'cable-row':
      case 'db-row':
        return (
          <g>
            <circle cx="29" cy="17" r="3" fill={body} />
            <line x1="17" y1="32" x2="28" y2="20" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <line x1="27" y1="22" x2="18" y2="26" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
            <line x1="18" y1="26" x2="12" y2="26" stroke={equip} strokeWidth="2" strokeLinecap="round" />
            <line x1="14" y1="36" x2="34" y2="36" stroke={equip} strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'biceps-curl':
      case 'incline-curl':
        return (
          <g>
            <circle cx="21" cy="12" r="3" fill={body} />
            <line x1="21" y1="15" x2="21" y2="34" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <path d="M21 18 L24 26 L31 18" stroke={accent} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="32" cy="17" r="2.3" fill={equip} />
          </g>
        );
      case 'squat':
      case 'leg-press':
        return (
          <g>
            <line x1="12" y1="13" x2="34" y2="13" stroke={equip} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="23" cy="12" r="3" fill={body} />
            <path d="M23 15 L19 25 L29 29 L24 38" stroke={accent} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'rdl':
      case 'hip-thrust':
        return (
          <g>
            <circle cx="31" cy="16" r="3" fill={body} />
            <path d="M19 24 L29 19" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <path d="M19 24 L21 38" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="28" y1="20" x2="28" y2="31" stroke={equip} strokeWidth="2" strokeLinecap="round" />
            <line x1="23" y1="31" x2="33" y2="31" stroke={equip} strokeWidth="2.8" strokeLinecap="round" />
          </g>
        );
      case 'leg-extension':
      case 'leg-curl':
      case 'calf-raise':
        return (
          <g>
            <circle cx="17" cy="14" r="3" fill={body} />
            <path d="M17 17 L17 28 L29 28 L36 22" stroke={accent} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="36" cy="22" r="2.2" fill={equip} />
          </g>
        );
      case 'shoulder-press':
        return (
          <g>
            <circle cx="24" cy="19" r="3" fill={body} />
            <line x1="24" y1="22" x2="24" y2="37" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <path d="M15 11 L17 23 L31 23 L33 11" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="12" y1="11" x2="36" y2="11" stroke={equip} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );
      case 'lateral-raise':
      case 'face-pull':
        return (
          <g>
            <circle cx="24" cy="13" r="3" fill={body} />
            <line x1="24" y1="16" x2="24" y2="36" stroke={body} strokeWidth="3" strokeLinecap="round" />
            <line x1="10" y1="19" x2="38" y2="19" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="9" cy="19" r="2.2" fill={equip} />
            <circle cx="39" cy="19" r="2.2" fill={equip} />
          </g>
        );
      case 'knee-raise':
      case 'cable-crunch':
      case 'plank':
      default:
        return (
          <g>
            <circle cx="13" cy="26" r="3" fill={body} />
            <path d="M16 27 L29 27 L39 33" stroke={accent} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="17" y1="27" x2="17" y2="35" stroke={equip} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="10" y1="36" x2="40" y2="36" stroke={equip} strokeWidth="1.5" />
          </g>
        );
    }
  };

  return (
    <div
      className={`relative rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 ${className}`}
      title={`${muscle} movement diagram`}
    >
      <svg viewBox="0 0 48 48" className="w-full h-full p-1" aria-hidden="true">
        {renderGlyph()}
      </svg>
    </div>
  );
}
