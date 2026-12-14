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
      <div className="h-10 w-10 rounded-xl overflow-hidden border border-[#384833] shadow-sm shrink-0 bg-[#15221a]">
        <VagabondEmblem className="w-full h-full rounded-none" />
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
