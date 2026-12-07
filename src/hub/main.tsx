import { StrictMode, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { HubProvider, useHub } from './api/hub';
import { Layout } from './ui/Layout';
import { Logo, toast } from './ui/kit';
import './styles/hub.css';

const REF_KEY = 'wms_ref_uid';
try {
  const ref = new URLSearchParams(window.location.search).get('ref')?.trim();
  if (ref && ref.length >= 4 && ref.length <= 64) localStorage.setItem(REF_KEY, ref);
} catch { /* ignore storage errors */ }

if ('serviceWorker' in navigator && window.location.hostname !== 'localhost') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const page = (load: () => Promise<{ default: () => ReactNode }>) => {
  const C = lazy(load);
  return <Suspense fallback={null}><C /></Suspense>;
};

function Boot({ children }: { children: ReactNode }) {
  const { state, api } = useHub();
  const refClaimed = useRef(false);

  useEffect(() => {
    const u = state.user;
    if (!u || !api || refClaimed.current || u.referredBy) return;
    let pending = '';
    try { pending = localStorage.getItem(REF_KEY) || ''; } catch { return; }
    if (!pending || pending === u.uid) return;
    refClaimed.current = true;
    api.claimReferral(pending)
      .then((res) => {
        try { localStorage.removeItem(REF_KEY); } catch { /* ignore */ }
        toast.ok(`+${res.reward} WMC по приглашению друга!`);
      })
      .catch(() => {
        try { localStorage.removeItem(REF_KEY); } catch { /* ignore */ }
      });
  }, [state.user?.uid, state.user?.referredBy, api]);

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
      { path: 'checkin', element: page(() => import('./pages/Checkin')) },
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
