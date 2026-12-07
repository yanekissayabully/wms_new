import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import type { Player, Team } from '../api/types';
import { I } from './icons';
import { Modal, PlayerAvatar, TeamBadge, fmt1, toast } from './kit';

export type Rarity = 'base' | 'rare' | 'epic' | 'gold';

export interface OwnedCard {
  uid: string;
  playerId: string;
  rarity: Rarity;
  obtainedAt: string;
}

const STORAGE_KEY = 'wms-hub-cards-v1';

export const RARITY_META: Record<Rarity, { label: string; color: string; ratingBonus: number }> = {
  base: { label: 'BASE', color: '#9e9ea9', ratingBonus: 0 },
  rare: { label: 'RARE', color: '#3de3ff', ratingBonus: 4 },
  epic: { label: 'EPIC', color: '#ff4500', ratingBonus: 8 },
  gold: { label: 'MVP GOLD', color: '#f0c24b', ratingBonus: 12 },
};

export function loadCards(): OwnedCard[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as OwnedCard[]) : [];
  } catch {
    return [];
  }
}

export function saveCards(cards: OwnedCard[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cards)); } catch { /* ignore */ }
}

function rollRarity(): Rarity {
  const r = Math.random();
  if (r < 0.1) return 'gold';
  if (r < 0.3) return 'epic';
  if (r < 0.65) return 'rare';
  return 'base';
}

