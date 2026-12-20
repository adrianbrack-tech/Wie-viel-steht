import { describe, expect, it } from 'vitest'
import { leagueForStage } from './matches.js'

describe('leagueForStage', () => {
  it('maps LiveScore stages to the supported leagues', () => {
    expect(leagueForStage({ Ccd: 'portugal', Scd: 'primeira-liga' })?.id).toBe('liga-portugal')
    expect(leagueForStage({ Ccd: 'switzerland', Scd: 'super-league-relegation-group' })?.id).toBe('super-league')
    expect(leagueForStage({ Ccd: 'portugal', Scd: 'segunda-liga' })).toBeUndefined()
    expect(leagueForStage({ Ccd: 'greece', Scd: 'super-league' })).toBeUndefined()
  })
})
