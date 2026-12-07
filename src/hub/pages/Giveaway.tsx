import { lazy, Suspense, useState } from 'react';
import { useHub, useWorld } from '../api/hub';
import { I } from '../ui/icons';
import { Countdown, Modal, SignInButton, fmtDayTime, fmtInt, toast, useAction, useNow } from '../ui/kit';
import { downloadStoryCard } from '../ui/shareCard';

const Car3D = lazy(() => import('../ui/Car3D').then((m) => ({ default: m.Car3D })));

const STEPS = [
  { t: 'Войдите', d: 'Через Google. Один аккаунт — один участник.' },
  { t: 'Нажмите «Участвовать»', d: 'Примите правила и подтвердите, что вам есть 18.' },
  { t: 'Смотрите эфир', d: 'Победителя определим в прямом эфире после финала.' },
];

const FAQ = [
  ['Нужно ли что-то покупать?', 'Нет. Участие бесплатное для всех авторизованных болельщиков, монеты WMC не тратятся.'],
  ['Можно увеличить шансы?', 'Нет. У всех участников ровно один билет — шансы равны.'],
  ['Как убедиться, что всё честно?', 'Заранее публикуем хеш секретного числа. После закрытия списка участников раскрываем число в эфире и объединяем его с итоговым счётом финала — любой может пересчитать победителя.'],
  ['Что с налогом?', 'Приз облагается НДФЛ по ставке 35% со стоимости выше 4 000 ₽. Порядок уплаты будет описан в официальных правилах акции.'],
];

