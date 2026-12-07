import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useHub, useWorld } from '../api/hub';
import { I } from '../ui/icons';
import { Coins, PageHead, SignInCard, fmtDayTime, fmtInt, toast, useAction } from '../ui/kit';

export default function Checkin() {
  const { state, api } = useHub();
  const w = useWorld();
  const [params, setParams] = useSearchParams();
  const urlCode = (params.get('code') || '').trim().toUpperCase();
  const [code, setCode] = useState(urlCode);
  const [claimed, setClaimed] = useState<{ reward: number; title: string; badgeAdded: boolean } | null>(null);
  const { busy, run } = useAction();
  const autoTried = useRef(false);

  const u = state.user;
  const checkins = state.ledger.filter((e) => e.type === 'checkin');

  const submitCode = (raw: string) => {
    const clean = raw.trim().toUpperCase();
    if (!clean) { toast.err('Введите код с экрана арены'); return; }
    void run(async () => {
      const res = await api!.claimCheckin(clean);
      setClaimed(res);
      setCode('');
      if (params.has('code')) {
        params.delete('code');
        setParams(params, { replace: true });
      }
      return res;
    }, `Чек-ин засчитан! +${fmtInt(claimed?.reward ?? 500)} WMC`);
  };

  useEffect(() => {
    if (urlCode) setCode(urlCode);
  }, [urlCode]);

  useEffect(() => {
    if (!u || !urlCode || autoTried.current) return;
    autoTried.current = true;
    void run(async () => {
      const res = await api!.claimCheckin(urlCode);
      setClaimed(res);
      setCode('');
      params.delete('code');
      setParams(params, { replace: true });
    }, 'QR-чек-ин на арене засчитан!');
  }, [u?.uid, urlCode]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitCode(code);
  };

  return (
    <>
      <PageHead
        kicker="Балуан Шолак · Алматы"
        title="QR-чек-ин на арене"
        text="Сканируй QR-код на кубе или входе во Дворец спорта им. Балуана Шолака — получай +500 WMC и эксклюзивный бейдж «Был на арене»."
        right={u ? <Coins n={u.coins} /> : undefined}
      />

      {!u ? (
        <SignInCard
          title={urlCode ? `Код арены ${urlCode} готов к активации` : 'Войдите, чтобы отметить чек-ин'}
          text="Войдите через Google — и сразу заберите +500 WMC за присутствие на арене Балуан Шолак и бейдж болельщика."
        />
      ) : (
        <div className="grid g-main">
          <section className="card" style={{ display: 'grid', gap: 18, alignContent: 'start', borderTop: '2px solid var(--accent)' }}>
            {claimed ? (
              <div className="stack" style={{ gap: 12 }}>
                <span className="chip chip--good"><I.check width={13} /> Чек-ин подтверждён</span>
                <h2 className="h2">{claimed.title}</h2>
                <p className="mute">
                  На твой баланс начислено <b style={{ color: 'var(--accent)' }}>+{fmtInt(claimed.reward)} WMC</b>
                  {claimed.badgeAdded ? ' и открыт бейдж «Был на арене».' : '.'}
                </p>
                <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                  <Link className="btn btn--primary" to="/giveaway">В розыгрыш KIA K4</Link>
                  <Link className="btn btn--ghost" to="/me">В профиль</Link>
                  <button className="btn btn--ghost" onClick={() => setClaimed(null)}>Ввести другой код</button>
                </div>
              </div>
            ) : (
              <>
                <div className="stack" style={{ gap: 6 }}>
                  <span className="label">Код с экрана или QR-таблички</span>
                  <h2 className="h2">Активировать чек-ин</h2>
                  <p className="mute" style={{ maxWidth: '52ch' }}>
                    Если ты уже отсканировал QR-код камерой телефона — код подставится сам. Можно также ввести код с медийного куба вручную.
                  </p>
                </div>

                <form onSubmit={onSubmit} className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                  <input
                    className="input mono"
                    style={{ flex: '1 1 220px', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}
                    placeholder="WMS-ALMATY-01"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    maxLength={24}
                  />
                  <button className="btn btn--primary" type="submit" disabled={busy || code.trim().length < 4}>
                    {busy ? 'Проверяем…' : 'Забрать +500 WMC'}
                  </button>
                </form>

                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <span className="dim" style={{ fontSize: 12 }}>Стартовый код арены:</span>
                  <button
                    type="button"
                    className="chip"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setCode('WMS-ALMATY-01')}
                  >
                    WMS-ALMATY-01
                  </button>
                </div>
              </>
            )}
          </section>

          <aside className="stack" style={{ gap: 16 }}>
            <div className="card stack" style={{ gap: 10 }}>
              <span className="label">Локация</span>
              <h3 className="h3">{w.event.venue.name}</h3>
              <p className="mute" style={{ fontSize: 13 }}>{w.event.venue.city} · {w.event.venue.address}</p>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <span className="chip chip--accent">+500 WMC</span>
                <span className="chip">Бейдж «Был на арене»</span>
              </div>
              <Link className="btn btn--sm btn--ghost" to="/about" style={{ justifySelf: 'start', marginTop: 6 }}>
                Смотреть 360° арену →
              </Link>
            </div>

            <div className="card stack" style={{ gap: 10 }}>
              <span className="label">Твои чек-ины ({checkins.length})</span>
              {checkins.length === 0 ? (
                <p className="dim" style={{ fontSize: 13 }}>Пока нет активированных QR-кодов.</p>
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  {checkins.map((c) => (
                    <div key={c.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 10px', background: 'var(--s2)', borderRadius: 'var(--r-sm)' }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{c.title}</div>
                        <div className="dim" style={{ fontSize: 11 }}>{fmtDayTime(c.createdAt)}</div>
                      </div>
                      <b className="mono" style={{ color: 'var(--good)' }}>+{fmtInt(c.amount)}</b>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
