import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { I } from '../ui/icons';
import {
  Empty, PageHead, Seg, UserAvatar, fmt1, fmtInt,
} from '../ui/kit';

type Board = 'overall' | 'pickem' | 'fantasy';

const BOARDS: { id: Board; label: string }[] = [
  { id: 'overall', label: 'Общий' },
  { id: 'pickem', label: 'Пикем' },
  { id: 'fantasy', label: 'Фэнтези' },
];

interface Row {
  uid: string;
  nickname: string;
  avatarUrl?: string;
  favTeamId?: string;
  pickem: number;
  fantasy: number;
  overall: number;
  isMe: boolean;
}

const METRIC_LABEL: Record<Board, string> = {
  overall: 'Всего WMC',
  pickem: 'Пикем',
  fantasy: 'Фэнтези',
};

const METRIC_UNIT: Record<Board, string> = {
  overall: 'WMC',
  pickem: 'WMC',
  fantasy: 'очк.',
};

const profileUrl = (nickname: string) => `/u/${encodeURIComponent(nickname)}`;

export default function Leaderboard() {
  const { state } = useHub();
  const w = useWorld();
  const [board, setBoard] = useState<Board>('overall');

  const rows = useMemo<Row[]>(() => {
    const base: Row[] = w.fans.map((f) => ({
      uid: f.uid,
      nickname: f.nickname,
      avatarUrl: f.avatarUrl,
      favTeamId: f.favTeamId,
      pickem: f.pickem,
      fantasy: f.fantasy,
      overall: f.pickem + f.fantasy,
      isMe: false,
    }));
    const u = state.user;
    if (u) {
      const pickem = state.ledger.filter((e) => e.type === 'pickem').reduce((a, e) => a + e.amount, 0);
      const fantasy = (state.fantasy?.history ?? []).reduce((a, h) => a + h.points, 0);
      const me: Row = {
        uid: u.uid,
        nickname: u.nickname,
        avatarUrl: u.avatarUrl,
        favTeamId: u.favTeamId,
        pickem,
        fantasy,
        overall: pickem + fantasy,
        isMe: true,
      };
      const idx = base.findIndex((r) => r.uid === u.uid || r.nickname.toLowerCase() === u.nickname.toLowerCase());
      if (idx >= 0) base[idx] = me;
      else base.push(me);
    }
    return base.sort((a, b) => b[board] - a[board] || a.nickname.localeCompare(b.nickname));
  }, [w.fans, state.user, state.ledger, state.fantasy, board]);

  const format = board === 'fantasy' ? fmt1 : fmtInt;
  const top = rows.slice(0, 3);
  const tail = rows.slice(3);

  return (
    <>
      <PageHead
        kicker="Болельщики сезона"
        title="Лидеры"
        text="Очки пикема и фэнтези всех участников. WMC начисляются за точные прогнозы и сильные составы."
      />

      <Seg value={board} onChange={setBoard} items={BOARDS} />

      {rows.length === 0 ? (
        <Empty icon={I.trophy} title="Рейтинг пока пуст" text="Здесь появятся болельщики после первых результатов." />
      ) : (
        <>
          <div className="grid g3" style={{ alignItems: 'end' }}>
            {top.map((r, i) => (
              <Link
                key={r.uid}
                to={profileUrl(r.nickname)}
                className="card"
                style={{
                  display: 'grid', gap: 10, justifyItems: 'center', textAlign: 'center',
                  borderColor: i === 0 ? 'var(--accent)' : undefined,
                  background: i === 0
                    ? 'linear-gradient(160deg, rgba(255,106,31,.16), transparent 60%), var(--s1)'
                    : r.isMe ? 'rgba(255,106,31,.08)' : undefined,
                  paddingTop: i === 0 ? 30 : 22,
                }}
              >
                <span className="num" style={{ fontSize: i === 0 ? 44 : 34, lineHeight: 1, color: i === 0 ? 'var(--accent)' : 'var(--dim)' }}>{i + 1}</span>
                <UserAvatar url={r.avatarUrl} name={r.nickname} size={i === 0 ? 76 : 60} />
                <div style={{ minWidth: 0, maxWidth: '100%' }}>
                  <b style={{ display: 'block', fontSize: i === 0 ? 18 : 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.nickname}
                  </b>
                  <span className="dim" style={{ fontSize: 12.5 }}>{w.team(r.favTeamId)?.name ?? 'Без команды'}</span>
                </div>
                <div style={{ display: 'grid', gap: 2 }}>
                  <span className="num" style={{ fontSize: i === 0 ? 36 : 30, lineHeight: 0.9 }}>{format(r[board])}</span>
                  <span className="label">{METRIC_UNIT[board]}</span>
                </div>
                {r.isMe && <span className="chip chip--accent">Вы</span>}
              </Link>
            ))}
          </div>

          {tail.length > 0 && (
            <section className="card">
              <div className="card__head">
                <h2 className="h3">{METRIC_LABEL[board]}</h2>
                <span className="label">{fmtInt(rows.length)} участников</span>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th className="c">#</th>
                      <th>Болельщик</th>
                      <th>Команда</th>
                      <th className="r">{METRIC_LABEL[board]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tail.map((r, i) => (
                      <tr key={r.uid} style={r.isMe ? { background: 'rgba(255,106,31,.08)' } : undefined}>
                        <td className="c mono dim">{i + 4}</td>
                        <td>
                          <Link to={profileUrl(r.nickname)} className="row" style={{ gap: 10 }}>
                            <UserAvatar url={r.avatarUrl} name={r.nickname} size={30} />
                            <span style={{ fontWeight: 600 }}>{r.nickname}</span>
                            {r.isMe && <span className="chip chip--accent">Вы</span>}
                          </Link>
                        </td>
                        <td className="mute">{w.team(r.favTeamId)?.name ?? '—'}</td>
                        <td className="r mono" style={{ fontWeight: 700 }}>{format(r[board])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
