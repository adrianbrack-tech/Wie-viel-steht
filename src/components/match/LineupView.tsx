import type { CSSProperties } from 'react'
import type { LineupPlayer, Match, Side, TeamLineup } from '../../../shared/types.ts'
import { cn } from '../../lib/cn.ts'
import { BallIcon, CardIcon } from '../icons.tsx'
import { TeamLogo } from '../Logo.tsx'

function ratingColor(rating: number): string {
  if (rating >= 8) return '#1d4ed8'
  if (rating >= 7) return '#16a34a'
  if (rating >= 6.5) return '#65a30d'
  if (rating >= 6) return '#d97706'
  return '#dc2626'
}

function Rating({ value, className }: { value: number | null; className?: string }) {
  if (value === null) return null
  return (
    <span
      className={cn('rounded px-1 text-[10px] leading-4 font-bold text-white tabular', className)}
      style={{ backgroundColor: ratingColor(value) }}
      title="Bewertung"
    >
      {value.toFixed(1)}
    </span>
  )
}

/** Picks black or white text for a given background colour. */
function contrastText(hex: string): string {
  const value = Number.parseInt(hex, 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#0f1626' : '#ffffff'
}

function PitchPlayer({ player, color, style }: { player: LineupPlayer; color: string; style: CSSProperties }) {
  return (
    <div className="absolute flex w-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={style}>
      <div className="relative">
        <span
          className="flex size-8 items-center justify-center rounded-full border-2 border-white/80 text-xs font-bold shadow-md tabular sm:size-9"
          style={{ backgroundColor: `#${color}`, color: contrastText(color) }}
        >
          {player.number ?? ''}
        </span>
        <Rating value={player.rating} className="absolute -top-1.5 -right-5" />
        {(player.goals > 0 || player.ownGoals > 0) && (
          <span className="absolute -top-1.5 -left-2.5 flex items-center rounded-full bg-white px-0.5 text-[#0f1626]">
            <BallIcon size={12} />
            {player.goals > 1 && <span className="text-[9px] font-bold">{player.goals}</span>}
          </span>
        )}
        {(player.redCard || player.yellowCards > 0) && (
          <CardIcon
            color={player.redCard ? 'red' : 'yellow'}
            className="absolute -bottom-0.5 -left-1.5 h-3 w-2 ring-1 ring-white/70"
          />
        )}
        {player.subbedOut !== null && (
          <span className="absolute -right-4 -bottom-1 rounded bg-black/60 px-0.5 text-[9px] font-bold text-white tabular">
            ↓{player.subbedOut}'
          </span>
        )}
      </div>
      <span className="mt-1 max-w-full truncate text-[10px] leading-tight font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.7)] sm:text-[11px]">
        {player.shortName}
      </span>
    </div>
  )
}

function positions(lineup: TeamLineup, side: Side) {
  const rows = Math.max(1, ...lineup.starters.map((player) => player.grid?.row ?? 1))
  const perRow = new Map<number, number>()
  for (const player of lineup.starters) {
    const row = player.grid?.row ?? 1
    perRow.set(row, Math.max(perRow.get(row) ?? 0, player.grid?.col ?? 1))
  }
  return lineup.starters.map((player) => {
    const row = player.grid?.row ?? 1
    const col = player.grid?.col ?? 1
    const count = perRow.get(row) ?? 1
    // Keep a margin to the goal line (formation badge) and to the halfway line.
    const depth = 6 + ((row - 1) / Math.max(1, rows - 1)) * 38
    const across = (col / (count + 1)) * 100
    return {
      player,
      style: {
        top: `${side === 'home' ? depth : 100 - depth}%`,
        left: `${side === 'home' ? across : 100 - across}%`,
      },
    }
  })
}

function Pitch({ match, home, away }: { match: Match; home: TeamLineup; away: TeamLineup }) {
  const homeColor = match.home.color ?? '2F6BFF'
  const awayColor = match.away.color && match.away.color !== match.home.color ? match.away.color : 'F5F5F5'
  return (
    <div className="relative mx-auto aspect-[68/128] w-full max-w-md overflow-hidden rounded-xl bg-pitch sm:aspect-[68/112]">
      {/* Markings */}
      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_9%,rgb(0_0_0/0.06)_9%,rgb(0_0_0/0.06)_18%)]" />
        <div className="absolute inset-2 rounded-sm border-2 border-pitch-line" />
        <div className="absolute inset-x-2 top-1/2 h-0 border-t-2 border-pitch-line" />
        <div className="absolute top-1/2 left-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pitch-line" />
        <div className="absolute top-2 left-1/2 h-[14%] w-[44%] -translate-x-1/2 border-2 border-t-0 border-pitch-line" />
        <div className="absolute bottom-2 left-1/2 h-[14%] w-[44%] -translate-x-1/2 border-2 border-b-0 border-pitch-line" />
        <div className="absolute top-2 left-1/2 h-[5%] w-[20%] -translate-x-1/2 border-2 border-t-0 border-pitch-line" />
        <div className="absolute bottom-2 left-1/2 h-[5%] w-[20%] -translate-x-1/2 border-2 border-b-0 border-pitch-line" />
      </div>
      <p className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-bold text-white">
        <TeamLogo team={match.home} size={14} /> {home.formation}
      </p>
      <p className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-bold text-white">
        <TeamLogo team={match.away} size={14} /> {away.formation}
      </p>
      {positions(home, 'home').map(({ player, style }) => (
        <PitchPlayer key={player.id} player={player} color={homeColor} style={style} />
      ))}
      {positions(away, 'away').map(({ player, style }) => (
        <PitchPlayer key={player.id} player={player} color={awayColor} style={style} />
      ))}
    </div>
  )
}

