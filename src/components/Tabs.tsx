import { useId, useRef, type KeyboardEvent } from 'react'
import { cn } from '../lib/cn.ts'

export interface TabItem<T extends string> {
  value: T
  label: string
  badge?: number | string
}

/** Accessible segmented control / tab list with arrow-key navigation. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = 'underline',
  label,
  className,
}: {
  items: TabItem<T>[]
  value: T
  onChange: (value: T) => void
  variant?: 'underline' | 'pill'
  label: string
  className?: string
}) {
  const id = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    event.preventDefault()
    const next = (index + delta + items.length) % items.length
    refs.current[next]?.focus()
    onChange(items[next]!.value)
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        'no-scrollbar flex overflow-x-auto',
        variant === 'pill' ? 'gap-1 rounded-xl bg-surface-3 p-1' : 'gap-1 border-b border-line',
        className,
      )}
    >
      {items.map((item, index) => {
        const selected = item.value === value
        return (
          <button
            key={item.value}
            ref={(element) => {
              refs.current[index] = element
            }}
            id={`${id}-${item.value}`}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'relative flex shrink-0 items-center justify-center gap-1.5 text-sm font-semibold whitespace-nowrap transition-colors',
              variant === 'pill'
                ? cn('flex-1 rounded-lg px-3 py-1.5', selected ? 'bg-surface text-ink shadow-card' : 'text-ink-3 hover:text-ink-2')
                : cn(
                    'px-3 py-3',
                    selected
                      ? 'text-accent after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent'
                      : 'text-ink-3 hover:text-ink-2',
                  ),
            )}
          >
            {item.label}
            {item.badge !== undefined && (
              <span className="rounded-full bg-live px-1.5 py-px text-[10px] leading-4 font-bold text-white">{item.badge}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
