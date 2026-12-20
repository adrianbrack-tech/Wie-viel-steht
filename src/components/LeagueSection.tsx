import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { LeagueConfig } from '../../shared/leagues.ts'
import type { Match } from '../../shared/types.ts'
import { Card } from './States.tsx'
import { LeagueLogo } from './Logo.tsx'
import { MatchRow } from './MatchRow.tsx'

export function SectionHeader({ league, title, subtitle, action }: { league?: LeagueConfig; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 bg-surface-2 px-3 py-2.5 sm:px-4">
      {league && <LeagueLogo league={league} size={18} />}
      <div className="min-w-0 flex-1 leading-tight">
        <h2 className="truncate text-sm font-bold">{title}</h2>
        {subtitle && <p className="truncate text-xs text-ink-3">{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}

export function LeagueSection({
  league,
  matches,
  favoriteIds,
}: {
  league: LeagueConfig
  matches: Match[]
  favoriteIds: Set<string>
}) {
  const live = matches.filter((match) => match.state === 'live').length
  return (
    <Card>
      <SectionHeader
        league={league}
        title={league.name}
        subtitle={league.country}
        action={
          <div className="flex items-center gap-2">
            {live > 0 && (
              <span className="rounded-full bg-live-soft px-2 py-0.5 text-[11px] font-bold text-live">{live} live</span>
            )}
            <Link
              to={`/liga/${league.id}`}
              className="-mr-1 inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-xs font-semibold text-accent hover:bg-accent-soft"
            >
              Tabelle <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
        }
      />
      <ul>
        {matches.map((match) => (
          <MatchRow
            key={match.id}
            match={match}
            favorite={favoriteIds.has(match.home.id) || favoriteIds.has(match.away.id)}
          />
        ))}
      </ul>
    </Card>
  )
}
