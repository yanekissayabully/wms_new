import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useWorld } from '../api/hub';
import { perGame } from '../api/scoring';
import type { ID, Player, Team } from '../api/types';
import { I } from '../ui/icons';
import { PageHead, PlayerAvatar, TeamBadge, fmt1 } from '../ui/kit';

interface RadarMetrics {
  pts: number;
  reb: number;
  ast: number;
  def: number;
  fg3: number;
  fp: number;
}

const AXES: { key: keyof RadarMetrics; label: string; max: number }[] = [
  { key: 'pts', label: 'ОЧК', max: 28 },
  { key: 'reb', label: 'ПОД', max: 12 },
  { key: 'ast', label: 'ПЕР', max: 9 },
  { key: 'def', label: 'ЗАЩ', max: 4.5 },
  { key: 'fg3', label: '3-ОЧК', max: 4.5 },
  { key: 'fp', label: 'ФЭН', max: 45 },
];

function RadarChart({ a, b, colA, colB, nameA, nameB }: {
  a: RadarMetrics; b: RadarMetrics; colA: string; colB: string; nameA: string; nameB: string;
}) {
  const cx = 160, cy = 155, R = 108;
  const pt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / AXES.length;
    const r = Math.min(1, Math.max(0.08, ratio)) * R;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  };
  const poly = (m: RadarMetrics) =>
    AXES.map((ax, i) => pt(i, m[ax.key] / ax.max).join(',')).join(' ');

  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 12 }}>
      <svg viewBox="0 0 320 310" style={{ width: '100%', maxWidth: 340, overflow: 'visible' }} aria-label="Радар-чарт сравнения игроков">
        {/* Concentric hexagonal grid */}
        {[0.25, 0.5, 0.75, 1].map((lvl) => (
          <polygon
            key={lvl}
            points={AXES.map((_, i) => pt(i, lvl).join(',')).join(' ')}
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="1"
          />
        ))}
        {/* Spokes & Labels */}
        {AXES.map((ax, i) => {
          const [x, y] = pt(i, 1);
          const [lx, ly] = pt(i, 1.2);
          return (
            <g key={ax.key}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill="#9e9ea9" fontFamily="var(--mono)" fontSize="10" fontWeight="600">
                {ax.label}
              </text>
            </g>
          );
        })}
        {/* Player A polygon */}
        <polygon points={poly(a)} fill={colA} fillOpacity="0.24" stroke={colA} strokeWidth="2.2" />
        {/* Player B polygon */}
        <polygon points={poly(b)} fill={colB} fillOpacity="0.24" stroke={colB} strokeWidth="2.2" />
      </svg>

      <div className="row" style={{ gap: 18, fontSize: 12.5 }}>
        <span className="row" style={{ gap: 7 }}><i style={{ width: 10, height: 10, background: colA, display: 'inline-block' }} /> <b>{nameA}</b></span>
        <span className="row" style={{ gap: 7 }}><i style={{ width: 10, height: 10, background: colB, display: 'inline-block' }} /> <b>{nameB}</b></span>
      </div>
    </div>
  );
}

function PlayerCardSide({
  player, team, options, onSelect, align,
}: {
  player: Player; team?: Team; options: { id: ID; label: string }[]; onSelect: (id: ID) => void; align: 'left' | 'right';
}) {
  return (
    <div className="card card--raised" style={{ display: 'grid', gap: 14, borderTop: `2px solid ${team?.color ?? 'var(--accent)'}` }}>
      <select className="input" value={player.id} onChange={(e) => onSelect(e.target.value)} aria-label="Выбрать игрока">
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <div className="row" style={{ gap: 14, flexDirection: align === 'right' ? 'row-reverse' : 'row', textAlign: align }}>
        <PlayerAvatar player={player} team={team} size={74} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="row" style={{ gap: 6, justifyContent: align === 'right' ? 'flex-end' : 'flex-start' }}>
            <TeamBadge team={team} size={18} />
            <span className="label">{team?.name}</span>
          </div>
          <Link to={`/players/${player.id}`} className="h2" style={{ display: 'block', marginTop: 4 }}>{player.nickname}</Link>
          <div className="mono dim" style={{ fontSize: 12 }}>#{player.number} · {player.position} · {player.heightCm} см · {fmt1(player.fantasyPrice)} FC</div>
        </div>
      </div>
    </div>
  );
}

