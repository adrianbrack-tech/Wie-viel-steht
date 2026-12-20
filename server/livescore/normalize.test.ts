import { describe, expect, it } from 'vitest'
import day from '../../tests/fixtures/day-20261219.json' with { type: 'json' }
import extraTime from '../../tests/fixtures/events-extra-time.json' with { type: 'json' }
import incidents from '../../tests/fixtures/match-1793725-incidents.json' with { type: 'json' }
import lineups from '../../tests/fixtures/match-1793725-lineups.json' with { type: 'json' }
import scoreboard from '../../tests/fixtures/match-1793725-scoreboard.json' with { type: 'json' }
import statistics from '../../tests/fixtures/match-1793725-statistics.json' with { type: 'json' }
import stage from '../../tests/fixtures/stage-super-league.json' with { type: 'json' }
import {
  groupName,
  parseKickoff,
  toMatch,
  toMatchDetail,
  toPhase,
  toStandings,
  toState,
} from './normalize.js'
import type {
  LsEvent,
  LsIncidentsResponse,
  LsLineupsResponse,
  LsScoreboardResponse,
  LsStage,
  LsStatisticsResponse,
} from './types.js'

const detail = () =>
  toMatchDetail(
    'premier-league',
    scoreboard as unknown as LsScoreboardResponse,
    incidents as unknown as LsIncidentsResponse,
    statistics as unknown as LsStatisticsResponse,
    lineups as unknown as LsLineupsResponse,
  )

describe('parseKickoff', () => {
  it('converts the compact provider format to UTC', () => {
    expect(parseKickoff(20261219123000)).toBe('2026-12-19T12:30:00.000Z')
  })

  it('removes the requested time zone offset', () => {
    expect(parseKickoff(20261220140000, 60)).toBe('2026-12-20T13:00:00.000Z')
    expect(parseKickoff(20261220003500, 330)).toBe('2026-12-19T19:05:00.000Z')
  })
})

describe('match state', () => {
  it.each([
    [0, 'NS', 'pre'],
    [1, "67'", 'live'],
    [2, 'FT', 'post'],
    [3, 'Canc.', 'cancelled'],
    [4, 'Postp.', 'postponed'],
    [6, 'Int.', 'interrupted'],
    [8, 'Aband.', 'abandoned'],
  ] as const)('maps progress %i to %s', (Epr, Eps, expected) => {
    expect(toState({ Epr, Eps })).toBe(expected)
  })

  it.each([
    [2, "12'", 'first-half'],
    [10, 'HT', 'half-time'],
    [3, "90+4'", 'second-half'],
    [99, "105'", 'extra-time'],
    [99, 'Pen.', 'penalties'],
    [99, 'Break', 'break'],
  ] as const)('derives the live phase from %i / %s', (Esid, Eps, expected) => {
    expect(toPhase({ Esid, Eps })).toBe(expected)
  })
})

describe('toMatch', () => {
  const stages = day.Stages as unknown as LsStage[]
  const premierLeague = stages.find((entry) => entry.Scd === 'premier-league')!

  it('normalises a finished match including red cards', () => {
    const event = premierLeague.Events!.find((entry) => entry.Eid === '1793725')!
    const match = toMatch(event, 'premier-league')
    expect(match).toMatchObject({
      id: '1793725',
      kickoff: '2026-12-19T12:30:00.000Z',
      state: 'post',
      phase: null,
      minute: null,
      round: '16',
      homeScore: 1,
      awayScore: 4,
      homeScoreHalfTime: 1,
      awayScoreHalfTime: 1,
      homeRedCards: 1,
      awayRedCards: 0,
      decidedBy: 'regular',
      winner: 'away',
    })
    expect(match.home).toMatchObject({ name: 'Brentford', shortName: 'BRE', color: 'E30613' })
    expect(match.home.logo).toBe('https://storage.livescore.com/images/team/medium/enet/9937.png')
  })

  it('keeps scores empty before kick-off', () => {
    const event: LsEvent = {
      Eid: '1',
      T1: [{ ID: 'a', Nm: 'Home' }],
      T2: [{ ID: 'b', Nm: 'Away' }],
      Eps: 'NS',
      Esid: 1,
      Epr: 0,
      Esd: 20261220153000,
      ErnInf: 'Regular Season',
    }
    const match = toMatch(event, 'super-league')
    expect(match.homeScore).toBeNull()
    expect(match.awayScore).toBeNull()
    expect(match.round).toBeNull()
    expect(match.home.shortName).toBe('HOM')
  })

  it('handles extra time and penalty shoot-outs', () => {
    const [afterExtraTime, afterPenalties] = (extraTime as unknown as LsEvent[]).map((event) =>
      toMatch(event, 'laliga'),
    )
    expect(afterExtraTime).toMatchObject({ decidedBy: 'extra-time', homeScore: 4, awayScore: 2, winner: 'home' })
    expect(afterPenalties).toMatchObject({
      decidedBy: 'penalties',
      homeScore: 1,
      awayScore: 1,
      homePenalties: 2,
      awayPenalties: 3,
      winner: 'away',
    })
  })
})

