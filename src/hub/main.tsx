import { StrictMode, lazy, Suspense, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { HubProvider, useHub } from './api/hub';
import { Layout } from './ui/Layout';
import { Logo } from './ui/kit';
import './styles/hub.css';

const page = (load: () => Promise<{ default: () => ReactNode }>) => {
  const C = lazy(load);
  return <Suspense fallback={null}><C /></Suspense>;
};

function Boot({ children }: { children: ReactNode }) {
  const { state } = useHub();
  if (!state.ready || !state.world) return <div className="boot"><Logo /></div>;
  return <>{children}</>;
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <Boot><Layout /></Boot>,
    children: [
      { index: true, element: page(() => import('./pages/Dashboard')) },
      { path: 'news', element: page(() => import('./pages/News')) },
      { path: 'news/:id', element: page(() => import('./pages/NewsDetail')) },
      { path: 'matches', element: page(() => import('./pages/Matches')) },
      { path: 'matches/:id', element: page(() => import('./pages/MatchDetail')) },
      { path: 'standings', element: page(() => import('./pages/Standings')) },
      { path: 'teams', element: page(() => import('./pages/Teams')) },
      { path: 'teams/:id', element: page(() => import('./pages/TeamDetail')) },
      { path: 'players', element: page(() => import('./pages/Players')) },
      { path: 'players/:id', element: page(() => import('./pages/PlayerDetail')) },
      { path: 'compare', element: page(() => import('./pages/Compare')) },
      { path: 'buzzer', element: page(() => import('./ui/BuzzerGame3D')) },
      { path: 'pickem', element: page(() => import('./pages/Pickem')) },
      { path: 'fantasy', element: page(() => import('./pages/Fantasy')) },
      { path: 'giveaway', element: page(() => import('./pages/Giveaway')) },
      { path: 'store', element: page(() => import('./pages/Store')) },
      { path: 'about', element: page(() => import('./pages/About')) },
      { path: 'leaderboard', element: page(() => import('./pages/Leaderboard')) },
      { path: 'me', element: page(() => import('./pages/Profile')) },
      { path: 'u/:nick', element: page(() => import('./pages/PublicProfile')) },
      { path: 'admin', element: page(() => import('./pages/Admin')) },
      { path: '*', element: page(() => import('./pages/NotFound')) },
    ],
  },
], { basename: '/hub' });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HubProvider>
      <RouterProvider router={router} />
    </HubProvider>
  </StrictMode>,
);
