import { Bell, Check, Download, Monitor, Moon, Share, Sun, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LEAGUES } from '../../shared/leagues.ts'
import { cn } from '../lib/cn.ts'
import { isIOS, isStandalone, promptInstall, useCanInstall } from '../lib/install.ts'
import { toggleLeague, updateSettings, useSettings, type GoalAlerts, type ThemePreference } from '../lib/settings.ts'
import { LeagueLogo } from './Logo.tsx'
import { Tabs } from './Tabs.tsx'

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-bold tracking-wide text-ink-3 uppercase">{title}</h3>
      {children}
      {hint && <p className="text-xs text-ink-3">{hint}</p>}
    </section>
  )
}

const THEMES: { value: ThemePreference; label: string; icon: ReactNode }[] = [
  { value: 'system', label: 'System', icon: <Monitor size={16} aria-hidden="true" /> },
  { value: 'light', label: 'Hell', icon: <Sun size={16} aria-hidden="true" /> },
  { value: 'dark', label: 'Dunkel', icon: <Moon size={16} aria-hidden="true" /> },
]

function NotificationButton() {
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [permission, setPermission] = useState(() => (supported ? Notification.permission : 'denied'))
  if (!supported) return null
  if (permission === 'granted') {
    return (
      <p className="flex items-center gap-2 text-sm text-win">
        <Check size={16} aria-hidden="true" /> Benachrichtigungen sind erlaubt.
      </p>
    )
  }
  return (
    <button
      type="button"
      disabled={permission === 'denied'}
      onClick={async () => setPermission(await Notification.requestPermission())}
      className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm font-semibold hover:bg-surface-3 disabled:opacity-50"
    >
      <Bell size={16} aria-hidden="true" />
      {permission === 'denied' ? 'Im Browser blockiert' : 'System-Benachrichtigungen erlauben'}
    </button>
  )
}

function InstallHint() {
  const canInstall = useCanInstall()
  if (isStandalone()) {
    return (
      <p className="flex items-center gap-2 text-sm text-win">
        <Check size={16} aria-hidden="true" /> Als App installiert.
      </p>
    )
  }
  if (canInstall) {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink"
      >
        <Download size={16} aria-hidden="true" /> App installieren
      </button>
    )
  }
  return (
    <p className="text-sm text-ink-2">
      {isIOS() ? (
        <>
          In Safari auf <Share size={14} className="inline align-[-2px]" aria-label="Teilen" /> tippen und{' '}
          <strong>«Zum Home-Bildschirm»</strong> wählen.
        </>
      ) : (
        <>Im Browser-Menü «App installieren» bzw. «Zum Startbildschirm hinzufügen» wählen.</>
      )}
    </p>
  )
}

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const settings = useSettings()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    // Escape is handled natively by <dialog>; the click handler only closes it via the backdrop.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && onClose()}
      aria-labelledby="settings-title"
      className="m-auto max-h-[min(90dvh,760px)] w-[min(100vw-1.5rem,28rem)] overflow-hidden rounded-3xl bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[inherit] flex-col">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="settings-title" className="text-lg font-bold">
            Einstellungen
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schliessen"
            className="flex size-9 items-center justify-center rounded-full text-ink-3 hover:bg-surface-3"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-6 overflow-y-auto px-5 py-5">
          <Section title="Darstellung">
            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((theme) => (
                <button
                  key={theme.value}
                  type="button"
                  aria-pressed={settings.theme === theme.value}
                  onClick={() => updateSettings({ theme: theme.value })}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors',
                    settings.theme === theme.value
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line text-ink-2 hover:bg-surface-3',
                  )}
                >
                  {theme.icon}
                  {theme.label}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Ligen" hint="Mindestens eine Liga bleibt aktiv.">
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {LEAGUES.map((league) => {
                const enabled = settings.leagues.includes(league.id)
                return (
                  <li key={league.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-surface-2">
                      <LeagueLogo league={league} size={18} />
                      <span className="flex-1">
                        <span className="block text-sm font-semibold">{league.name}</span>
                        <span className="block text-xs text-ink-3">{league.country}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => toggleLeague(league.id)}
                        className="size-5 accent-[var(--accent)]"
                      />
                    </label>
                  </li>
                )
              })}
            </ul>
          </Section>

          <Section
            title="Tor-Alarm"
            hint="Bei einem Tor erscheint eine Meldung und das Spiel blinkt kurz auf – solange die App offen ist."
          >
            <Tabs<GoalAlerts>
              variant="pill"
              label="Tor-Alarm"
              value={settings.goalAlerts}
              onChange={(goalAlerts) => updateSettings({ goalAlerts })}
              items={[
                { value: 'all', label: 'Alle Spiele' },
                { value: 'favorites', label: 'Favoriten' },
                { value: 'off', label: 'Aus' },
              ]}
            />
            <label className="flex items-center justify-between gap-3 pt-1 text-sm">
              Ton abspielen
              <input
                type="checkbox"
                checked={settings.sound}
                onChange={(event) => updateSettings({ sound: event.target.checked })}
                className="size-5 accent-[var(--accent)]"
              />
            </label>
            <NotificationButton />
          </Section>

          <Section title="Als App installieren">
            <InstallHint />
          </Section>

          <p className="border-t border-line pt-4 text-xs leading-relaxed text-ink-3">
            Daten: öffentliche Live-Daten von LiveScore, automatisch aktualisiert (alle 15 Sekunden bei laufenden
            Spielen). Alle Angaben ohne Gewähr.
          </p>
        </div>
      </div>
    </dialog>
  )
}