describe('toMatchDetail', () => {
  it('builds a chronological timeline with goals, cards, VAR and substitutions', () => {
    const { events, match, venue } = detail()
    expect(match.homeRedCards).toBe(1)
    expect(venue).toEqual({ name: 'Gtech Community Stadium', city: 'Brentford, Middlesex', capacity: 17187 })

    const goals = events.filter((event) => event.kind === 'goal')
    expect(goals.map((goal) => goal.score)).toEqual([
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
    ])
    expect(goals[0]).toMatchObject({ player: 'D. Ouattara', secondaryPlayer: 'Igor Thiago', side: 'home', minute: 4 })

    const minutes = events.map((event) => event.period * 1000 + event.minute)
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b))

    expect(events.find((event) => event.kind === 'red-card')).toMatchObject({ player: 'C. Kelleher', minute: 31 })
    expect(events.find((event) => event.kind === 'var')).toMatchObject({ note: 'Tor aberkannt' })
  })

  it('reads substitutions in the right direction', () => {
    const substitution = detail().events.find((event) => event.kind === 'substitution')
    expect(substitution).toMatchObject({
      minute: 33,
      side: 'home',
      player: 'H. Valdimarsson',
      secondaryPlayer: 'M. Damsgaard',
    })
  })

  it('maps statistics with German labels', () => {
    const stats = Object.fromEntries(detail().stats.map((stat) => [stat.key, stat]))
    expect(stats.possession).toMatchObject({ label: 'Ballbesitz', home: 43, away: 57, format: 'percent' })
    expect(stats.xg).toMatchObject({ home: 1.51, away: 1.34, format: 'decimal' })
    expect(stats.shots).toMatchObject({ home: 16, away: 19 })
    expect(stats.woodwork).toBeUndefined()
  })

  it('builds line-ups with formation, grid and per-player events', () => {
    const lineup = detail().lineups!
    expect(lineup.home.formation).toBe('4-2-3-1')
    expect(lineup.home.starters).toHaveLength(11)
    expect(lineup.home.substitutes).toHaveLength(10)
    expect(lineup.home.missing.length).toBeGreaterThan(0)

    const keeper = lineup.home.starters.find((player) => player.position === 'G')!
    expect(keeper).toMatchObject({ grid: { row: 1, col: 1 }, redCard: true })

    const scorer = lineup.home.starters.find((player) => player.shortName === 'Ouattara')!
    expect(scorer).toMatchObject({ goals: 1, subbedOut: 63 })

    const replacement = lineup.home.substitutes.find((player) => player.shortName === 'Valdimarsson')!
    expect(replacement.subbedIn).toBe(33)
  })
})

describe('standings', () => {
  const swiss = (stage as unknown as { Stages: LsStage[] }).Stages[0]!

  it('returns total, home and away tables with form', () => {
    const tables = toStandings(swiss, null)
    expect(tables.map((table) => table.view)).toEqual(['total', 'home', 'away'])
    const total = tables[0]!
    expect(total.rows).toHaveLength(12)
    expect(total.rows.map((row) => row.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(total.rows[0]!.form.length).toBeGreaterThan(0)
    expect(total.rows[0]!.form.every((result) => ['W', 'D', 'L'].includes(result))).toBe(true)
    expect(tables[1]!.rows[0]!.form).toEqual([])
  })

  it('names split groups in German', () => {
    expect(groupName({ Snm: 'Super League: Championship Group 25/26' }, false)).toBe('Meisterrunde')
    expect(groupName({ Snm: 'Super League: Relegation Group 25/26' }, false)).toBe('Abstiegsrunde')
    expect(groupName({ Snm: 'Super League' }, false)).toBe('Qualifikationsrunde')
    expect(groupName({ Snm: 'Super League' }, true)).toBeNull()
  })
})
