import type { Match, MatchEvent, MatchState } from '../../shared/types.ts'
import { formatTime } from './date.ts'

export type StatusTone = 'live' | 'muted' | 'ink' | 'warning'

export interface StatusLabel {
  text: string
  /** Accessible, spelled-out version. */
  long: string
  tone: StatusTone
}

const STATE_LABELS: Partial<Record<MatchState, StatusLabel>> = {
  postponed: { text: 'Versch.', long: 'Verschoben', tone: 'warning' },
  cancelled: { text: 'Abges.', long: 'Abgesagt', tone: 'warning' },
  interrupted: { text: 'Unterbr.', long: 'Unterbrochen', tone: 'warning' },
  abandoned: { text: 'Abgebr.', long: 'Abgebrochen', tone: 'warning' },
}

export function statusLabel(match: Match): StatusLabel {
  const special = STATE_LABELS[match.state]
  if (special) return special

  if (match.state === 'pre') {
    const time = formatTime(match.kickoff)
    return { text: time, long: `Anpfiff ${time} Uhr`, tone: 'ink' }
  }

  if (match.state === 'post') {
    if (match.decidedBy === 'penalties') return { text: 'n.E.', long: 'Beendet nach Elfmeterschiessen', tone: 'muted' }
    if (match.decidedBy === 'extra-time') return { text: 'n.V.', long: 'Beendet nach Verlängerung', tone: 'muted' }
    return { text: 'Ende', long: 'Spiel beendet', tone: 'muted' }
  }

  switch (match.phase) {
    case 'half-time':
      return { text: 'HZ', long: 'Halbzeit', tone: 'live' }
    case 'penalties':
      return { text: 'Elfm.', long: 'Elfmeterschiessen', tone: 'live' }
    case 'break':
      return { text: 'Pause', long: 'Pause', tone: 'live' }
    default:
      return {
        text: match.minute ?? 'Live',
        long: match.minute ? `Live, ${match.minute.replace("'", '')}. Minute` : 'Live',
        tone: 'live',
      }
  }
}

export const isLive = (match: Pick<Match, 'state'>) => match.state === 'live'

export const hasScore = (match: Match) => match.homeScore !== null && match.awayScore !== null

/** Result from the perspective of one team: W/D/L or null if not finished. */
export function resultFor(match: Match, teamId: string): 'W' | 'D' | 'L' | null {
  if (match.state !== 'post' || !match.winner) return null
  if (match.winner === 'draw') return 'D'
  const side = match.home.id === teamId ? 'home' : 'away'
  return match.winner === side ? 'W' : 'L'
}

export function scoreLine(match: Match): string {
  if (!hasScore(match)) return '–'
  return `${match.homeScore}:${match.awayScore}`
}

/** "45+2'" style minute of an event. */
export function minuteLabel(event: Pick<MatchEvent, 'minute' | 'addedTime'>): string {
  return event.addedTime ? `${event.minute}+${event.addedTime}'` : `${event.minute}'`
}
