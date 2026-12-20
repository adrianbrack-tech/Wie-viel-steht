import { Link } from 'react-router'
import { Card, EmptyState } from '../components/States.tsx'

export function NotFoundPage() {
  return (
    <Card>
      <EmptyState title="Seite nicht gefunden">
        <Link to="/" className="font-semibold text-accent">
          Zur Spielübersicht
        </Link>
      </EmptyState>
    </Card>
  )
}
