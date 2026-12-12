'use client';

import React from 'react';
import { cn } from '@/components/ui/primitives';

export function VagabondEmblem({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      {/* Broken outer compass arcs */}
      <path
        d="M 122 222 A 144 144 0 0 1 224 126"
        fill="none"
        stroke="currentColor"
        strokeWidth="20"
        strokeLinecap="round"
      />
      <path
        d="M 288 126 A 144 144 0 0 1 390 222"
        fill="none"
        stroke="currentColor"
        strokeWidth="20"
        strokeLinecap="round"
      />
      <path
        d="M 122 292 A 144 144 0 0 0 198 386"
        fill="none"
        stroke="currentColor"
        strokeWidth="16"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M 390 292 A 144 144 0 0 1 314 386"
        fill="none"
        stroke="currentColor"
        strokeWidth="16"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Left & right compass points */}
      <polygon points="62,256 132,240 120,256 132,272" fill="var(--accent-gold)" />
      <polygon points="450,256 380,240 392,256 380,272" fill="var(--accent-gold)" />

      {/* Top north compass spearhead */}
      <polygon points="256,58 286,144 256,124 226,144" fill="currentColor" />

      {/* Bold stylized V monogram */}
      <polygon points="124,186 206,186 256,334 256,420" fill="currentColor" />
      <polygon points="388,186 306,186 256,334 256,420" fill="currentColor" opacity="0.9" />

      {/* Inner central vertical compass blade */}
      <polygon points="256,140 274,234 256,308 238,234" fill="var(--accent-gold)" />
    </svg>
  );
}

export function VagabondWordmark({
  compact = false,
  showTagline = true,
  className,
}: {
  compact?: boolean;
  showTagline?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="h-10 w-10 rounded-xl bg-[#15221a] border border-[#384833] flex items-center justify-center text-[#e5dcc5] shadow-sm shrink-0">
        <VagabondEmblem className="w-7 h-7" />
      </div>
      <div className="min-w-0">
        <div
          className={cn(
            'font-display tracking-[0.14em] leading-none text-[var(--accent)] uppercase',
            compact ? 'text-xl' : 'text-2xl'
          )}
        >
          VAGABOND
        </div>
        {showTagline && (
          <div className="flex items-center gap-1 mt-1">
            <span className="h-px w-2 bg-[var(--accent-gold)]/70 shrink-0" />
            <span className="text-[8.5px] font-medium tracking-[0.13em] text-[var(--accent-gold)] uppercase whitespace-nowrap">
              Become Along The Way
            </span>
            <span className="h-px w-2 bg-[var(--accent-gold)]/70 shrink-0" />
          </div>
        )}
      </div>
    </div>
  );
}
