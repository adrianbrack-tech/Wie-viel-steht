import { BellRing, Check, Send, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PUSH_EVENT_KINDS, type PushEventKind } from '../../shared/push.ts'
import { cn } from '../lib/cn.ts'
import { isIOS, isStandalone } from '../lib/install.ts'
import {
  PushError,
  disablePush,
  enablePush,
  fetchPushConfig,
  isPushSupported,
  sendTestPush,
  usePushEnabled,
} from '../lib/push.ts'
import { togglePushEvent, useSettings } from '../lib/settings.ts'

const EVENT_LABELS: Record<PushEventKind, string> = {
  goal: '⚽ Tore',
  'red-card': '🟥 Rote Karten',
  kickoff: '▶️ Anpfiff',
  halftime: '⏸️ Halbzeit',
  final: '🏁 Schlusspfiff',
}

/** A scheduler should run the goal check every minute; older than this means it is not set up. */
const STALE_CHECK_MS = 20 * 60_000

type Feedback = { tone: 'ok' | 'error'; text: string } | null

function Switch({ checked, busy, onChange }: { checked: boolean; busy: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby="push-switch-label"
      disabled={busy}
      onClick={onChange}
      className={cn(
        'relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60',
        checked ? 'bg-accent' : 'bg-surface-3 ring-1 ring-line ring-inset',
      )}
    >
      <span
        className={cn(
          'absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
}

function Unsupported() {
  if (isIOS() && !isStandalone()) {
    return (
      <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-ink-2">
        Auf dem iPhone funktionieren Push-Mitteilungen nur in der installierten App: in Safari auf{' '}
        <Share size={14} className="inline align-[-2px]" aria-label="Teilen" /> tippen, <strong>«Zum Home-Bildschirm»</strong>{' '}
        wählen und die App dann vom Home-Bildschirm aus öffnen.
      </p>
    )
  }
  return <p className="text-sm text-ink-3">Dieser Browser unterstützt keine Push-Mitteilungen.</p>
}

export function PushSettings() {
  const settings = useSettings()
  const enabled = usePushEnabled()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [server, setServer] = useState<{ ready: boolean; stale: boolean } | null>(null)

  useEffect(() => {
    let active = true
    fetchPushConfig()
      .then((config) => {
        if (!active) return
        const age = config.lastCheck ? Date.now() - Date.parse(config.lastCheck) : Number.POSITIVE_INFINITY
        setServer({ ready: config.enabled, stale: age > STALE_CHECK_MS })
      })
      .catch(() => active && setServer(null))
    return () => {
      active = false
    }
  }, [])

  if (!isPushSupported()) return <Unsupported />

  async function run(action: () => Promise<void>, success?: string) {
    setBusy(true)
    setFeedback(null)
    try {
      await action()
      if (success) setFeedback({ tone: 'ok', text: success })
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: error instanceof PushError ? error.message : 'Das hat leider nicht geklappt. Bitte nochmals versuchen.',
      })
    } finally {
      setBusy(false)
    }
  }

  const unavailable = server?.ready === false
  const muted = settings.goalAlerts === 'off'

  return (
    <div className="space-y-3 rounded-xl border border-line p-3">
      <div className="flex items-start gap-3">
        <BellRing size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
        <div className="flex-1">
          <p id="push-switch-label" className="text-sm font-semibold">
            Push-Mitteilungen
          </p>
          <p className="text-xs text-ink-3">Tore & Resultate aufs Handy – auch wenn die App geschlossen ist.</p>
        </div>
        <Switch
          checked={enabled}
          busy={busy || (unavailable && !enabled)}
          onChange={() =>
            void run(enabled ? disablePush : enablePush, enabled ? undefined : 'Push ist aktiv. Teste es gleich!')
          }
        />
      </div>

      {unavailable && (
        <p className="text-xs text-ink-3">Push ist auf dem Server noch nicht eingerichtet (siehe README).</p>
      )}

      {enabled && (
        <>
          {muted && (
            <p className="text-xs text-live">Tor-Alarm steht auf «Aus» – es kommen keine Mitteilungen.</p>
          )}
          <fieldset>
            <legend className="sr-only">Mitteilungen für</legend>
            <div className="flex flex-wrap gap-1.5">
              {PUSH_EVENT_KINDS.map((kind) => {
                const active = settings.pushEvents.includes(kind)
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={active}
                    onClick={() => togglePushEvent(kind)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                      active ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink-3 hover:bg-surface-3',
                    )}
                  >
                    {EVENT_LABELS[kind]}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(sendTestPush, 'Testmitteilung gesendet.')}
            className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm font-semibold hover:bg-surface-3 disabled:opacity-50"
          >
            <Send size={15} aria-hidden="true" /> Testmitteilung senden
          </button>
          {server?.ready && server.stale && (
            <p className="text-xs text-ink-3">
              Hinweis: Der Server prüft gerade nicht regelmässig auf Tore – der minütliche Zeitplan fehlt noch
              (siehe README).
            </p>
          )}
        </>
      )}

      {feedback && (
        <p
          role="status"
          className={cn('flex items-center gap-1.5 text-sm', feedback.tone === 'ok' ? 'text-win' : 'text-live')}
        >
          {feedback.tone === 'ok' && <Check size={16} aria-hidden="true" />}
          {feedback.text}
        </p>
      )}
    </div>
  )
}
