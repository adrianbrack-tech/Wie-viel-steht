import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { LEAGUES } from '../../shared/leagues.ts'
import { LeagueLogo } from '../components/Logo.tsx'
import { Card } from '../components/States.tsx'
import { useSettings } from '../lib/settings.ts'

export function LeaguesPage() {
  const { leagues } = useSettings()
  const enabled = LEAGUES.filter((league) => leagues.includes(league.id))
  const others = LEAGUES.filter((league) => !leagues.includes(league.id))

  const list = (items: typeof LEAGUES) => (
    <ul className="divide-y divide-line">
      {items.map((league) => (
        <li key={league.id}>
          <Link to={`/liga/${league.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
            <LeagueLogo league={league} size={28} className="rounded-lg" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{league.name}</span>
              <span className="block text-xs text-ink-3">{league.country}</span>
            </span>
            <ChevronRight size={18} className="text-ink-3" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="space-y-3">
      <title>Tabellen | Wie viel steht?</title>
      <h1 className="px-1 pt-1 text-2xl font-extrabold tracking-tight">Tabellen</h1>
      <Card>{list(enabled)}</Card>
      {others.length > 0 && (
        <>
          <h2 className="px-1 pt-2 text-xs font-bold tracking-wide text-ink-3 uppercase">Weitere Ligen</h2>
          <Card>{list(others)}</Card>
          <p className="px-1 text-xs text-ink-3">In den Einstellungen kannst du weitere Ligen zur Spielübersicht hinzufügen.</p>
        </>
      )}
    </div>
  )
}

export default LeaguesPage
