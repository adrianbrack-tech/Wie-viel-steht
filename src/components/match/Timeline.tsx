import type { Match, MatchEvent } from '../../../shared/types.ts'
import { cn } from '../../lib/cn.ts'
import { EventIcon } from '../icons.tsx'
import { minuteLabel } from '../../lib/match.ts'

const PERIOD_NAMES: Record<number, string> = {
  1: '1. Halbzeit',
  2: '2. Halbzeit',
  3: 'Verlängerung',
  4: 'Verlängerung (2. Hälfte)',
  5: 'Elfmeterschiessen',
}

const KIND_LABELS: Record<MatchEvent['kind'], string> = {
  goal: 'Tor',
  'penalty-goal': 'Elfmetertor',
  'own-goal': 'Eigentor',
  'penalty-miss': 'Elfmeter verschossen',
  'yellow-card': 'Gelbe Karte',
  'second-yellow': 'Gelb-Rote Karte',
  'red-card': 'Rote Karte',
  substitution: 'Wechsel',
  var: 'VAR-Entscheid',
}

function EventContent({ event }: { event: MatchEvent }) {
  const isGoal = event.kind === 'goal' || event.kind === 'penalty-goal' || event.kind === 'own-goal'
  const home = event.side === 'home'
  const secondary =
    event.kind === 'substitution'
      ? event.secondaryPlayer && `für ${event.secondaryPlayer}`
      : isGoal
        ? [event.kind === 'penalty-goal' && 'Elfmeter', event.kind === 'own-goal' && 'Eigentor', event.secondaryPlayer && `Assist: ${event.secondaryPlayer}`]
            .filter(Boolean)
            .join(' · ')
        : event.note

  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', home ? 'flex-row' : 'flex-row-reverse text-right')}>
      <span className="flex size-6 shrink-0 items-center justify-center" title={KIND_LABELS[event.kind]}>
        <EventIcon kind={event.kind} size={18} />
      </span>
      <div className="min-w-0">
        <p className={cn('truncate text-sm', isGoal ? 'font-bold' : 'font-medium')}>
          <span className="sr-only">{KIND_LABELS[event.kind]}: </span>
          {event.player}
        </p>
        {secondary && <p className="truncate text-xs text-ink-3">{secondary}</p>}
      </div>
      {isGoal && event.score && (
        <span className="shrink-0 rounded-md bg-surface-3 px-1.5 py-0.5 text-xs font-bold tabular">
          {event.score[0]}:{event.score[1]}
        </span>
      )}
    </div>
  )
}

export function Timeline({ match, events }: { match: Match; events: MatchEvent[] }) {
  const periods = [...new Set(events.map((event) => event.period))].sort((a, b) => b - a)

  const periodScore = (period: number) =>
    period === 1 && match.homeScoreHalfTime !== null && (match.state === 'post' || match.phase !== 'first-half')
      ? `HZ ${match.homeScoreHalfTime}:${match.awayScoreHalfTime}`
      : null

  return (
    <div className="divide-y divide-line">
      {match.state === 'post' && (
        <p className="bg-surface-2 px-4 py-2 text-center text-xs font-bold text-ink-2">
          Spielende · {match.homeScore}:{match.awayScore}
        </p>
      )}
      {periods.map((period) => {
        const items = events.filter((event) => event.period === period).toReversed()
        const score = periodScore(period)
        return (
          <section key={period} aria-label={PERIOD_NAMES[period] ?? `Abschnitt ${period}`}>
            <h3 className="flex items-center justify-between bg-surface-2 px-4 py-2 text-xs font-bold text-ink-2">
              {PERIOD_NAMES[period] ?? `Abschnitt ${period}`}
              {score && <span className="tabular">{score}</span>}
            </h3>
            <ol>
              {items.map((event) => (
                <li
                  key={event.id}
                  className="grid grid-cols-[1fr_3.25rem_1fr] items-center gap-1 border-t border-line px-3 py-2.5 first:border-t-0"
                >
                  <div className="min-w-0">{event.side === 'home' && <EventContent event={event} />}</div>
                  <span className="text-center text-xs font-bold text-ink-3 tabular">{minuteLabel(event)}</span>
                  <div className="min-w-0">{event.side === 'away' && <EventContent event={event} />}</div>
                </li>
              ))}
            </ol>
          </section>
        )
      })}
      <p className="bg-surface-2 px-4 py-2 text-center text-xs font-semibold text-ink-3">Anpfiff</p>
    </div>
  )
}
