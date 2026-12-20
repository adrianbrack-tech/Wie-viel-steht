import type { Match, MatchStat } from '../../../shared/types.ts'
import { cn } from '../../lib/cn.ts'
import { TeamLogo } from '../Logo.tsx'

const format = (stat: MatchStat, value: number) =>
  stat.format === 'percent'
    ? `${Math.round(value)}%`
    : stat.format === 'decimal'
      ? value.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : String(value)

function PossessionBar({ stat, homeColor, awayColor }: { stat: MatchStat; homeColor: string; awayColor: string }) {
  const total = stat.home + stat.away || 1
  const home = (stat.home / total) * 100
  return (
    <div className="px-4 py-3">
      <div className="mb-2 flex items-center justify-between text-sm font-bold tabular">
        <span>{format(stat, stat.home)}</span>
        <span className="text-xs font-semibold text-ink-2">{stat.label}</span>
        <span>{format(stat, stat.away)}</span>
      </div>
      <div className="flex h-7 overflow-hidden rounded-full text-[11px] font-bold text-white" aria-hidden="true">
        <div className="flex items-center pl-3 transition-[width] duration-700" style={{ width: `${home}%`, backgroundColor: homeColor }} />
        <div className="flex-1" style={{ backgroundColor: awayColor }} />
      </div>
    </div>
  )
}

function StatRow({ stat }: { stat: MatchStat }) {
  const max = Math.max(stat.home, stat.away)
  const homeLeads = stat.home > stat.away
  const awayLeads = stat.away > stat.home
  const width = (value: number) => (max > 0 ? `${(value / max) * 100}%` : '0%')
  return (
    <div className="px-4 py-2.5">
      <div className="mb-1.5 flex items-center justify-between text-sm tabular">
        <span className={cn('min-w-10 font-bold', homeLeads ? 'text-ink' : 'text-ink-2')}>{format(stat, stat.home)}</span>
        <span className="text-center text-xs font-semibold text-ink-2">{stat.label}</span>
        <span className={cn('min-w-10 text-right font-bold', awayLeads ? 'text-ink' : 'text-ink-2')}>{format(stat, stat.away)}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
        <div className="flex h-1.5 justify-end overflow-hidden rounded-full bg-surface-3">
          <div
            className={cn('rounded-full transition-[width] duration-700', homeLeads ? 'bg-accent' : 'bg-ink-3')}
            style={{ width: width(stat.home) }}
          />
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div
            className={cn('rounded-full transition-[width] duration-700', awayLeads ? 'bg-accent' : 'bg-ink-3')}
            style={{ width: width(stat.away) }}
          />
        </div>
      </div>
    </div>
  )
}

export function StatsView({ match, stats }: { match: Match; stats: MatchStat[] }) {
  const possession = stats.find((stat) => stat.key === 'possession')
  const rest = stats.filter((stat) => stat.key !== 'possession')
  // Club colours are often white or black – neutral theme colours stay legible.
  const homeColor = 'var(--accent)'
  const awayColor = 'var(--ink-3)'

  return (
    <div className="pb-2">
      <div className="flex items-center justify-between px-4 pt-3 text-xs font-bold text-ink-2">
        <span className="flex items-center gap-2">
          <TeamLogo team={match.home} size={18} /> {match.home.shortName}
        </span>
        <span className="flex items-center gap-2">
          {match.away.shortName} <TeamLogo team={match.away} size={18} />
        </span>
      </div>
      {possession && <PossessionBar stat={possession} homeColor={homeColor} awayColor={awayColor} />}
      <div className="divide-y divide-line">
        {rest.map((stat) => (
          <StatRow key={stat.key} stat={stat} />
        ))}
      </div>
    </div>
  )
}
