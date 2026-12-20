import { MapPin, Star } from 'lucide-react'
import { Link } from 'react-router'
import { getLeague } from '../../../shared/leagues.ts'
import type { Match, MatchEvent, Side, Venue } from '../../../shared/types.ts'
import { useNow } from '../../hooks/useNow.ts'
import { cn } from '../../lib/cn.ts'
import { toggleFavorite, useFavoriteIds } from '../../lib/favorites.ts'
import { formatFullDate, formatTime } from '../../lib/date.ts'
import { minuteLabel, statusLabel } from '../../lib/match.ts'
import { BallIcon, CardIcon } from '../icons.tsx'
import { LeagueLogo, TeamLogo } from '../Logo.tsx'

function Countdown({ kickoff }: { kickoff: string }) {
  const now = useNow(30_000)
  const minutes = Math.round((Date.parse(kickoff) - now.getTime()) / 60_000)
  if (minutes <= 0 || minutes > 48 * 60) return null
  const text =
    minutes < 60 ? `in ${minutes} Min.` : `in ${Math.floor(minutes / 60)} Std. ${String(minutes % 60).padStart(2, '0')} Min.`
  return <p className="text-xs font-semibold text-accent">{text}</p>
}

function TeamColumn({ match, side }: { match: Match; side: Side }) {
  const team = match[side]
  const favoriteIds = useFavoriteIds()
  const favorite = favoriteIds.has(team.id)
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
      <div className="relative">
        <TeamLogo team={team} size={64} />
        <button
          type="button"
          onClick={() => toggleFavorite(team, match.leagueId)}
          aria-pressed={favorite}
          aria-label={favorite ? `${team.name} aus Favoriten entfernen` : `${team.name} als Favorit speichern`}
          className="absolute -top-1 -right-3 flex size-7 items-center justify-center rounded-full bg-surface text-ink-3 shadow-card hover:text-ink"
        >
          <Star size={14} className={cn(favorite && 'fill-card-yellow text-card-yellow')} aria-hidden="true" />
        </button>
      </div>
      <h2 className="line-clamp-2 text-sm leading-tight font-bold sm:text-base">{team.name}</h2>
    </div>
  )
}

function Scorers({ events, side }: { events: MatchEvent[]; side: Side }) {
  const relevant = events.filter(
    (event) =>
      event.side === side &&
      ['goal', 'penalty-goal', 'own-goal', 'red-card', 'second-yellow'].includes(event.kind),
  )
  return (
    <ul className={cn('min-w-0 flex-1 space-y-0.5 text-xs text-ink-2', side === 'home' ? 'text-right' : 'text-left')}>
      {relevant.map((event) => (
        <li key={event.id} className={cn('flex items-center gap-1', side === 'home' ? 'justify-end' : 'justify-start')}>
          {side === 'away' &&
            (event.kind === 'red-card' || event.kind === 'second-yellow' ? (
              <CardIcon color="red" className="h-2.5 w-2" />
            ) : (
              <BallIcon size={11} />
            ))}
          <span className="truncate">
            {event.player} {minuteLabel(event)}
            {event.kind === 'penalty-goal' && ' (P)'}
            {event.kind === 'own-goal' && ' (ET)'}
          </span>
          {side === 'home' &&
            (event.kind === 'red-card' || event.kind === 'second-yellow' ? (
              <CardIcon color="red" className="h-2.5 w-2" />
            ) : (
              <BallIcon size={11} />
            ))}
        </li>
      ))}
    </ul>
  )
}

export function MatchHeader({ match, events, venue }: { match: Match; events: MatchEvent[]; venue: Venue | null }) {
  const league = getLeague(match.leagueId)
  const status = statusLabel(match)
  const showScore = match.homeScore !== null && match.awayScore !== null
  const homeColor = match.home.color ? `#${match.home.color}` : 'var(--accent)'
  const awayColor = match.away.color ? `#${match.away.color}` : 'var(--accent)'

  return (
    <section className="relative overflow-hidden rounded-2xl bg-surface shadow-card">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{ background: `linear-gradient(110deg, ${homeColor} 0%, transparent 45%, transparent 55%, ${awayColor} 100%)` }}
      />
      <div className="relative px-4 pt-3 pb-4">
        <Link
          to={`/liga/${league.id}`}
          className="mx-auto flex w-fit items-center gap-2 rounded-full px-2 py-1 text-xs font-semibold text-ink-2 hover:bg-surface-3"
        >
          <LeagueLogo league={league} size={14} />
          {league.name}
          {match.round && <span className="text-ink-3">· Runde {match.round}</span>}
        </Link>

        <div className="mt-3 flex items-start gap-2">
          <TeamColumn match={match} side="home" />
          <div className="flex w-32 shrink-0 flex-col items-center pt-2 sm:w-40">
            {showScore ? (
              <p
                className={cn('text-[2.6rem] leading-none font-extrabold tracking-tight tabular', match.state === 'live' && 'text-live')}
                aria-label={`Spielstand ${match.homeScore} zu ${match.awayScore}`}
              >
                {match.homeScore}
                <span className="mx-1 text-ink-3">:</span>
                {match.awayScore}
              </p>
            ) : (
              <p className="text-3xl leading-none font-extrabold tabular">{formatTime(match.kickoff)}</p>
            )}
            <p
              className={cn(
                'mt-2 flex items-center gap-1.5 text-sm font-bold',
                status.tone === 'live' ? 'text-live' : status.tone === 'warning' ? 'text-loss' : 'text-ink-3',
              )}
            >
              {status.tone === 'live' && <span className="size-1.5 animate-live-pulse rounded-full bg-live" aria-hidden="true" />}
              {match.state === 'pre' ? 'Anpfiff' : status.long}
            </p>
            {match.state === 'pre' && <Countdown kickoff={match.kickoff} />}
            {match.homeScoreHalfTime !== null && match.state !== 'pre' && match.phase !== 'first-half' && (
              <p className="mt-0.5 text-xs text-ink-3 tabular">
                HZ {match.homeScoreHalfTime}:{match.awayScoreHalfTime}
              </p>
            )}
            {match.homePenalties !== null && (
              <p className="mt-0.5 text-xs font-semibold text-ink-2 tabular">
                Elfmeter {match.homePenalties}:{match.awayPenalties}
              </p>
            )}
          </div>
          <TeamColumn match={match} side="away" />
        </div>

        {events.length > 0 && (
          <div className="mt-3 flex gap-6 border-t border-line pt-3">
            <Scorers events={events} side="home" />
            <Scorers events={events} side="away" />
          </div>
        )}

        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink-3">
          <span>
            {formatFullDate(match.kickoff)}, {formatTime(match.kickoff)} Uhr
          </span>
          {venue && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} aria-hidden="true" />
              {venue.name}
              {venue.city && `, ${venue.city}`}
            </span>
          )}
        </p>
      </div>
    </section>
  )
}