/* ---------------- Interactive 3D Holographic Player Card ---------------- */
export function HoloCard({
  player, team, rarity, compact,
}: {
  player: Player; team?: Team; rarity: Rarity; compact?: boolean;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, on: false });
  const meta = RARITY_META[rarity];
  const ovr = Math.min(99, Math.round(70 + player.fantasyPrice * 1.6 + meta.ratingBonus));

  const onMove = (e: MouseEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    setTilt({ rx: (0.5 - y) * 18, ry: (x - 0.5) * 20, gx: x * 100, gy: y * 100, on: true });
  };
  const onLeave = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, on: false });

  return (
    <Link
      to={`/players/${player.id}`}
      className={`hcard hcard--${rarity} ${compact ? 'hcard--sm' : ''}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{
        transform: `perspective(820px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) ${tilt.on ? 'scale(1.03)' : 'scale(1)'}`,
        ['--gx' as string]: `${tilt.gx}%`,
        ['--gy' as string]: `${tilt.gy}%`,
        ['--rc' as string]: meta.color,
        ['--tc' as string]: team?.color ?? '#ff4500',
      }}
    >
      <div className="hcard__foil" />
      <div className="hcard__top">
        <div style={{ display: 'grid', lineHeight: 0.9 }}>
          <span className="num" style={{ fontSize: compact ? 28 : 36, color: meta.color }}>{ovr}</span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--mute)' }}>{player.position}</span>
        </div>
        <div style={{ display: 'grid', justifyItems: 'end', gap: 4 }}>
          <TeamBadge team={team} size={compact ? 22 : 26} />
          <span className="hcard__rar">{meta.label}</span>
        </div>
      </div>

      <div className="hcard__art">
        {player.photoUrl ? (
          <img src={player.photoUrl} alt="" />
        ) : (
          <PlayerAvatar player={player} team={team} size={compact ? 68 : 88} />
        )}
      </div>

      <div className="hcard__bot">
        <div className="hcard__name">{player.nickname}</div>
        <div className="row row--between mono" style={{ fontSize: 10.5, color: 'var(--mute)' }}>
          <span>#{player.number} · {team?.short}</span>
          <span>{fmt1(player.fantasyPrice)} FC</span>
        </div>
      </div>
    </Link>
  );
}

/* ---------------- Pack Opening Section (wired in Store) ---------------- */
export function PackShopSection({
  players, teams, onOpened,
}: {
  players: Player[];
  teams: Team[];
  onOpened?: (cards: OwnedCard[]) => void;
}) {
  const [cards, setCards] = useState<OwnedCard[]>(() => loadCards());
  const [opening, setOpening] = useState(false);
  const [reveal, setReveal] = useState<OwnedCard[] | null>(null);

  const teamOf = (id?: string) => teams.find((t) => t.id === id);
  const playerOf = (id: string) => players.find((p) => p.id === id);

  const openPack = () => {
    if (!players.length || opening) return;
    setOpening(true);
    setTimeout(() => {
      const picked: OwnedCard[] = [];
      const pool = [...players];
      for (let i = 0; i < 3 && pool.length > 0; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        const p = pool.splice(idx, 1)[0];
        picked.push({
          uid: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          playerId: p.id,
          rarity: i === 2 && Math.random() < 0.45 ? 'epic' : rollRarity(),
          obtainedAt: new Date().toISOString(),
        });
      }
      const next = [...picked, ...cards];
      saveCards(next);
      setCards(next);
      setReveal(picked);
      setOpening(false);
      onOpened?.(next);
      const hasGold = picked.some((c) => c.rarity === 'gold');
      toast.ok(hasGold ? 'MVP GOLD! Легендарный дроп в паке!' : 'Пак открыт — 3 карточки добавлены в коллекцию');
    }, 650);
  };

  return (
    <section className="card" style={{ borderTop: '2px solid var(--accent)' }}>
      <div className="card__head wrap">
        <div>
          <span className="label accent">Коллекция · 3D Holo Cards</span>
          <h2 className="h2" style={{ marginTop: 4 }}>Паки карточек игроков</h2>
        </div>
        <span className="chip">В коллекции: {cards.length}</span>
      </div>

      <div className="grid g-main" style={{ alignItems: 'center' }}>
        <div className="stack" style={{ gap: 12 }}>
          <p className="mute" style={{ fontSize: 14, maxWidth: '54ch' }}>
            Открывай паки с 3D-голографическими карточками игроков WMS. Внутри 3 случайных игрока — от <b style={{ color: '#9e9ea9' }}>BASE</b> и <b style={{ color: '#3de3ff' }}>RARE</b> до <b style={{ color: '#ff4500' }}>EPIC</b> и <b style={{ color: '#f0c24b' }}>MVP GOLD</b>. Наведи курсор на карту, чтобы увидеть голограмму.
          </p>
          <div className="row wrap" style={{ gap: 10 }}>
            <button type="button" className="btn btn--primary" disabled={opening} onClick={openPack}>
              <I.sparkle width={15} /> {opening ? 'Вскрываем пак…' : 'Открыть пак (3 карты)'}
            </button>
            <Link to="/me" className="btn btn--ghost btn--sm">Моя витрина в профиле <I.arrow width={13} /></Link>
          </div>
        </div>

        <div className={`pack-foil ${opening ? 'pack-foil--shake' : ''}`} onClick={openPack} role="button" tabIndex={0}>
          <span className="label" style={{ color: '#f0c24b' }}>SEASON 01 · HOLO EDITION</span>
          <span className="display" style={{ fontSize: 44, fontStyle: 'italic' }}>WMS PACK</span>
          <span className="mono dim" style={{ fontSize: 11 }}>3 CARDS · CHANCE FOR MVP GOLD</span>
        </div>
      </div>

      <Modal open={!!reveal} onClose={() => setReveal(null)} width={760}>
        <div className="stack" style={{ gap: 18 }}>
          <div className="row row--between">
            <div>
              <span className="label accent">Дроп из пака</span>
              <h2 className="h2">Ваши новые карточки</h2>
            </div>
            <button type="button" className="icon-btn" onClick={() => setReveal(null)} aria-label="Закрыть"><I.x /></button>
          </div>
          {reveal && (
            <div className="grid g3" style={{ gap: 14 }}>
              {reveal.map((c) => {
                const p = playerOf(c.playerId);
                return p ? <HoloCard key={c.uid} player={p} team={teamOf(p.teamId)} rarity={c.rarity} /> : null;
              })}
            </div>
          )}
          <div className="row row--between">
            <span className="dim" style={{ fontSize: 12.5 }}>Карточки сохранены в вашем профиле</span>
            <button type="button" className="btn btn--primary btn--sm" onClick={openPack}>Открыть ещё пак</button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
