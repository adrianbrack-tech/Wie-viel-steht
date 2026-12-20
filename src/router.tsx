import { createBrowserRouter } from 'react-router'
import { AppShell } from './components/AppShell.tsx'
import { MatchesPage } from './pages/MatchesPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { RouteError } from './components/RouteError.tsx'
import { AppLoading } from './components/States.tsx'

export const router = createBrowserRouter([
  {
    path: '/',
    Component: AppShell,
    HydrateFallback: AppLoading,
    ErrorBoundary: RouteError,
    children: [
      { index: true, element: <MatchesPage /> },
      { path: 'live', element: <MatchesPage liveOnly /> },
      { path: 'spiel/:id', lazy: async () => ({ Component: (await import('./pages/MatchPage.tsx')).default }) },
      { path: 'ligen', lazy: async () => ({ Component: (await import('./pages/LeaguesPage.tsx')).default }) },
      { path: 'liga/:id', lazy: async () => ({ Component: (await import('./pages/LeaguePage.tsx')).default }) },
      { path: 'favoriten', lazy: async () => ({ Component: (await import('./pages/FavoritesPage.tsx')).default }) },
      { path: '*', Component: NotFoundPage },
    ],
  },
])
