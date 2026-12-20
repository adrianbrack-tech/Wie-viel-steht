import { Star } from 'lucide-react'
import { useState } from 'react'
import { LEAGUES, getLeague } from '../../shared/leagues.ts'
import type { LeagueId } from '../../shared/types.ts'
import { LeagueLogo, TeamLogo } from '../components/Logo.tsx'
import { MatchRow } from '../components/MatchRow.tsx'
import { FormBadge } from '../components/StandingsTable.tsx'
import { Card, EmptyState, ErrorState, Skeleton } from '../components/States.tsx'
import { cn } from '../lib/cn.ts'
import { toggleFavorite, useFavoriteIds, useFavorites, type FavoriteTeam } from '../lib/favorites.ts'
import { useLeague } from '../lib/queries.ts'

function TeamCard({ team }: { team: FavoriteTeam }) {
  const league = getLeague(team.leagueId)
  const query = useLeague(team.leagueId)

  const matches = query.data?.matches.filter((match) => match.home.id === team.id || match.away.id === team.id) ?? []
  const live = matches.filter((match) => match.state === 'live')
  const upcoming = matches.filter((match) => match.state === 'pre').slice(0, 2)
  const recent = matches.filter((match) => match.state === 'post').slice(-3).toReversed()
  const row = query.data?.standings
    .filter((table) => table.view === 'total')
    .flatMap((table) => table.rows)
    .find((entry) => entry.team.id === team.id)

  return (
    <Card>
      <header className="flex items-center gap-3 px-4 py-3">
        <TeamLogo team={{ name: team.name, logo: team.logo, color: null }} size={36} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-bold">{team.name}</h2>
          <p className="flex items-center gap-1.5 text-xs text-ink-3">
            <LeagueLogo league={league} size={12} />
            {league.name}
            {row && ` · Platz ${row.rank} · ${row.points} Pkt.`}
          </p>
        </div>
        {row && row.form.length > 0 && (
          <div className="hidden gap-0.5 sm:flex" aria-label="Form der letzten Spiele">
            {row.form.slice(-5).map((result, index) => (
              <FormBadge key={index} result={result} />
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => toggleFavorite({ id: team.id, name: team.name, shortName: team.name, logo: team.logo, color: null }, team.leagueId)}
          aria-label={`${team.name} aus Favoriten entfernen`}
          className="flex size-9 items-center justify-center rounded-full hover:bg-surface-3"
        >
          <Star size={18} className="fill-card-yellow text-card-yellow" aria-hidden="true" />
        </button>
      </header>
      {query.isPending ? (
        <div className="space-y-2 px-4 pb-4">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {[...live, ...upcoming].length > 0 && (
            <>
              <h3 className="bg-surface-2 px-4 py-1.5 text-xs font-bold text-ink-2">{live.length ? 'Live & nächste Spiele' : 'Nächste Spiele'}</h3>
              <ul>
                {[...live, ...upcoming].map((match) => (
                  <MatchRow key={match.id} match={match} showDate={match.state === 'pre'} />
                ))}
              </ul>
            </>
          )}
          {matches.length === 0 && (
            <p className="px-4 pb-4 text-sm text-ink-3">Für dieses Team wurden in der aktuellen Saison keine Spiele gefunden.</p>
          )}
          {recent.length > 0 && (
            <>
              <h3 className="bg-surface-2 px-4 py-1.5 text-xs font-bold text-ink-2">Letzte Resultate</h3>
              <ul>
                {recent.map((match) => (
                  <MatchRow key={match.id} match={match} showDate />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Card>
  )
}

function TeamPicker() {
  const [leagueId, setLeagueId] = useState<LeagueId>('super-league')
  const league = getLeague(leagueId)
  const query = useLeague(leagueId)
  const favoriteIds = useFavoriteIds()
  const teams =
    query.data?.standings
      .filter((table) => table.view === 'total')
      .flatMap((table) => table.rows.map((row) => row.team))
      .filter((team, index, all) => all.findIndex((other) => other.id === team.id) === index)
      .sort((a, b) => a.name.localeCompare(b.name, 'de')) ?? []

  return (
    <Card>
      <h2 className="px-4 pt-4 text-base font-bold">Teams auswählen</h2>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
        {LEAGUES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={entry.id === leagueId}
            onClick={() => setLeagueId(entry.id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold',
              entry.id === leagueId ? 'border-transparent bg-ink text-bg' : 'border-line text-ink-2 hover:border-ink-3',
            )}
          >
            <LeagueLogo league={entry} size={14} className="-ml-1" />
            {entry.shortName}
          </button>
        ))}
      </div>
      {query.isPending ? (
        <div className="grid grid-cols-2 gap-2 px-4 pb-4 sm:grid-cols-3">
          {Array.from({ length: 9 }, (_, index) => (
            <Skeleton key={index} className="h-11" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : (
        <ul className="grid grid-cols-2 gap-2 px-4 pb-4 sm:grid-cols-3" aria-label={`Teams der ${league.name}`}>
          {teams.map((team) => {
            const active = favoriteIds.has(team.id)
            return (
              <li key={team.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleFavorite(team, leagueId)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm font-semibold transition-colors',
                    active ? 'border-card-yellow bg-card-yellow/10' : 'border-line hover:bg-surface-2',
                  )}
                >
                  <TeamLogo team={team} size={22} />
                  <span className="min-w-0 flex-1 truncate">{team.name}</span>
                  <Star size={14} className={cn('shrink-0', active ? 'fill-card-yellow text-card-yellow' : 'text-ink-3')} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export function FavoritesPage() {
  const favorites = useFavorites()
  return (
    <div className="space-y-3">
      <title>Favoriten | Wie viel steht?</title>
      <h1 className="px-1 pt-1 text-2xl font-extrabold tracking-tight">Favoriten</h1>
      {favorites.length === 0 ? (
        <Card>
          <EmptyState icon={<Star size={36} />} title="Noch keine Lieblingsteams">
            Wähle unten deine Teams aus. Ihre Spiele erscheinen dann zuoberst in der Übersicht und du kannst den Tor-Alarm
            auf deine Favoriten beschränken.
          </EmptyState>
        </Card>
      ) : (
        favorites.map((team) => <TeamCard key={team.id} team={team} />)
      )}
      <TeamPicker />
    </div>
  )
}

export default FavoritesPage
