import { X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { getLeague } from '../../shared/leagues.ts'
import { cn } from '../lib/cn.ts'
import { dismissToast, useToasts } from '../lib/toasts.ts'
import { BallIcon } from './icons.tsx'
import { TeamLogo } from './Logo.tsx'

export function Toasts() {
  const toasts = useToasts()
  const navigate = useNavigate()

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
    >
      {toasts.map((toast) => {
        const { match, scorer } = toast
        const team = match[scorer]
        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-center gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-xl backdrop-blur"
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
              onClick={() => {
                dismissToast(toast.id)
                void navigate(`/spiel/${match.id}`)
              }}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-live-soft text-live">
                <BallIcon size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-live uppercase">
                  Tor! {match.minute && <span className="text-ink-3">{match.minute}</span>}
                  <span className="truncate font-medium text-ink-3 normal-case">· {getLeague(match.leagueId).shortName}</span>
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 text-sm">
                  <TeamLogo team={match.home} size={16} />
                  <span className={cn('truncate', scorer === 'home' && 'font-bold')}>{match.home.shortName}</span>
                  <span className="font-bold tabular">
                    <span className={cn(scorer === 'home' && 'text-live')}>{match.homeScore}</span>:
                    <span className={cn(scorer === 'away' && 'text-live')}>{match.awayScore}</span>
                  </span>
                  <span className={cn('truncate', scorer === 'away' && 'font-bold')}>{match.away.shortName}</span>
                  <TeamLogo team={match.away} size={16} />
                </span>
                <span className="sr-only">Tor für {team.name}</span>
              </span>
            </button>
            <button
              type="button"
              aria-label="Meldung schliessen"
              onClick={() => dismissToast(toast.id)}
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-surface-3"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