export default function Giveaway() {
  const { state, api } = useHub();
  const w = useWorld();
  const g = w.giveaway;
  const now = useNow(1000);
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [agree, setAgree] = useState(false);
  const [adult, setAdult] = useState(false);
  const closed = now >= Date.parse(g.closesAt) && !state.demo?.unlocked;
  const entrants = g.entrants + (state.giveawayEntered ? 1 : 0);

  const enter = async () => {
    const ok = await run(async () => { await api!.enterGiveaway(); return true; }, 'Вы в розыгрыше. Удачи!');
    if (ok) setOpen(false);
  };

  return (
    <>
      <section className="card card--flush rise" style={{ position: 'relative', background: 'radial-gradient(70% 60% at 50% 70%, rgba(255,106,31,.14), transparent 70%), #08080a' }}>
        <Suspense fallback={<div style={{ height: '62vh', minHeight: 320 }} />}>
          <Car3D modelUrl={g.modelUrl} />
        </Suspense>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, padding: 'clamp(16px,2.4vw,32px)', display: 'flex', justifyContent: 'space-between', gap: 16, pointerEvents: 'none', flexWrap: 'wrap' }}>
          <div>
            <div className="label" style={{ color: 'var(--accent)' }}>Главный приз · {w.event.season}</div>
            <h1 className="h1" style={{ marginTop: 10 }}>{g.title}</h1>
            <p className="mute" style={{ marginTop: 10, maxWidth: '40ch' }}>{g.modelUrl
              ? <><b style={{ color: 'var(--text)' }}>{g.prize.name}</b> уже в студии. Покрутите её — она может стать вашей.</>
              : 'Модель держим в секрете до открытия сезона. Крутите — она уже в студии.'}</p>
          </div>
          <span className="chip" style={{ alignSelf: 'flex-start' }}><I.swap width={12} /> Потяните, чтобы покрутить</span>
        </div>
        <div style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, padding: 'clamp(14px,2vw,24px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap',
          background: 'linear-gradient(to top, rgba(8,8,10,.92), transparent)',
        }}>
          <div style={{ display: 'grid', gap: 8 }}>
            <span className="label">{closed ? 'Приём заявок закрыт' : 'До закрытия приёма'}</span>
            {!closed && <Countdown to={g.closesAt} />}
          </div>
          <div style={{ display: 'grid', gap: 10, justifyItems: 'end' }}>
            <span className="mono mute" style={{ fontSize: 13 }}><b className="num" style={{ fontSize: 22, color: 'var(--text)' }}>{fmtInt(entrants)}</b> участников</span>
            {state.giveawayEntered ? (
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="chip chip--good" style={{ height: 40, padding: '0 14px' }}><I.check width={14} /> Вы участвуете</span>
                <button
                  type="button"
                  className="btn btn--light btn--sm"
                  style={{ height: 40 }}
                  onClick={() => downloadStoryCard({
                    kicker: 'Розыгрыш автомобиля · Билет участника',
                    title: g.prize.name,
                    subtitle: 'Я в розыгрыше главного приза WMS Basketball',
                    nickname: state.user?.nickname ?? 'fan',
                    rows: [
                      { left: 'Главный приз', right: g.prize.name, accent: true },
                      { left: 'Участников', right: fmtInt(entrants) },
                      { left: 'Прямой эфир', right: fmtDayTime(g.drawAt) },
                      { left: 'Статус билета', right: 'ПОДТВЕРЖДЁН ✓', accent: true },
                    ],
                    footerNote: 'Участвуй бесплатно в WMS Hub',
                    filename: 'wms-giveaway-story.png',
                  })}
                >
                  <I.camera width={14} /> Карточка для Stories
                </button>
              </div>
            ) : !state.user ? (
              <SignInButton label="Войти и участвовать" />
            ) : (
              <button className="btn btn--primary" disabled={closed} onClick={() => setOpen(true)}>Участвовать бесплатно <I.arrow /></button>
            )}
          </div>
        </div>
      </section>

      <div className="grid g4">
        {g.prize.specs.map((s) => (
          <div key={s.label} className="card tile">
            <span className="label">{s.label}</span>
            <span className="h3" style={{ fontSize: 'clamp(20px,2vw,28px)' }}>{s.value}</span>
          </div>
        ))}
      </div>

      <div className="grid g-main" style={{ alignItems: 'start' }}>
        <section className="card">
          <div className="card__head"><h2 className="h2">Как участвовать</h2></div>
          <div className="grid g3">
            {STEPS.map((s, i) => (
              <div key={s.t} className="card card--raised" style={{ display: 'grid', gap: 10 }}>
                <span className="num" style={{ fontSize: 44, lineHeight: 0.8, color: i === 1 ? 'var(--accent)' : 'var(--dim)' }}>0{i + 1}</span>
                <b style={{ fontSize: 16 }}>{s.t}</b>
                <span className="mute" style={{ fontSize: 13.5 }}>{s.d}</span>
              </div>
            ))}
          </div>
          <div className="divider" style={{ margin: '22px 0' }} />
          <div className="stack" style={{ gap: 14 }}>
            {FAQ.map(([q, a]) => (
              <details key={q} style={{ borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600, listStyle: 'none', display: 'flex', justifyContent: 'space-between', gap: 12 }}>{q}<I.plus width={16} className="dim" /></summary>
                <p className="mute" style={{ marginTop: 8, fontSize: 14 }}>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <aside className="stack" style={{ gap: 18 }}>
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="label">Розыгрыш в эфире</span><I.play width={16} className="accent" /></div>
            <span className="h3">{fmtDayTime(g.drawAt)}</span>
            <span className="mute" style={{ fontSize: 13.5 }}>Сразу после финала. Ссылку на трансляцию пришлём всем участникам.</span>
          </div>
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="label">Проверка честности</span><I.shield width={16} className="dim" /></div>
            <p className="mute" style={{ fontSize: 13.5 }}>SHA-256 секретного числа, опубликованный до начала приёма заявок:</p>
            <button className="mono" onClick={() => { navigator.clipboard?.writeText(g.seedHash); toast.ok('Хеш скопирован'); }}
              style={{ textAlign: 'left', fontSize: 11.5, wordBreak: 'break-all', padding: 12, borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--line)', color: 'var(--mute)' }}>
              {g.seedHash}
            </button>
            <p className="dim" style={{ fontSize: 12.5 }}>Победитель = sha256(число + счёт финала) mod N по списку участников, отсортированному по ID.</p>
          </div>
        </aside>
      </div>

      <Modal open={open} onClose={() => setOpen(false)}>
        <div style={{ display: 'grid', gap: 16 }}>
          <span className="label" style={{ color: 'var(--accent)' }}>Участие в розыгрыше</span>
          <h2 className="h2">{g.title}</h2>
          <p className="mute" style={{ fontSize: 14 }}>Участие бесплатное. Победитель будет определён {fmtDayTime(g.drawAt)} в прямом эфире. Для вручения понадобится паспорт — данные аккаунта и документа должны совпадать.</p>
          <label className="row" style={{ alignItems: 'flex-start', gap: 10, fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} style={{ marginTop: 3, accentColor: 'var(--accent)' }} />
            Мне исполнилось 18 лет
          </label>
          <label className="row" style={{ alignItems: 'flex-start', gap: 10, fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ marginTop: 3, accentColor: 'var(--accent)' }} />
            <span>Принимаю <a href="#" onClick={(e) => e.preventDefault()} style={{ textDecoration: 'underline' }}>правила акции</a> и согласен на обработку персональных данных</span>
          </label>
          <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn--ghost" onClick={() => setOpen(false)}>Отмена</button>
            <button className="btn btn--primary" disabled={!agree || !adult || busy} onClick={enter}>{busy ? 'Записываем…' : 'Участвовать'}</button>
          </div>
        </div>
      </Modal>
    </>
  );
}
