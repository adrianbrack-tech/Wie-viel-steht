import type { SVGProps } from 'react'
import type { MatchEventKind } from '../../shared/types.ts'
import { cn } from '../lib/cn.ts'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

export function BallIcon({ size = 16, className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className} {...props}>
      <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.12" />
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 7.2l4.1 3-1.6 4.8H9.5L7.9 10.2zM12 2.2v5M16.1 10.2l4.6-1.6M14.5 15l2.9 4.1M9.5 15l-2.9 4.1M7.9 10.2L3.3 8.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M12 7.2l4.1 3-1.6 4.8H9.5L7.9 10.2z" fill="currentColor" />
    </svg>
  )
}

export function CardIcon({ color, className }: { color: 'yellow' | 'red' | 'second-yellow'; className?: string }) {
  if (color === 'second-yellow') {
    return (
      <span className={cn('relative inline-block h-3.5 w-3', className)} aria-hidden="true">
        <span className="absolute top-0 left-0 h-3 w-2.5 rounded-[2px] bg-card-yellow" />
        <span className="absolute right-0 bottom-0 h-3 w-2.5 rounded-[2px] bg-live ring-1 ring-surface" />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block h-3.5 w-2.5 rounded-[2px]',
        color === 'yellow' ? 'bg-card-yellow' : 'bg-live',
        className,
      )}
    />
  )
}

export function SubstitutionIcon({ size = 16, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className}>
      <path d="M7 4v13M3.5 13.5L7 17l3.5-3.5" fill="none" stroke="var(--win)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 20V7M13.5 10.5L17 7l3.5 3.5" fill="none" stroke="var(--loss)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function VarIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-4 items-center rounded-[4px] border border-current px-1 text-[9px] leading-none font-bold tracking-wide',
        className,
      )}
    >
      VAR
    </span>
  )
}

export function MissedPenaltyIcon({ size = 16, className }: IconProps) {
  return (
    <span className={cn('relative inline-flex', className)} aria-hidden="true">
      <BallIcon size={size} className="text-ink-3" />
      <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0 text-loss">
        <path d="M5 5l14 14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </span>
  )
}

export function EventIcon({ kind, size = 16 }: { kind: MatchEventKind; size?: number }) {
  switch (kind) {
    case 'goal':
    case 'penalty-goal':
      return <BallIcon size={size} className="text-ink" />
    case 'own-goal':
      return <BallIcon size={size} className="text-loss" />
    case 'penalty-miss':
      return <MissedPenaltyIcon size={size} />
    case 'yellow-card':
      return <CardIcon color="yellow" />
    case 'second-yellow':
      return <CardIcon color="second-yellow" />
    case 'red-card':
      return <CardIcon color="red" />
    case 'substitution':
      return <SubstitutionIcon size={size} />
    case 'var':
      return <VarIcon className="text-ink-2" />
  }
}

export function AppMark({ size = 28, className }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="wvs-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f7cff" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#wvs-mark)" />
      <text
        x="32"
        y="42"
        textAnchor="middle"
        fontFamily="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
        fontSize="27"
        fontWeight="800"
        fill="#fff"
        letterSpacing="-1"
      >
        2:1
      </text>
      <circle cx="51" cy="13" r="5" fill="#ff4d6d" stroke="#fff" strokeWidth="2" />
    </svg>
  )
}
