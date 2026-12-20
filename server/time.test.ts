import { describe, expect, it } from 'vitest'
import { dateInTimeZone, daysBetween, isValidDate, isValidTimeZone, offsetMinutes } from './time.js'

describe('time helpers', () => {
  it('computes UTC offsets including daylight saving time', () => {
    expect(offsetMinutes('Europe/Zurich', '2026-12-20')).toBe(60)
    expect(offsetMinutes('Europe/Zurich', '2026-07-01')).toBe(120)
    expect(offsetMinutes('Asia/Kolkata', '2026-12-20')).toBe(330)
    expect(offsetMinutes('America/New_York', '2026-12-20')).toBe(-300)
    expect(offsetMinutes('UTC', '2026-12-20')).toBe(0)
  })

  it('resolves the calendar date in a time zone', () => {
    const lateEvening = new Date('2026-12-20T23:30:00Z')
    expect(dateInTimeZone('Europe/Zurich', lateEvening)).toBe('2026-12-21')
    expect(dateInTimeZone('UTC', lateEvening)).toBe('2026-12-20')
  })

  it('validates input', () => {
    expect(isValidDate('2026-02-28')).toBe(true)
    expect(isValidDate('2026-02-30')).toBe(false)
    expect(isValidDate('20261220')).toBe(false)
    expect(isValidTimeZone('Europe/Zurich')).toBe(true)
    expect(isValidTimeZone('Nowhere/Land')).toBe(false)
  })

  it('counts days between dates', () => {
    expect(daysBetween('2026-12-20', '2026-12-21')).toBe(1)
    expect(daysBetween('2026-12-20', '2026-12-18')).toBe(-2)
  })
})
