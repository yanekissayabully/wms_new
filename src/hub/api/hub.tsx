import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { HubAdapter, HubState } from './adapter';
import { createDemoAdapter } from './demo';
import { computeStandings, playerTotals } from './scoring';

const FIREBASE_ON = !!import.meta.env.VITE_FIREBASE_API_KEY;

async function createAdapter(): Promise<HubAdapter> {
  if (FIREBASE_ON) {
    const { createFirebaseAdapter } = await import('./firebase');
    return createFirebaseAdapter();
  }
  return createDemoAdapter();
}

interface Ctx { state: HubState; api: HubAdapter | null }
const HubContext = createContext<Ctx | null>(null);

const EMPTY: HubState = {
  ready: false, world: null, user: null, ledger: [], picks: {}, fantasy: null, orders: [], giveawayEntered: false, sold: {},
};

export function HubProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HubState>(EMPTY);
  const [api, setApi] = useState<HubAdapter | null>(null);
  useEffect(() => {
    let off = () => {};
    let alive = true;
    createAdapter().then((a) => {
      if (!alive) return;
      setApi(a);
      off = a.subscribe(setState);
    });
    return () => { alive = false; off(); };
  }, []);
  return <HubContext.Provider value={{ state, api }}>{children}</HubContext.Provider>;
}

export function useHub() {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error('useHub outside HubProvider');
  return ctx;
}

/** World data with derived lookups; only call below <Ready>. */
export function useWorld() {
  const { state } = useHub();
  const w = state.world!;
  return useMemo(() => {
    const team = (id?: string | null) => w.teams.find((t) => t.id === id);
    const player = (id?: string | null) => w.players.find((p) => p.id === id);
    const standings = computeStandings(w.teams, w.matches);
    const totals = playerTotals(w.stats, w.matches);
    return { ...w, team, player, standings, totals };
  }, [w]);
}
