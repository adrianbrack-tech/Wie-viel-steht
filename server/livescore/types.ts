/**
 * Partial typings of the public LiveScore app API
 * (prod-cdn-public-api.livescore.com). Only fields we read are declared and
 * everything is optional-friendly because the feed is undocumented.
 */

export interface LsTeam {
  ID: string
  Nm: string
  Abr?: string
  Img?: string
  Fc?: string
  firstColor?: string
}

export interface LsIncidentSummary {
  IT?: number
  Nm?: number
}

export interface LsEvent {
  Eid: string
  T1: LsTeam[]
  T2: LsTeam[]
  Tr1?: string
  Tr2?: string
  Trh1?: string
  Trh2?: string
  /** Score after 90 minutes (OR = "ordinary"?) – present for extra-time games. */
  Tr1OR?: string
  Tr2OR?: string
  /** Penalty shoot-out score. */
  Trp1?: string
  Trp2?: string
  /** Status text, e.g. "NS", "67'", "HT", "FT", "AET", "AP", "Postp." */
  Eps: string
  /** Status id. */
  Esid: number
  /** Progress: 0 pre, 1 live, 2 finished, 3 cancelled, 4 postponed, 6 interrupted, 8 abandoned. */
  Epr: number
  /** Kick-off as yyyymmddhhmmss in the time zone of the request. */
  Esd: number
  ErnInf?: string
  /** Winner: 1 home, 2 away (absent for draws). */
  Ewt?: number
  'Inc-f'?: Record<string, LsIncidentSummary[]>
}

export interface LsTableTeam {
  rnk: number
  Tid: string
  Tnm: string
  Img?: string
  pld: number
  win: number
  drw: number
  lst: number
  gf: number
  ga: number
  gd: number
  pts: number
  /** 1 while the team is playing (live table). */
  Ipr?: number
}

export interface LsFormTeam {
  Tid: string
  Form?: { r: number; Eid: string }[]
}

export interface LsLeagueTable {
  L?: {
    Tables?: { LTT: number; team?: LsTableTeam[] }[]
    'Tables-f'?: { LTT: number; team?: LsFormTeam[] }[]
  }[]
}

export interface LsStage {
  Sid: string
  Snm: string
  Scd: string
  Ccd: string
  CompId?: string
  badgeUrl?: string
  Events?: LsEvent[]
  LeagueTable?: LsLeagueTable
}

export interface LsStagesResponse {
  Stages?: LsStage[]
}

export interface LsIncident {
  Min?: number
  MinEx?: number
  /** Team: 1 home, 2 away. */
  Nm?: number
  IT?: number
  /** Incident remark, e.g. "VAR", "no_goal". */
  IR?: string
  ID?: string
  Pn?: string
  Fn?: string
  Ln?: string
  Snm?: string
  Sc?: [number, number]
  Sor?: number
  /** Grouped incidents (goal + assist). */
  Incs?: LsIncident[]
  /** Substitutions: id of the other player. */
  IDo?: string
}

export interface LsIncidentsResponse {
  Eid: string
  Incs?: Record<string, LsIncident[]>
}

export interface LsTeamStats {
  Tnb: number
  [key: string]: number
}

export interface LsStatisticsResponse {
  Eid: string
  Stat?: LsTeamStats[]
}

export interface LsLineupPlayer {
  Pid: string
  Aid?: string
  Fn?: string
  Ln?: string
  Snm?: string
  Pon?: string
  Pos?: number
  Snu?: number
  /** Formation place "row:col" – only for starters. */
  Fp?: string
  Rating?: { Rt?: number }
  /** Missing players only. */
  Rs?: string
}

export interface LsTeamLineup {
  Tnb: number
  Ps?: LsLineupPlayer[]
  /** Injured / suspended players. */
  IS?: LsLineupPlayer[]
  Fo?: number[]
}

export interface LsLineupsResponse {
  Eid: string
  Lu?: LsTeamLineup[]
  Subs?: Record<string, LsIncident[]>
}

export interface LsScoreboardResponse extends LsEvent {
  Venue?: { Vnm?: string; Vcy?: string; Vsp?: number }
  Stg?: { Ccd?: string; Scd?: string; Snm?: string }
}
