import { describe, expect, it } from 'vitest'
import { sanitizeSettings } from './settings.ts'

describe('sanitizeSettings', () => {
  it('switches on leagues that were added after the settings were saved', () => {
    const legacy = { theme: 'dark', leagues: ['premier-league', 'super-league'], goalAlerts: 'favorites' }
    const settings = sanitizeSettings(legacy)
    expect(settings.leagues).toEqual(['premier-league', 'super-league', 'liga-portugal'])
    expect(settings.knownLeagues).toContain('liga-portugal')
    expect(settings.goalAlerts).toBe('favorites')
    expect(settings.pushEvents).toEqual(['goal', 'red-card', 'final'])
  })

  it('keeps a league off once the user switched it off', () => {
    const saved = sanitizeSettings({ leagues: ['laliga'] })
    expect(sanitizeSettings(saved).leagues).toEqual(['laliga', 'liga-portugal'])
    const switchedOff = { ...saved, leagues: ['laliga'] }
    expect(sanitizeSettings(switchedOff).leagues).toEqual(['laliga'])
  })

  it('drops unknown values', () => {
    const settings = sanitizeSettings({ leagues: ['nope'], pushEvents: ['goal', 'bogus', 'goal'] })
    expect(settings.leagues.length).toBeGreaterThan(0)
    expect(settings.pushEvents).toEqual(['goal'])
  })
})
