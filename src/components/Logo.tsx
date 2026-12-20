import { useState } from 'react'
import type { Team } from '../../shared/types.ts'
import type { LeagueConfig } from '../../shared/leagues.ts'
import { cn } from '../lib/cn.ts'

function initials(name: string): string {
  const words = name.replace(/^(FC|AC|AS|SC|SV|VfB|VfL|TSG|RB|BSC|FK)\s+/i, '').split(/\s+/)
  return (words.length > 1 ? words[0]![0]! + words[1]![0]! : name.slice(0, 2)).toUpperCase()
}

export function TeamLogo({ team, size = 20, className }: { team: Pick<Team, 'name' | 'logo' | 'color'>; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!team.logo || failed) {
    return (
      <span
        aria-hidden="true"
        className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white', className)}
        style={{
          width: size,
          height: size,
          fontSize: Math.max(8, size * 0.38),
          backgroundColor: team.color ? `#${team.color}` : 'var(--ink-3)',
        }}
      >
        {initials(team.name)}
      </span>
    )
  }
  return (
    <img
      src={team.logo}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('shrink-0 object-contain', className)}
      style={{ width: size, height: size }}
    />
  )
}

export function LeagueLogo({ league, size = 20, className }: { league: LeagueConfig; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-md bg-white', className)}
      style={{ width: size + 6, height: size + 6 }}
      aria-hidden="true"
    >
      {failed ? (
        <span className="text-[9px] font-bold" style={{ color: `#${league.color}` }}>
          {league.shortName.slice(0, 2).toUpperCase()}
        </span>
      ) : (
        <img
          src={league.logo}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="object-contain"
          style={{ width: size, height: size }}
        />
      )}
    </span>
  )
}