function Bench({ title, team, players }: { title: string; team: Match['home']; players: LineupPlayer[] }) {
  return (
    <div className="min-w-0">
      <h4 className="mb-1 flex items-center gap-2 px-1 text-xs font-bold text-ink-2">
        <TeamLogo team={team} size={16} /> {title}
      </h4>
      <ul className="divide-y divide-line">
        {players.map((player) => (
          <li key={player.id} className="flex items-center gap-2 px-1 py-1.5 text-sm">
            <span className="w-5 shrink-0 text-right text-xs text-ink-3 tabular">{player.number}</span>
            <span className={cn('min-w-0 flex-1 truncate', player.subbedIn === null && 'text-ink-2')}>{player.name}</span>
            {player.goals > 0 && <BallIcon size={12} />}
            {player.yellowCards > 0 && !player.redCard && <CardIcon color="yellow" className="h-3 w-2" />}
            {player.redCard && <CardIcon color="red" className="h-3 w-2" />}
            {player.subbedIn !== null && <span className="text-xs font-semibold text-win tabular">↑{player.subbedIn}'</span>}
            <Rating value={player.rating} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function LineupView({ match, lineups }: { match: Match; lineups: { home: TeamLineup; away: TeamLineup } }) {
  const missing = [
    ...lineups.home.missing.map((player) => ({ ...player, team: match.home })),
    ...lineups.away.missing.map((player) => ({ ...player, team: match.away })),
  ]
  return (
    <div className="space-y-5 p-3 sm:p-4">
      <Pitch match={match} home={lineups.home} away={lineups.away} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Bench title={`Ersatzbank ${match.home.shortName}`} team={match.home} players={lineups.home.substitutes} />
        <Bench title={`Ersatzbank ${match.away.shortName}`} team={match.away} players={lineups.away.substitutes} />
      </div>
      {missing.length > 0 && (
        <div>
          <h4 className="mb-1 px-1 text-xs font-bold text-ink-2">Es fehlen</h4>
          <ul className="divide-y divide-line">
            {missing.map((player) => (
              <li key={`${player.team.id}-${player.id}`} className="flex items-center gap-2 px-1 py-1.5 text-sm">
                <TeamLogo team={player.team} size={16} />
                <span className="min-w-0 flex-1 truncate">{player.name}</span>
                {player.reason && <span className="truncate text-xs text-ink-3">{translateReason(player.reason)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** The feed's German is machine translated in places – fix the usual suspects. */
const REASONS: [RegExp, string][] = [
  [/klopfen|knock/i, 'Angeschlagen'],
  [/suspen|sperre|gesperrt/i, 'Gesperrt'],
  [/hamstring/i, 'Oberschenkelverletzung'],
  [/knee/i, 'Knieverletzung'],
  [/ankle/i, 'Knöchelverletzung'],
  [/groin/i, 'Leistenverletzung'],
  [/calf/i, 'Wadenverletzung'],
  [/muscle/i, 'Muskelverletzung'],
  [/\billness\b/i, 'Krank'],
  [/\binjur/i, 'Verletzt'],
]

function translateReason(reason: string): string {
  const translated = REASONS.find(([pattern]) => pattern.test(reason))?.[1] ?? reason
  // Swiss spelling.
  return translated.replaceAll('ß', 'ss')
}
