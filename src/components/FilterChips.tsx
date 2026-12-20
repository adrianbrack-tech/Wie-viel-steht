import type { LeagueConfig } from '../../shared/leagues.ts'
import type { LeagueId } from '../../shared/types.ts'
import { cn } from '../lib/cn.ts'
import { LeagueLogo } from './Logo.tsx'

export type MatchFilter = 'all' | 'live' | LeagueId

export function FilterChips({
  value,
  onChange,
  leagues,
  counts,
  liveCount,
}: {
  value: MatchFilter
  onChange: (value: MatchFilter) => void
  leagues: LeagueConfig[]
  counts: Map<LeagueId, number>
  liveCount: number
}) {
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0)
  const chip = (selected: boolean) =>
    cn(
      'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors',
      selected ? 'border-transparent bg-ink text-bg' : 'border-line bg-surface text-ink-2 hover:border-ink-3',
    )

  return (
    <div role="toolbar" aria-label="Spiele filtern" className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 py-1 sm:mx-0 sm:px-0">
      <button type="button" aria-pressed={value === 'all'} onClick={() => onChange('all')} className={chip(value === 'all')}>
        Alle <span className="opacity-60 tabular">{total}</span>
      </button>
      <button type="button" aria-pressed={value === 'live'} onClick={() => onChange('live')} className={chip(value === 'live')}>
        <span className={cn('size-2 rounded-full bg-live', liveCount > 0 && 'animate-live-pulse')} aria-hidden="true" />
        Live <span className="opacity-60 tabular">{liveCount}</span>
      </button>
      {leagues.map((league) => {
        const count = counts.get(league.id) ?? 0
        return (
          <button
            key={league.id}
            type="button"
            aria-pressed={value === league.id}
            onClick={() => onChange(league.id)}
            disabled={count === 0}
            className={cn(chip(value === league.id), 'disabled:opacity-40')}
          >
            <LeagueLogo league={league} size={14} className="-ml-1" />
            {league.shortName}
            <span className="opacity-60 tabular">{count}</span>
          </button>
        )
      })}
    </div>
  )
}
