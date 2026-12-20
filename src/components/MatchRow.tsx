import { Star } from 'lucide-react'
import { Link } from 'react-router'
import type { Match, Side } from '../../shared/types.ts'
import { cn } from '../lib/cn.ts'
import { formatListDate } from '../lib/date.ts'
import { useFlashing } from '../lib/flash.ts'
import { statusLabel } from '../lib/match.ts'
import { TeamLogo } from './Logo.tsx'

function RedCards({ count }: { count: number }) {
  if (!count) return null
  return (
    <span className="ml-1.5 inline-flex shrink-0 items-center gap-0.5" aria-label={`${count} Rote Karte${count > 1 ? 'n' : ''}`}>
      {Array.from({ length: Math.min(count, 3) }, (_, index) => (
        <span key={index} className="h-3 w-2 rounded-[2px] bg-live" />
      ))}
    </span>
  )
}

function TeamLine({ match, side }: { match: Match; side: Side }) {
  const team = match[side]
  const score = side === 'home' ? match.homeScore : match.awayScore
  const penalties = side === 'home' ? match.homePenalties : match.awayPenalties
  const reds = side === 'home' ? match.homeRedCards : match.awayRedCards
  const lost = match.state === 'post' && match.winner !== null && match.winner !== 'draw' && match.winner !== side
  const live = match.state === 'live'

  return (
    <div className="flex items-center gap-2.5">
      <TeamLogo team={team} size={20} />
      <span className={cn('flex min-w-0 flex-1 items-center text-[15px]', lost ? 'text-ink-3' : 'text-ink')}>
        <span className={cn('truncate', !lost && match.state === 'post' && 'font-semibold')}>{team.name}</span>
        <RedCards count={reds} />
      </span>
      <span className="flex items-baseline gap-1 tabular">
        {penalties !== null && <span className="text-xs text-ink-3">({penalties})</span>}
        <span
          className={cn(
            'w-5 text-right text-[15px] font-bold',
            live ? 'text-live' : lost ? 'text-ink-3' : 'text-ink',
          )}
        >
          {score ?? ''}
        </span>
      </span>
    </div>
  )
}

export function MatchRow({
  match,
  favorite = false,
  showDate = false,
}: {
  match: Match
  favorite?: boolean
  showDate?: boolean
}) {
  const flash = useFlashing().has(match.id)
  const status = statusLabel(match)
  const label = `${match.home.name} gegen ${match.away.name}, ${
    match.homeScore !== null ? `${match.homeScore} zu ${match.awayScore}, ` : ''
  }${status.long}`

  return (
    <li className="border-t border-line first:border-t-0">
      <Link
        to={`/spiel/${match.id}`}
        aria-label={label}
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2 active:bg-surface-3 sm:px-4',
          flash && 'animate-goal-flash',
        )}
      >
        <div className="flex w-12 shrink-0 flex-col items-center justify-center text-center leading-tight">
          {showDate && <span className="mb-0.5 text-[11px] text-ink-3">{formatListDate(match.kickoff)}</span>}
          <span
            className={cn(
              'flex items-center gap-1 text-[13px] font-semibold tabular',
              status.tone === 'live' && 'text-live',
              status.tone === 'muted' && 'text-ink-3',
              status.tone === 'warning' && 'text-[11px] text-loss',
              status.tone === 'ink' && 'text-ink-2',
            )}
          >
            {status.text}
          </span>
          {status.tone === 'live' && (
            <span className="mt-1 h-1 w-1 animate-live-pulse rounded-full bg-live" aria-hidden="true" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 border-l border-line pl-3">
          <TeamLine match={match} side="home" />
          <TeamLine match={match} side="away" />
        </div>
        <span className="w-4 shrink-0" aria-hidden={!favorite}>
          {favorite && <Star size={14} className="fill-card-yellow text-card-yellow" aria-label="Favorit" />}
        </span>
      </Link>
    </li>
  )
}