export default function Compare() {
  const w = useWorld();
  const [params, setParams] = useSearchParams();

  const sorted = useMemo(
    () => [...w.players].sort((a, b) => b.fantasyPrice - a.fantasyPrice),
    [w.players],
  );
  const defaultA = params.get('a') && w.player(params.get('a')) ? params.get('a')! : sorted[0]?.id ?? '';
  const defaultB = params.get('b') && w.player(params.get('b')) ? params.get('b')! : sorted[1]?.id ?? sorted[0]?.id ?? '';

  const [idA, setIdA] = useState<ID>(defaultA);
  const [idB, setIdB] = useState<ID>(defaultB);

  const pA = w.player(idA) ?? sorted[0];
  const pB = w.player(idB) ?? sorted[1] ?? sorted[0];
  const tA = w.team(pA?.teamId);
  const tB = w.team(pB?.teamId);

  const metricsOf = (pid: ID): RadarMetrics => {
    const t = w.totals.get(pid);
    if (!t || !t.gp) return { pts: 0, reb: 0, ast: 0, def: 0, fg3: 0, fp: 0 };
    return {
      pts: perGame(t, 'pts'),
      reb: perGame(t, 'reb'),
      ast: perGame(t, 'ast'),
      def: Math.round(((t.stl + t.blk) / t.gp) * 10) / 10,
      fg3: perGame(t, 'fg3'),
      fp: perGame(t, 'fp'),
    };
  };

  const mA = metricsOf(pA.id);
  const mB = metricsOf(pB.id);
  const valA = pA.fantasyPrice ? mA.fp / pA.fantasyPrice : 0;
  const valB = pB.fantasyPrice ? mB.fp / pB.fantasyPrice : 0;

  const opts = sorted.map((p) => ({
    id: p.id,
    label: `${p.nickname} (${w.team(p.teamId)?.short ?? ''} · ${p.position} · ${fmt1(p.fantasyPrice)} FC)`,
  }));

  const setPair = (a: ID, b: ID) => {
    setIdA(a);
    setIdB(b);
    setParams({ a, b }, { replace: true });
  };

  const randomize = () => {
    if (sorted.length < 2) return;
    const i = Math.floor(Math.random() * sorted.length);
    let j = Math.floor(Math.random() * sorted.length);
    if (j === i) j = (i + 1) % sorted.length;
    setPair(sorted[i].id, sorted[j].id);
  };

  const rows: { label: string; a: number; b: number; suffix?: string }[] = [
    { label: 'Очки / игра', a: mA.pts, b: mB.pts },
    { label: 'Подборы / игра', a: mA.reb, b: mB.reb },
    { label: 'Передачи / игра', a: mA.ast, b: mB.ast },
    { label: 'Защита (ПХ+БШ)', a: mA.def, b: mB.def },
    { label: '3-очковые / игра', a: mA.fg3, b: mB.fg3 },
    { label: 'Фэнтези / игра', a: mA.fp, b: mB.fp },
    { label: 'Цена в Фэнтези', a: pA.fantasyPrice, b: pB.fantasyPrice, suffix: ' FC' },
    { label: 'Выгода (ФЭН / FC)', a: Math.round(valA * 100) / 100, b: Math.round(valB * 100) / 100 },
  ];

  return (
    <>
      <PageHead
        kicker="Аналитика · Дуэль игроков"
        title={<>Сравнение <span className="accent">1 на 1</span></>}
        text="Сравните любых двух игроков лиги по ключевым показателям и фэнтези-выгоде перед сборкой состава."
        right={
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPair(idB, idA)}>
              <I.swap width={14} /> Поменять
            </button>
            <button type="button" className="btn btn--primary btn--sm" onClick={randomize}>
              <I.sparkle width={14} /> Случайная пара
            </button>
          </div>
        }
      />

      <div className="grid g2" style={{ gap: 14 }}>
        <PlayerCardSide player={pA} team={tA} options={opts} onSelect={(id) => setPair(id, idB)} align="left" />
        <PlayerCardSide player={pB} team={tB} options={opts} onSelect={(id) => setPair(idA, id)} align="right" />
      </div>

      <div className="grid g-main" style={{ alignItems: 'start' }}>
        <section className="card">
          <div className="card__head">
            <h2 className="h3">Показатели за игру</h2>
            <Link to="/fantasy" className="card__more">В фэнтези <I.arrow width={13} /></Link>
          </div>
          <div className="stack" style={{ gap: 12 }}>
            {rows.map((r) => {
              const max = Math.max(0.1, r.a, r.b);
              const winA = r.a > r.b;
              const winB = r.b > r.a;
              return (
                <div key={r.label} style={{ display: 'grid', gap: 5 }}>
                  <div className="row row--between mono" style={{ fontSize: 12.5 }}>
                    <span style={{ fontWeight: winA ? 700 : 400, color: winA ? (tA?.color ?? 'var(--text)') : 'var(--mute)' }}>
                      {fmt1(r.a)}{r.suffix ?? ''}
                    </span>
                    <span className="label">{r.label}</span>
                    <span style={{ fontWeight: winB ? 700 : 400, color: winB ? (tB?.color ?? 'var(--text)') : 'var(--mute)' }}>
                      {fmt1(r.b)}{r.suffix ?? ''}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    <div className="bar" style={{ transform: 'scaleX(-1)' }}>
                      <i style={{ width: `${(r.a / max) * 100}%`, background: tA?.color ?? 'var(--accent)' }} />
                    </div>
                    <div className="bar">
                      <i style={{ width: `${(r.b / max) * 100}%`, background: tB?.color ?? '#3de3ff' }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card" style={{ display: 'grid', gap: 16 }}>
          <div className="card__head" style={{ marginBottom: 0 }}>
            <h2 className="h3">Радар-профиль</h2>
          </div>
          <RadarChart
            a={mA}
            b={mB}
            colA={tA?.color ?? '#ff4500'}
            colB={tB?.color ?? '#3de3ff'}
            nameA={pA.nickname}
            nameB={pB.nickname}
          />
          <div className="card card--raised" style={{ padding: 12, display: 'grid', gap: 4 }}>
            <span className="label accent">Вердикт для Фэнтези</span>
            <p className="mute" style={{ fontSize: 13 }}>
              {valA === valB
                ? 'Игроки дают одинаковую отдачу на каждый фэнтези-кредит.'
                : valA > valB
                  ? <><b style={{ color: 'var(--text)' }}>{pA.nickname}</b> выгоднее по цене: приносит <b>{fmt1(valA)}</b> очк. за 1 FC против {fmt1(valB)} у {pB.nickname}.</>
                  : <><b style={{ color: 'var(--text)' }}>{pB.nickname}</b> выгоднее по цене: приносит <b>{fmt1(valB)}</b> очк. за 1 FC против {fmt1(valA)} у {pA.nickname}.</>}
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
