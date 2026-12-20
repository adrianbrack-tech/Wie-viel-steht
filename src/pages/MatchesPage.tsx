import { ChevronLeft, ChevronRight, Radio, Star } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { LEAGUES } from '../../shared/leagues.ts'
import type { LeagueId, Match } from '../../shared/types.ts'
import { DateStrip } from '../components/DateStrip.tsx'
import { FilterChips, type MatchFilter } from '../components/FilterChips.tsx'
import { LeagueSection, SectionHeader } from '../components/LeagueSection.tsx'
import { MatchRow } from '../components/MatchRow.tsx'
import { Card, EmptyState, ErrorState, MatchListSkeleton } from '../components/States.tsx'
import { useFavoriteIds } from '../lib/favorites.ts'
import { useLive } from '../lib/live.ts'
import { addDays, formatLongDate, formatTime, isISODate } from '../lib/date.ts'
import { useMatches } from '../lib/queries.ts'
import { useSettings } from '../lib/settings.ts'

function UpdatedAt({ updatedAt, fetching }: { updatedAt?: string; fetching: boolean }) {
  if (!updatedAt) return null
  return (
    <p className="flex items-center gap-1.5 text-xs text-ink-3" aria-live="off">
      <span className={fetching ? 'size-1.5 animate-live-pulse rounded-full bg-accent' : 'size-1.5 rounded-full bg-win'} />
      Stand {formatTime(updatedAt)} Uhr
    </p>
  )
}

export function MatchesPage({ liveOnly = false }: { liveOnly?: boolean }) {
  const { today } = useLive()
  const [params, setParams] = useSearchParams()
  const requested = params.get('datum')
  const date = liveOnly ? today : isISODate(requested) ? requested : today
  const [filter, setFilter] = useState<MatchFilter>('all')
  const { leagues } = useSettings()
  const favoriteIds = useFavoriteIds()
  const query = useMatches(date)

  const setDate = (next: string) => {
    setFilter('all')
    setParams(next === today ? {} : { datum: next }, { replace: true })
  }

  const enabledLeagues = LEAGUES.filter((league) => leagues.includes(league.id))
  const all = query.data?.date === date ? query.data.matches.filter((match) => leagues.includes(match.leagueId)) : []
  const counts = new Map<LeagueId, number>(
    enabledLeagues.map((league) => [league.id, all.filter((match) => match.leagueId === league.id).length]),
  )
  const liveMatches = all.filter((match) => match.state === 'live')
  const effectiveFilter: MatchFilter = liveOnly ? 'live' : filter
  const visible = all.filter((match) =>
    effectiveFilter === 'all' ? true : effectiveFilter === 'live' ? match.state === 'live' : match.leagueId === effectiveFilter,
  )
  const favorites = visible.filter((match) => favoriteIds.has(match.home.id) || favoriteIds.has(match.away.id))
  const byLeague = enabledLeagues
    .map((league) => ({ league, matches: visible.filter((match) => match.leagueId === league.id) }))
    .filter((group) => group.matches.length > 0)

  const loading = query.isPending || (query.isPlaceholderData && query.data?.date !== date)

  return (
    <div className="space-y-3">
      {liveOnly ? (
        <div className="flex items-end justify-between gap-3 px-1 pt-1">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
              <span className="size-2.5 animate-live-pulse rounded-full bg-live" aria-hidden="true" /> Live
            </h1>
            <p className="text-sm text-ink-3">{formatLongDate(today)}</p>
          </div>
          <UpdatedAt updatedAt={query.data?.updatedAt} fetching={query.isFetching} />
        </div>
      ) : (
        <>
          <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-3 border-b border-line bg-bg/90 px-3 pb-2 backdrop-blur-xl sm:mx-0 sm:rounded-b-2xl sm:px-2 lg:top-[3.55rem]">
            <DateStrip value={date} today={today} onChange={setDate} />
            <FilterChips
              value={filter}
              onChange={setFilter}
              leagues={enabledLeagues}
              counts={counts}
              liveCount={liveMatches.length}
            />
          </div>
          <div className="flex items-center justify-between px-1">
            <h1 className="text-sm font-bold text-ink-2">{formatLongDate(date)}</h1>
            <UpdatedAt updatedAt={query.data?.updatedAt} fetching={query.isFetching} />
          </div>
        </>
      )}

      {loading ? (
        <MatchListSkeleton />
      ) : query.isError && !all.length ? (
        <Card>
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          {liveOnly ? (
            <EmptyState icon={<Radio size={36} />} title="Gerade läuft kein Spiel">
              {(() => {
                const next = all.find((match) => match.state === 'pre')
                return next
                  ? `Nächster Anpfiff heute um ${formatTime(next.kickoff)} Uhr: ${next.home.name} – ${next.away.name}.`
                  : 'Sobald ein Spiel angepfiffen wird, erscheint es hier automatisch.'
              })()}
            </EmptyState>
          ) : (
            <EmptyState title={filter === 'live' ? 'Keine Live-Spiele' : 'Keine Spiele an diesem Tag'}>
              <p>Probiere einen anderen Tag – die Ligen spielen meist am Wochenende.</p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setDate(addDays(date, -1))}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-ink-2 hover:bg-surface-3"
                >
                  <ChevronLeft size={16} aria-hidden="true" /> Vortag
                </button>
                <button
                  type="button"
                  onClick={() => setDate(addDays(date, 1))}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-ink-2 hover:bg-surface-3"
                >
                  Folgetag <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </EmptyState>
          )}
        </Card>
      ) : (
        <>
          {favorites.length > 0 && effectiveFilter === 'all' && (
            <FavoritesSection matches={favorites} />
          )}
          {byLeague.map(({ league, matches }) => (
            <LeagueSection
              key={league.id}
              league={league}
              matches={matches}
              favoriteIds={favoriteIds}
            />
          ))}
        </>
      )}
    </div>
  )
}

function FavoritesSection({ matches }: { matches: Match[] }) {
  return (
    <Card>
      <SectionHeader
        title="Meine Teams"
        action={<Star size={16} className="fill-card-yellow text-card-yellow" aria-hidden="true" />}
      />
      <ul>
        {matches.map((match) => (
          <MatchRow key={match.id} match={match} favorite />
        ))}
      </ul>
    </Card>
  )
}
