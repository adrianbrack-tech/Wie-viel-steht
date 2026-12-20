const LOCALE = 'de-CH'

export const userTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Zurich'
  } catch {
    return 'Europe/Zurich'
  }
}

/** Local calendar date as YYYY-MM-DD. */
export function toISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseISODate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year!, (month ?? 1) - 1, day ?? 1, 12)
}

export const todayISO = (now = new Date()) => toISODate(now)

export function addDays(value: string, days: number): string {
  const date = parseISODate(value)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function isISODate(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseISODate(value).getTime()))
}

const weekdayShort = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' })
const dayMonth = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit' })
const longDate = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
const fullDate = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' })

/** Relative label for the date strip: "Heute", "Gestern", "Morgen" or weekday. */
export function relativeDayLabel(value: string, today = todayISO()): string {
  const diff = Math.round((parseISODate(value).getTime() - parseISODate(today).getTime()) / 86_400_000)
  if (diff === 0) return 'Heute'
  if (diff === -1) return 'Gestern'
  if (diff === 1) return 'Morgen'
  return weekdayShort.format(parseISODate(value)).replace('.', '')
}

export const formatDayMonth = (value: string) => dayMonth.format(parseISODate(value))
export const formatLongDate = (value: string) => longDate.format(parseISODate(value))
export const formatFullDate = (iso: string) => fullDate.format(new Date(iso))
export const formatTime = (iso: string) => time.format(new Date(iso))

/** "Sa., 20.12." style label for match lists grouped by day. */
export function formatListDate(iso: string): string {
  const date = new Date(iso)
  return `${weekdayShort.format(date)}, ${dayMonth.format(date)}`
}

export const localDateOf = (iso: string) => toISODate(new Date(iso))
