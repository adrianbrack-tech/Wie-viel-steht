import { CalendarDays } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from '../lib/cn.ts'
import { addDays, formatDayMonth, relativeDayLabel } from '../lib/date.ts'

const RANGE = 7

export function DateStrip({ value, today, onChange }: { value: string; today: string; onChange: (date: string) => void }) {
  const stripRef = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const center = Math.abs(Date.parse(value) - Date.parse(today)) > RANGE * 86_400_000 ? value : today
  const days = Array.from({ length: RANGE * 2 + 1 }, (_, index) => addDays(center, index - RANGE))

  useEffect(() => {
    stripRef.current
      ?.querySelector(`[data-date="${value}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [value])

  const openPicker = () => {
    const input = inputRef.current
    if (!input) return
    try {
      input.showPicker()
    } catch {
      input.focus()
      input.click()
    }
  }

  return (
    <div className="flex items-center gap-1">
      <nav ref={stripRef} aria-label="Datum wählen" className="no-scrollbar flex flex-1 snap-x gap-1 overflow-x-auto py-1">
        {days.map((day) => {
          const selected = day === value
          const isToday = day === today
          return (
            <button
              key={day}
              data-date={day}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(day)}
              className={cn(
                'flex min-w-[3.4rem] shrink-0 snap-center flex-col items-center rounded-xl px-2 py-1.5 leading-tight transition-colors',
                selected ? 'bg-accent text-accent-ink' : 'text-ink-2 hover:bg-surface-3',
              )}
            >
              <span className={cn('text-[11px] font-semibold uppercase', !selected && isToday && 'text-accent')}>
                {relativeDayLabel(day, today)}
              </span>
              <span className="text-[13px] font-bold tabular">{formatDayMonth(day)}</span>
            </button>
          )
        })}
      </nav>
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={openPicker}
          aria-label="Kalender öffnen"
          className="flex size-10 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-3"
        >
          <CalendarDays size={20} aria-hidden="true" />
        </button>
        <input
          ref={inputRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          className="pointer-events-none absolute inset-0 opacity-0"
        />
      </div>
    </div>
  )
}
