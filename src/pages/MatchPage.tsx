import { ChevronLeft, Shirt } from 'lucide-react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { getLeague } from '../../shared/leagues.ts'
import type { MatchResponse } from '../../shared/types.ts'
import { LineupView } from '../components/match/LineupView.tsx'
import { MatchHeader } from '../components/match/MatchHeader.tsx'
import { StatsView } from '../components/match/StatsView.tsx'
import { Timeline } from '../components/match/Timeline.tsx'
import { StandingsTable } from '../components/StandingsTable.tsx'
import { Card, EmptyState, ErrorState, Skeleton } from '../components/States.tsx'
import { Tabs } from '../components/Tabs.tsx'
import { BallIcon } from '../components/icons.tsx'
import { formatTime } from '../lib/date.ts'
import { useLeague, useMatch } from '../lib/queries.ts'

type MatchTab = 'verlauf' | 'statistik' | 'aufstellung' | 'tabelle'

const TABS: MatchTab[] = ['verlauf', 'statistik', 'aufstellung', 'tabelle']

function BackButton() {
  const navigate = useNavigate()
  const location = useLocation()
  return (
    <button
      type="button"
      onClick={() => void (location.key !== 'default' ? navigate(-1) : navigate('/'))}
      className="-ml-1 inline-flex items-center gap-1 rounded-full py-1 pr-3 pl-1 text-sm font-semibold text-ink-2 hover:bg-surface-3"
    >
      <ChevronLeft size={18} aria-hidden="true" /> Zurück
    </button>
  )
}

function MatchStandings({ data }: { data: MatchResponse }) {
  const league = getLeague(data.match.leagueId)
  const query = useLeague(league.id)
  if (query.isPending) return <div className="space-y-2 p-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-6" />)}</div>
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
  const ids = [data.match.home.id, data.match.away.id]
  const table =
    query.data.standings.find((entry) => entry.view === 'total' && entry.rows.some((row) => ids.includes(row.team.id))) ??
    query.data.standings.find((entry) => entry.view === 'total')
  if (!table) return <EmptyState title="Keine Tabelle verfügbar" />
  return (
    <>
      {table.group && <p className="px-4 pt-3 text-xs font-bold text-ink-2">{table.group}</p>}
      <StandingsTable league={league} rows={table.rows} highlight={ids} compact showZones={!table.group} />
    </>
  )
}

export function MatchPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const query = useMatch(id)
  const requested = params.get('tab') as MatchTab | null
  const data = query.data

  if (query.isPending) {
    return (
      <div className="space-y-3">
        <BackButton />
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    )
  }

  if (query.isError || !data) {
    return (
      <div className="space-y-3">
        <BackButton />
        <Card>
          <ErrorState message={query.error?.message ?? 'Spiel nicht gefunden.'} onRetry={() => void query.refetch()} />
        </Card>
      </div>
    )
  }

  const { match, events, stats, lineups, venue } = data
  const defaultTab: MatchTab =
    match.state === 'pre' ? (lineups ? 'aufstellung' : 'tabelle') : 'verlauf'
  const tab = requested && TABS.includes(requested) ? requested : defaultTab

  return (
    <div className="space-y-3">
      <title>{`${match.home.name} – ${match.away.name} | Wie viel steht?`}</title>
      <BackButton />
      <MatchHeader match={match} events={events} venue={venue} />

      <Card>
        <Tabs<MatchTab>
          label="Spielinformationen"
          value={tab}
          onChange={(next) => setParams(next === defaultTab ? {} : { tab: next }, { replace: true })}
          className="px-2"
          items={[
            { value: 'verlauf', label: 'Verlauf' },
            { value: 'statistik', label: 'Statistik' },
            { value: 'aufstellung', label: 'Aufstellung' },
            { value: 'tabelle', label: 'Tabelle' },
          ]}
        />
        <div role="tabpanel" aria-label={tab}>
          {tab === 'verlauf' &&
            (events.length ? (
              <Timeline match={match} events={events} />
            ) : (
              <EmptyState icon={<BallIcon size={36} />} title={match.state === 'pre' ? 'Noch nicht angepfiffen' : 'Noch keine Ereignisse'}>
                {match.state === 'pre'
                  ? `Anpfiff um ${formatTime(match.kickoff)} Uhr. Tore, Karten und Wechsel erscheinen hier live.`
                  : 'Tore, Karten und Wechsel erscheinen hier, sobald sie passieren.'}
              </EmptyState>
            ))}
          {tab === 'statistik' &&
            (stats.length ? (
              <StatsView match={match} stats={stats} />
            ) : (
              <EmptyState title="Noch keine Statistiken">Statistiken sind ab dem Anpfiff verfügbar.</EmptyState>
            ))}
          {tab === 'aufstellung' &&
            (lineups ? (
              <LineupView match={match} lineups={lineups} />
            ) : (
              <EmptyState icon={<Shirt size={36} />} title="Aufstellungen folgen">
                Die Aufstellungen werden in der Regel rund eine Stunde vor Anpfiff veröffentlicht.
              </EmptyState>
            ))}
          {tab === 'tabelle' && <MatchStandings data={data} />}
        </div>
      </Card>
    </div>
  )
}

export default MatchPage
