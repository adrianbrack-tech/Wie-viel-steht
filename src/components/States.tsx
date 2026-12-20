import { RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

export function EmptyState({ icon, title, children, className }: { icon?: ReactNode; title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-14 text-center', className)}>
      {icon && <div className="text-ink-3">{icon}</div>}
      <p className="text-base font-semibold text-ink">{title}</p>
      {children && <div className="max-w-sm text-sm text-ink-3">{children}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <p className="text-base font-semibold">Hoppla, das hat nicht geklappt.</p>
      <p className="max-w-sm text-sm text-ink-3">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:opacity-90"
        >
          <RefreshCw size={16} aria-hidden="true" /> Nochmals versuchen
        </button>
      )}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-surface-3', className)} />
}

export function MatchListSkeleton({ sections = 3 }: { sections?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Spiele werden geladen">
      {Array.from({ length: sections }, (_, section) => (
        <div key={section} className="overflow-hidden rounded-2xl bg-surface shadow-card">
          <div className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-6" />
            <Skeleton className="h-4 w-32" />
          </div>
          {Array.from({ length: 3 }, (_row, row) => (
            <div key={row} className="flex items-center gap-4 border-t border-line px-4 py-3">
              <Skeleton className="h-4 w-10" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-8 w-5" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('overflow-hidden rounded-2xl bg-surface shadow-card', className)}>{children}</section>
}

/** Shown while a lazily loaded page is fetched on the very first visit. */
export function AppLoading() {
  return <div className="min-h-dvh bg-bg" aria-busy="true" />
}
