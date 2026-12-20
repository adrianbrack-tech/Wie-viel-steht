import { useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router'
import { getLeague, isLeagueId } from '../../shared/leagues.ts'
import type { Match, StandingsView } from '../../shared/types.ts'
import { LeagueLogo } from '../components/Logo.tsx'
import { MatchRow } from '../components/MatchRow.tsx'
import { StandingsTable } from '../components/StandingsTable.tsx'
import { Card, EmptyState, ErrorState, Skeleton } from '../components/States.tsx'
import { Tabs } from '../components/Tabs.tsx'
import { formatListDate, localDateOf } from '../lib/date.ts'
import { useFavoriteIds } from '../lib/favorites.ts'
import { useLeague } from '../lib/queries.ts'

type LeagueTab = 'tabelle' | 'spiele'
type FixtureView = 'resultate' | 'programm'

const PAGE_SIZE = 30

function groupByDay(matches: Match[]) {
  const groups = new Map<string, Match[]>()
  for (const match of matches) {
    const day = localDateOf(match.kickoff)
    groups.set(day, [...(groups.get(day) ?? []), match])
  }
  return [...groups.entries()]
}

function Fixtures({ matches }: { matches: Match[] }) {
  const favoriteIds = useFavoriteIds()
  const hasUpcoming = matches.some((match) => match.state === 'pre' || match.state === 'live')
  const [view, setView] = useState<FixtureView>(hasUpcoming ? 'programm' : 'resultate')
  const [limit, setLimit] = useState(PAGE_SIZE)

  const selected =
    view === 'programm'
      ? matches.filter((match) => match.state === 'pre' || match.state === 'live' || match.state === 'postponed')
      : matches.filter((match) => match.state !== 'pre' && match.state !== 'live' && match.state !== 'postponed').toReversed()
  const shown = selected.slice(0, limit)

  return (
    <div>
      <div className="p-3">
        <Tabs<FixtureView>
          variant="pill"
          label="Spiele"
          value={view}
          onChange={(next) => {
            setView(next)
            setLimit(PAGE_SIZE)
          }}
          items={[
            { value: 'programm', label: 'Programm' },
            { value: 'resultate', label: 'Resultate' },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState title={view === 'programm' ? 'Keine anstehenden Spiele' : 'Noch keine Resultate'} />
      ) : (
        groupByDay(shown).map(([day, list]) => (
          <section key={day}>
            <h3 className="flex items-center justify-between bg-surface-2 px-4 py-2 text-xs font-bold text-ink-2">
              {formatListDate(list[0]!.kickoff)}
              {list[0]!.round && <span className="font-semibold text-ink-3">Runde {list[0]!.round}</span>}
            </h3>
            <ul>
              {list.map((match) => (
                <MatchRow
                  key={match.id}
                  match={match}
                  favorite={favoriteIds.has(match.home.id) || favoriteIds.has(match.away.id)}
                />
              ))}
            </ul>
          </section>
        ))
      )}
      {selected.length > limit && (
        <div className="border-t border-line p-3 text-center">
          <button
            type="button"
            onClick={() => setLimit((value) => value + PAGE_SIZE)}
            className="rounded-full border border-line px-4 py-1.5 text-sm font-semibold text-ink-2 hover:bg-surface-3"
          >
            Weitere Spiele anzeigen
          </button>
        </div>
      )}
    </div>
  )
}

export function LeaguePage() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<StandingsView>('total')
  const leagueId = isLeagueId(id) ? id : 'premier-league'
  const query = useLeague(leagueId, isLeagueId(id))

  if (!isLeagueId(id)) return <Navigate to="/ligen" replace />

  const league = getLeague(id)
  const tab: LeagueTab = params.get('tab') === 'spiele' ? 'spiele' : 'tabelle'
  const tables = query.data?.standings.filter((table) => table.view === view) ?? []
  const liveCount = query.data?.matches.filter((match) => match.state === 'live').length ?? 0

  return (
    <div className="space-y-3">
      <title>{`${league.name} – Tabelle & Spiele | Wie viel steht?`}</title>
      <header className="flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-card">
        <LeagueLogo league={league} size={48} className="rounded-xl" />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold tracking-tight">{league.name}</h1>
          <p className="text-sm text-ink-3">
            {league.country}
            {query.data?.currentRound && ` · Runde ${query.data.currentRound}`}
          </p>
        </div>
      </header>

      <Card>
        <Tabs<LeagueTab>
          label="Liga"
          value={tab}
          onChange={(next) => setParams(next === 'tabelle' ? {} : { tab: next }, { replace: true })}
          className="px-2"
          items={[
            { value: 'tabelle', label: 'Tabelle' },
            { value: 'spiele', label: 'Spiele', badge: liveCount ? `${liveCount} live` : undefined },
          ]}
        />
        {query.isPending ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 10 }, (_, index) => (
              <Skeleton key={index} className="h-7" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
        ) : tab === 'tabelle' ? (
          <div>
            <div className="p-3">
              <Tabs<StandingsView>
                variant="pill"
                label="Tabellenansicht"
                value={view}
                onChange={setView}
                items={[
                  { value: 'total', label: 'Gesamt' },
                  { value: 'home', label: 'Heim' },
                  { value: 'away', label: 'Auswärts' },
                ]}
              />
            </div>
            {tables.length === 0 ? (
              <EmptyState title="Keine Tabelle verfügbar" />
            ) : (
              tables.map((table) => (
                <div key={`${table.group}-${table.view}`} className="border-t border-line first:border-t-0">
                  {table.group && <h2 className="px-4 pt-3 pb-1 text-sm font-bold">{table.group}</h2>}
                  <StandingsTable
                    league={league}
                    rows={table.rows}
                    showZones={view === 'total' && !table.group}
                    favoritable
                  />
                </div>
              ))
            )}
          </div>
        ) : (
          <Fixtures matches={query.data.matches} />
        )}
      </Card>
    </div>
  )
}

export default LeaguePage
