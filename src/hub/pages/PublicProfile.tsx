import { Link, useParams } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { I } from '../ui/icons';
import {
  Empty, TeamName, UserAvatar, fmt1, fmtInt, plural,
} from '../ui/kit';

interface Ranked {
  nickname: string;
  pickem: number;
  fantasy: number;
}

export default function PublicProfile() {
  const { nick } = useParams();
  const { state } = useHub();
  const w = useWorld();
  let raw = nick ?? '';
  try { raw = decodeURIComponent(raw); } catch { raw = nick ?? ''; }
  const wanted = raw.toLowerCase();

  const isMe = !!state.user && state.user.nickname.toLowerCase() === wanted;
  const fan = w.fans.find((f) => f.nickname.toLowerCase() === wanted);

  if (!isMe && !fan) {
    return (
      <Empty
        icon={I.user}
        title="Профиль не найден"
        text="Болельщика с таким ником нет в хабе."
        action={<Link to="/leaderboard" className="btn btn--light">К рейтингу</Link>}
      />
    );
  }

  const nickname = isMe ? state.user!.nickname : fan!.nickname;
  const avatarUrl = isMe ? state.user!.avatarUrl : fan!.avatarUrl;
  const favTeamId = isMe ? state.user!.favTeamId : fan!.favTeamId;
  const coins = isMe ? state.user!.coins : fan!.coins;
  const pickem = isMe
    ? state.ledger.filter((e) => e.type === 'pickem').reduce((a, e) => a + e.amount, 0)
    : fan!.pickem;
  const fantasy = isMe
    ? (state.fantasy?.history ?? []).reduce((a, h) => a + h.points, 0)
    : fan!.fantasy;

  const all: Ranked[] = w.fans.map((f) => ({ nickname: f.nickname, pickem: f.pickem, fantasy: f.fantasy }));
  const meIdx = all.findIndex((r) => r.nickname.toLowerCase() === nickname.toLowerCase());
  if (meIdx >= 0) all[meIdx] = { nickname, pickem, fantasy };
  else all.push({ nickname, pickem, fantasy });

  const pickemRank = 1 + all.filter((r) => r.pickem > pickem).length;
  const fantasyRank = 1 + all.filter((r) => r.fantasy > fantasy).length;
  const team = w.team(favTeamId);

  return (
    <>
      <section className="card rise" style={{
        display: 'grid', gap: 18,
        background: `linear-gradient(160deg, ${team?.color ?? '#333'}26, transparent 60%), var(--s1)`,
      }}>
        <div className="row" style={{ gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          <UserAvatar url={avatarUrl} name={nickname} size={96} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <span className="label">{isMe ? 'Мой публичный профиль' : 'Профиль болельщика'}</span>
            <h1 className="h1" style={{ fontSize: 'clamp(32px, 5vw, 64px)', overflowWrap: 'anywhere', marginTop: 4 }}>{nickname}</h1>
            <div className="row" style={{ gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <TeamName team={team} size={28} />
              {isMe && <span className="chip chip--accent">Это вы</span>}
            </div>
          </div>
          <Link to="/leaderboard" className="card__more">← К рейтингу</Link>
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="chip">Пикем · {pickemRank} {plural(pickemRank, 'место', 'места', 'мест')}</span>
          <span className="chip">Фэнтези · {fantasyRank} {plural(fantasyRank, 'место', 'места', 'мест')}</span>
        </div>
      </section>

      <div className="grid g3">
        <div className="card tile">
          <span className="label">Пикем</span>
          <span className="tile__v">{fmtInt(pickem)}<small>WMC</small></span>
          <span className="tile__s">{pickemRank} {plural(pickemRank, 'место', 'места', 'мест')} в рейтинге</span>
        </div>
        <div className="card tile">
          <span className="label">Фэнтези</span>
          <span className="tile__v">{fmt1(fantasy)}<small>очков</small></span>
          <span className="tile__s">{fantasyRank} {plural(fantasyRank, 'место', 'места', 'мест')} в рейтинге</span>
        </div>
        <div className="card tile">
          <span className="label">WMSCoin</span>
          <span className="tile__v">{fmtInt(coins)}<small>WMC</small></span>
          <span className="tile__s">Баланс болельщика</span>
        </div>
      </div>
    </>
  );
}
