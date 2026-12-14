'use client';

import React from 'react';
import { cn } from '@/components/ui/primitives';

export function VagabondEmblem({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/icons/icon-192.png"
      alt="Vagabond emblem"
      className={cn('rounded-xl object-cover shrink-0', className)}
    />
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
      <div className="h-9 w-9 rounded-xl overflow-hidden border border-[var(--border-strong)] shadow-sm shrink-0 bg-[#121714]">
        <VagabondEmblem className="w-full h-full rounded-none" />
      </div>
      <div className="min-w-0">
        <div
          className={cn(
            'font-display font-bold tracking-[0.02em] leading-none text-[var(--text-primary)] uppercase',
            compact ? 'text-lg' : 'text-[18px]'
          )}
        >
          VAGABOND
        </div>
        {showTagline && (
          <div className="text-[8.5px] font-semibold tracking-[0.18em] text-[var(--text-muted)] uppercase whitespace-nowrap mt-1">
            Become Along The Way
          </div>
        )}
      </div>
    </div>
  );
}
