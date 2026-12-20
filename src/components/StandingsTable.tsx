import { Star } from 'lucide-react'
import type { LeagueConfig, ZoneTone } from '../../shared/leagues.ts'
import { zoneForRank } from '../../shared/leagues.ts'
import type { FormResult, StandingRow } from '../../shared/types.ts'
import { toggleFavorite, useFavoriteIds } from '../lib/favorites.ts'
import { cn } from '../lib/cn.ts'
import { TeamLogo } from './Logo.tsx'

const ZONE_COLORS: Record<ZoneTone, string> = {
  'champions-league': '#2f6bff',
  'europa-league': '#f97316',
  'conference-league': '#14b8a6',
  championship: '#2f6bff',
  playoff: '#eab308',
  relegation: '#ef4444',
}

const FORM_STYLES: Record<FormResult, { label: string; className: string; title: string }> = {
  W: { label: 'S', className: 'bg-win', title: 'Sieg' },
  D: { label: 'U', className: 'bg-draw', title: 'Unentschieden' },
  L: { label: 'N', className: 'bg-loss', title: 'Niederlage' },
}

export function FormBadge({ result }: { result: FormResult }) {
  const style = FORM_STYLES[result]
  return (
    <span
      title={style.title}
      className={cn('inline-flex size-[18px] items-center justify-center rounded-[5px] text-[10px] font-bold text-white', style.className)}
    >
      {style.label}
    </span>
  )
}

export function StandingsTable({
  league,
  rows,
  highlight = [],
  compact = false,
  showZones = true,
  favoritable = false,
}: {
  league: LeagueConfig
  rows: StandingRow[]
  highlight?: string[]
  compact?: boolean
  showZones?: boolean
  favoritable?: boolean
}) {
  const favoriteIds = useFavoriteIds()
  const zones = showZones ? league.zones.filter((zone) => rows.some((row) => row.rank >= zone.from && row.rank <= zone.to)) : []
  const hasForm = !compact && rows.some((row) => row.form.length > 0)
  const th = 'w-9 px-1 py-2 text-center text-[11px] font-semibold text-ink-3'

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-collapse text-sm tabular">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className={cn(th, 'w-9 pl-3')}>
                #
              </th>
              <th scope="col" className="px-1 py-2 text-left text-[11px] font-semibold text-ink-3">
                Team
              </th>
              <th scope="col" className={th} title="Spiele">
                Sp
              </th>
              {!compact && (
                <>
                  <th scope="col" className={cn(th, 'hidden sm:table-cell')} title="Siege">
                    S
                  </th>
                  <th scope="col" className={cn(th, 'hidden sm:table-cell')} title="Unentschieden">
                    U
                  </th>
                  <th scope="col" className={cn(th, 'hidden sm:table-cell')} title="Niederlagen">
                    N
                  </th>
                  <th scope="col" className={cn(th, 'hidden w-14 md:table-cell')} title="Tore">
                    Tore
                  </th>
                </>
              )}
              <th scope="col" className={th} title="Tordifferenz">
                TD
              </th>
              <th scope="col" className={cn(th, 'pr-3')} title="Punkte">
                Pkt
              </th>
              {hasForm && (
                <th scope="col" className={cn(th, 'hidden w-28 pr-3 lg:table-cell')}>
                  Form
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const zone = showZones ? zoneForRank(league, row.rank) : null
              const highlighted = highlight.includes(row.team.id)
              const favorite = favoriteIds.has(row.team.id)
              return (
                <tr
                  key={row.team.id}
                  className={cn('border-b border-line last:border-b-0', highlighted && 'bg-accent-soft')}
                >
                  <td className="relative py-2 pl-3 text-center">
                    {zone && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r"
                        style={{ backgroundColor: ZONE_COLORS[zone.tone] }}
                      />
                    )}
                    <span className="text-[13px] font-semibold">{row.rank}</span>
                  </td>
                  <td className="py-2 pr-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <TeamLogo team={row.team} size={18} />
                      <span className={cn('truncate', highlighted && 'font-bold')}>{row.team.name}</span>
                      {row.live && (
                        <span className="size-1.5 shrink-0 animate-live-pulse rounded-full bg-live" title="Spielt gerade" />
                      )}
                      {favoritable && (
                        <button
                          type="button"
                          onClick={() => toggleFavorite(row.team, league.id)}
                          aria-label={favorite ? `${row.team.name} aus Favoriten entfernen` : `${row.team.name} als Favorit speichern`}
                          aria-pressed={favorite}
                          className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-surface-3"
                        >
                          <Star size={14} className={cn(favorite && 'fill-card-yellow text-card-yellow')} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-1 py-2 text-center text-ink-2">{row.played}</td>
                  {!compact && (
                    <>
                      <td className="hidden px-1 py-2 text-center text-ink-2 sm:table-cell">{row.won}</td>
                      <td className="hidden px-1 py-2 text-center text-ink-2 sm:table-cell">{row.drawn}</td>
                      <td className="hidden px-1 py-2 text-center text-ink-2 sm:table-cell">{row.lost}</td>
                      <td className="hidden px-1 py-2 text-center text-ink-2 md:table-cell">
                        {row.goalsFor}:{row.goalsAgainst}
                      </td>
                    </>
                  )}
                  <td className="px-1 py-2 text-center text-ink-2">
                    {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                  </td>
                  <td className="py-2 pr-3 pl-1 text-center font-bold">{row.points}</td>
                  {hasForm && (
                    <td className="hidden py-2 pr-3 lg:table-cell">
                      <div className="flex justify-end gap-0.5">
                        {row.form.slice(-5).map((result, index) => (
                          <FormBadge key={index} result={result} />
                        ))}
                      </div>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {zones.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line px-3 py-3 text-xs text-ink-3">
          {zones.map((zone) => (
            <li key={`${zone.from}-${zone.label}`} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: ZONE_COLORS[zone.tone] }} aria-hidden="true" />
              {zone.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
