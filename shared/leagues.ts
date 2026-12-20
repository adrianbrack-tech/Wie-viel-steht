import type { LeagueId } from './types.js'

export type ZoneTone =
  | 'champions-league'
  | 'europa-league'
  | 'conference-league'
  | 'championship'
  | 'playoff'
  | 'relegation'

export interface TableZone {
  /** Inclusive rank range. */
  from: number
  to: number
  label: string
  tone: ZoneTone
}

export interface LeagueConfig {
  id: LeagueId
  name: string
  shortName: string
  country: string
  /** Brand colour of the competition (hex without '#'). */
  color: string
  logo: string
  /** Shown by default – the user can toggle leagues in the settings. */
  enabledByDefault: boolean
  provider: {
    /** LiveScore country slug ("Ccd"). */
    country: string
    /**
     * LiveScore stage slugs ("Scd") that belong to the league. The first one is
     * the regular season. Additional stages (e.g. the Swiss championship and
     * relegation groups after the split) are picked up automatically once they
     * exist.
     */
    stages: string[]
  }
  zones: TableZone[]
}

/** Official competition logos (ESPN CDN, resized on the fly). */
const competitionLogo = (espnId: number) =>
  `https://a.espncdn.com/combiner/i?img=/i/leaguelogos/soccer/500/${espnId}.png&w=96&h=96`

export const LEAGUES: readonly LeagueConfig[] = [
  {
    id: 'premier-league',
    name: 'Premier League',
    shortName: 'Premier League',
    country: 'England',
    color: '3F1152',
    logo: competitionLogo(23),
    enabledByDefault: true,
    provider: { country: 'england', stages: ['premier-league'] },
    zones: [
      { from: 1, to: 4, label: 'Champions League', tone: 'champions-league' },
      { from: 5, to: 5, label: 'Europa League', tone: 'europa-league' },
      { from: 6, to: 6, label: 'Conference League (Quali.)', tone: 'conference-league' },
      { from: 18, to: 20, label: 'Abstieg', tone: 'relegation' },
    ],
  },
  {
    id: 'laliga',
    name: 'LaLiga',
    shortName: 'LaLiga',
    country: 'Spanien',
    color: 'FF4B44',
    logo: competitionLogo(15),
    enabledByDefault: true,
    provider: { country: 'spain', stages: ['laliga'] },
    zones: [
      { from: 1, to: 4, label: 'Champions League', tone: 'champions-league' },
      { from: 5, to: 5, label: 'Europa League', tone: 'europa-league' },
      { from: 6, to: 6, label: 'Conference League (Quali.)', tone: 'conference-league' },
      { from: 18, to: 20, label: 'Abstieg', tone: 'relegation' },
    ],
  },
  {
    id: 'bundesliga',
    name: 'Bundesliga',
    shortName: 'Bundesliga',
    country: 'Deutschland',
    color: 'D20515',
    logo: competitionLogo(10),
    enabledByDefault: true,
    provider: { country: 'germany', stages: ['bundesliga'] },
    zones: [
      { from: 1, to: 4, label: 'Champions League', tone: 'champions-league' },
      { from: 5, to: 5, label: 'Europa League', tone: 'europa-league' },
      { from: 6, to: 6, label: 'Conference League (Quali.)', tone: 'conference-league' },
      { from: 16, to: 16, label: 'Relegation', tone: 'playoff' },
      { from: 17, to: 18, label: 'Abstieg', tone: 'relegation' },
    ],
  },
  {
    id: 'super-league',
    name: 'Super League',
    shortName: 'Super League',
    country: 'Schweiz',
    color: '005BBB',
    logo: competitionLogo(17),
    enabledByDefault: true,
    provider: {
      country: 'switzerland',
      stages: [
        'super-league',
        'super-league-championship-group',
        'super-league-relegation-group',
      ],
    },
    zones: [
      { from: 1, to: 6, label: 'Meisterrunde', tone: 'championship' },
      { from: 11, to: 11, label: 'Barrage', tone: 'playoff' },
      { from: 12, to: 12, label: 'Abstieg', tone: 'relegation' },
    ],
  },
  {
    id: 'liga-portugal',
    name: 'Liga Portugal',
    shortName: 'Liga Portugal',
    country: 'Portugal',
    color: '00843D',
    logo: competitionLogo(14),
    enabledByDefault: true,
    provider: { country: 'portugal', stages: ['primeira-liga'] },
    zones: [
      { from: 1, to: 2, label: 'Champions League', tone: 'champions-league' },
      { from: 3, to: 3, label: 'Champions League (Quali.)', tone: 'champions-league' },
      { from: 4, to: 4, label: 'Europa League (Quali.)', tone: 'europa-league' },
      { from: 5, to: 5, label: 'Conference League (Quali.)', tone: 'conference-league' },
      { from: 16, to: 16, label: 'Barrage', tone: 'playoff' },
      { from: 17, to: 18, label: 'Abstieg', tone: 'relegation' },
    ],
  },
  {
    id: 'serie-a',
    name: 'Serie A',
    shortName: 'Serie A',
    country: 'Italien',
    color: '1F3860',
    logo: competitionLogo(12),
    enabledByDefault: false,
    provider: { country: 'italy', stages: ['serie-a'] },
    zones: [
      { from: 1, to: 4, label: 'Champions League', tone: 'champions-league' },
      { from: 5, to: 5, label: 'Europa League', tone: 'europa-league' },
      { from: 6, to: 6, label: 'Conference League (Quali.)', tone: 'conference-league' },
      { from: 18, to: 20, label: 'Abstieg', tone: 'relegation' },
    ],
  },
  {
    id: 'ligue-1',
    name: 'Ligue 1',
    shortName: 'Ligue 1',
    country: 'Frankreich',
    color: '445B65',
    logo: competitionLogo(9),
    enabledByDefault: false,
    provider: { country: 'france', stages: ['ligue-1'] },
    zones: [
      { from: 1, to: 3, label: 'Champions League', tone: 'champions-league' },
      { from: 4, to: 4, label: 'Champions League (Quali.)', tone: 'champions-league' },
      { from: 5, to: 5, label: 'Europa League', tone: 'europa-league' },
      { from: 6, to: 6, label: 'Conference League (Quali.)', tone: 'conference-league' },
      { from: 16, to: 16, label: 'Barrage', tone: 'playoff' },
      { from: 17, to: 18, label: 'Abstieg', tone: 'relegation' },
    ],
  },
]

export const LEAGUE_IDS = LEAGUES.map((league) => league.id)

const byId = new Map(LEAGUES.map((league) => [league.id, league]))

export function getLeague(id: LeagueId): LeagueConfig {
  const league = byId.get(id)
  if (!league) throw new Error(`Unknown league: ${id}`)
  return league
}

export function isLeagueId(value: unknown): value is LeagueId {
  return typeof value === 'string' && byId.has(value as LeagueId)
}

export function zoneForRank(league: LeagueConfig, rank: number): TableZone | null {
  return league.zones.find((zone) => rank >= zone.from && rank <= zone.to) ?? null
}
