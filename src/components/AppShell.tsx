import { CalendarDays, Radio, Settings, Star, Trophy, WifiOff } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { LEAGUES } from '../../shared/leagues.ts'
import { useOnline } from '../hooks/useOnline.ts'
import { cn } from '../lib/cn.ts'
import { applyTheme, useSettings } from '../lib/settings.ts'
import { AppMark } from './icons.tsx'
import { useLive } from '../lib/live.ts'
import { LiveProvider } from './LiveContext.tsx'
import { LeagueLogo } from './Logo.tsx'
import { SettingsDialog } from './SettingsDialog.tsx'
import { Toasts } from './Toasts.tsx'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  match?: (pathname: string) => boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'Spiele', icon: <CalendarDays size={22} aria-hidden="true" />, end: true },
  { to: '/live', label: 'Live', icon: <Radio size={22} aria-hidden="true" /> },
  {
    to: '/ligen',
    label: 'Tabellen',
    icon: <Trophy size={22} aria-hidden="true" />,
    match: (pathname) => pathname.startsWith('/ligen') || pathname.startsWith('/liga/'),
  },
  { to: '/favoriten', label: 'Favoriten', icon: <Star size={22} aria-hidden="true" /> },
]

function LiveBadge({ count, className }: { count: number; className?: string }) {
  if (!count) return null
  return (
    <span
      className={cn(
        'min-w-4 rounded-full bg-live px-1 text-center text-[10px] leading-4 font-bold text-white tabular',
        className,
      )}
    >
      {count}
    </span>
  )
}

function BottomNav() {
  const { liveCount } = useLive()
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Hauptnavigation"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {NAV.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-semibold transition-colors',
                  isActive || item.match?.(pathname) ? 'text-accent' : 'text-ink-3',
                )
              }
            >
              <span className="relative">
                {item.icon}
                {item.to === '/live' && <LiveBadge count={liveCount} className="absolute -top-1.5 -right-2.5" />}
              </span>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function SideNav() {
  const { liveCount } = useLive()
  const { leagues } = useSettings()
  const { pathname } = useLocation()
  const link = (active: boolean) =>
    cn(
      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
      active ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-surface-3',
    )

  return (
    <aside className="sticky top-[4.25rem] hidden h-[calc(100dvh-5rem)] w-60 shrink-0 overflow-y-auto pb-6 lg:block">
      <nav aria-label="Hauptnavigation" className="space-y-1">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => link(isActive || Boolean(item.match?.(pathname)))}
          >
            {item.icon}
            <span className="flex-1">{item.label}</span>
            {item.to === '/live' && <LiveBadge count={liveCount} />}
          </NavLink>
        ))}
      </nav>
      <h2 className="mt-6 mb-2 px-3 text-xs font-bold tracking-wide text-ink-3 uppercase">Ligen</h2>
      <nav aria-label="Ligen" className="space-y-1">
        {LEAGUES.filter((league) => leagues.includes(league.id)).map((league) => (
          <NavLink key={league.id} to={`/liga/${league.id}`} className={({ isActive }) => link(isActive)}>
            <LeagueLogo league={league} size={16} />
            <span className="flex-1 truncate">{league.name}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-loss px-3 py-1.5 text-xs font-semibold text-white">
      <WifiOff size={14} aria-hidden="true" /> Offline – es werden die zuletzt geladenen Daten angezeigt.
    </div>
  )
}

export function AppShell() {
  const settings = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    applyTheme(settings.theme)
    if (settings.theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [settings.theme])

  return (
    <LiveProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-accent px-3 py-2 text-accent-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Zum Inhalt springen
      </a>
      <header className="safe-top sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <OfflineBanner />
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-3 sm:px-4">
          <NavLink to="/" className="flex items-center gap-2.5" aria-label="Wie viel steht? – Startseite">
            <AppMark size={30} />
            <span className="text-[17px] font-extrabold tracking-tight">Wie viel steht?</span>
          </NavLink>
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Einstellungen"
            className="flex size-10 items-center justify-center rounded-full text-ink-2 hover:bg-surface-3"
          >
            <Settings size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-6 px-3 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-4 lg:pb-10">
        <SideNav />
        <main id="main" className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      <BottomNav />
      <Toasts />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ScrollRestoration />
    </LiveProvider>
  )
}
