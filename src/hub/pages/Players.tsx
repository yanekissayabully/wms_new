import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useWorld } from '../api/hub';
import { perGame } from '../api/scoring';
import type { Position } from '../api/types';
import { Empty, PlayerAvatar, Seg, TeamName, fmt1 } from '../ui/kit';

type PosFilter = 'all' | Position;
type RoleFilter = 'all' | 'media' | 'pro';
type SortKey = 'pts' | 'price' | 'fp';

const POS_ITEMS: { id: PosFilter; label: string }[] = [
  { id: 'all', label: 'Все' }, { id: 'PG', label: 'PG' }, { id: 'SG', label: 'SG' },
  { id: 'SF', label: 'SF' }, { id: 'PF', label: 'PF' }, { id: 'C', label: 'C' },
];
const ROLE_ITEMS: { id: RoleFilter; label: string }[] = [
  { id: 'all', label: 'Все' }, { id: 'media', label: 'Медиа' }, { id: 'pro', label: 'Профи' },
];
const SORT_ITEMS: { id: SortKey; label: string }[] = [
  { id: 'pts', label: 'Очки' }, { id: 'price', label: 'Фэнтези-цена' }, { id: 'fp', label: 'Фэнтези-очки' },
];

export default function Players() {
  const w = useWorld();
  const [q, setQ] = useState('');
  const [pos, setPos] = useState<PosFilter>('all');
  const [role, setRole] = useState<RoleFilter>('all');
  const [sort, setSort] = useState<SortKey>('pts');

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    const out = w.players.filter((p) => {
      if (pos !== 'all' && p.position !== pos) return false;
      if (role !== 'all' && p.role !== role) return false;
      if (query && !p.nickname.toLowerCase().includes(query) && !p.name.toLowerCase().includes(query)) return false;
      return true;
    });
    const fp = (id: string) => w.totals.get(id)?.fp ?? 0;
    out.sort((a, b) => {
      if (sort === 'price') return b.fantasyPrice - a.fantasyPrice;
      if (sort === 'fp') return fp(b.id) - fp(a.id);
      const ta = w.totals.get(a.id), tb = w.totals.get(b.id);
      return (tb && tb.gp ? perGame(tb, 'pts') : 0) - (ta && ta.gp ? perGame(ta, 'pts') : 0);
    });
    return out;
  }, [w, q, pos, role, sort]);

  return (
    <>
      <header className="phead rise">
        <div>
          <div className="phead__k label">Составы и статистика</div>
          <h1 className="h1">Игроки</h1>
        </div>
      </header>

      <section className="card">
        <div className="stack" style={{ gap: 12 }}>
          <label className="field">
            <span>Поиск</span>
            <input
              className="input"
              type="search"
              placeholder="Ник или имя…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <Seg value={pos} onChange={setPos} items={POS_ITEMS} />
            <Seg value={role} onChange={setRole} items={ROLE_ITEMS} />
          </div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <span className="label">Сортировка</span>
            <Seg value={sort} onChange={setSort} items={SORT_ITEMS} />
          </div>
        </div>
      </section>

      {list.length === 0 ? (
        <Empty title="Никого не найдено" text="Попробуйте изменить запрос или фильтры." />
      ) : (
        <div className="grid g4">
          {list.map((p) => {
            const team = w.team(p.teamId);
            const tot = w.totals.get(p.id);
            return (
              <Link key={p.id} to={`/players/${p.id}`} className="card rise" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <PlayerAvatar player={p} team={team} size={64} />
                  <span className="chip">{p.position}</span>
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 className="h3">{p.nickname}</h3>
                  <div className="mute" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                </div>
                <TeamName team={team} size={26} short />
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="mono">{fmt1(p.fantasyPrice)} FC</span>
                  <span className="mono">{tot && tot.gp ? `${fmt1(perGame(tot, 'pts'))} очк/игр` : <span className="dim">—</span>}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
