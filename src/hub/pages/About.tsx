import { useEffect, useRef } from 'react';
import { Viewer } from '@photo-sphere-viewer/core';
import '@photo-sphere-viewer/core/index.css';
import { Link } from 'react-router';
import { useWorld } from '../api/hub';
import { I } from '../ui/icons';
import { PageHead, TeamName, fmtDay, plural } from '../ui/kit';

const ZONES: { label: string; yaw: number; pitch: number }[] = [
  { label: 'Площадка', yaw: 0, pitch: -0.15 },
  { label: 'Трибуны', yaw: 1.6, pitch: 0.1 },
  { label: 'VIP-ложа', yaw: 3.1, pitch: 0.05 },
  { label: 'Вход', yaw: -1.6, pitch: 0 },
];

/** A panorama link is either an equirectangular image (our viewer) or a hosted 360 tour page (iframe). */
const isImage = (url?: string) => !url || /\.(jpe?g|png|webp|avif)(\?|#|$)/i.test(url) || url.startsWith('data:image');

function Stadium() {
  const panoramaUrl = useWorld().event.panoramaUrl;
  return isImage(panoramaUrl) ? <SphereViewer panoramaUrl={panoramaUrl} /> : <TourFrame url={panoramaUrl!} />;
}

function TourFrame({ url }: { url: string }) {
  const host = (() => { try { return new URL(url).hostname; } catch { return url; } })();
  return (
    <section className="card card--flush" aria-label="360° тур по арене">
      <div style={{ position: 'relative', height: 'min(74vh, 680px)', background: '#08080a' }}>
        <iframe src={url} title="360° тур по арене" allow="fullscreen; xr-spatial-tracking; gyroscope; accelerometer" allowFullScreen
          loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
      </div>
      <div className="row wrap" style={{ padding: 14, gap: 10, justifyContent: 'space-between' }}>
        <span className="mute" style={{ fontSize: 13 }}>Тянуть — осмотреться, колесо — приблизить. Панорама: {host}</span>
        <a className="btn btn--ghost btn--sm" href={url} target="_blank" rel="noopener noreferrer"><I.external width={14} />Открыть на весь экран</a>
      </div>
    </section>
  );
}

function SphereViewer({ panoramaUrl }: { panoramaUrl?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    // Created on the next tick: React StrictMode mounts twice in dev, and an
    // immediately destroyed viewer aborts the shared image request.
    let v: Viewer | null = null;
    const t = setTimeout(() => {
      if (!ref.current) return;
      v = new Viewer({
        container: ref.current,
        panorama: panoramaUrl || '/stadium/pano-placeholder.jpg',
        navbar: ['zoom', 'fullscreen'],
        defaultZoomLvl: 30,
        touchmoveTwoFingers: true,
        mousewheelCtrlKey: true,
      });
      viewer.current = v;
    }, 0);
    return () => {
      clearTimeout(t);
      viewer.current = null;
      v?.destroy();
    };
  }, [panoramaUrl]);

  const go = (yaw: number, pitch: number) => {
    try {
      viewer.current?.animate({ yaw, pitch, zoom: 40, speed: '2rpm' });
    } catch {
      return;
    }
  };

  return (
    <section className="card card--flush" aria-label="Панорама арены">
      <div style={{ position: 'relative', height: 'min(70vh, 640px)' }}>
        <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
        {!panoramaUrl && (
          <span className="chip" style={{ position: 'absolute', top: 14, left: 14, zIndex: 2 }}>
            Панорама-заглушка — заменим на 360° арены
          </span>
        )}
      </div>
      <div className="row wrap" style={{ padding: 14, gap: 8 }}>
        {ZONES.map((z) => (
          <button key={z.label} className="btn btn--ghost btn--sm" onClick={() => go(z.yaw, z.pitch)}>
            {z.label}
          </button>
        ))}
      </div>
    </section>
  );
}

const FEATURES: { title: string; text: string }[] = [
  { title: 'Звёзды против профи', text: 'Медийные игроки и бывшие профессионалы в одном составе — шоу и уровень игры одновременно.' },
  { title: 'Четверти по 8 минут', text: 'Быстрый формат без долгих пауз: четыре четверти, динамичный темп и плотный контакт.' },
  { title: 'Шоу в перерывах', text: 'Конкурсы бросков, музыкальные сеты и призы для трибун между четвертями.' },
  { title: 'Микрофоны на игроках', text: 'Слышно подсказки, подколы и эмоции на площадке — как в лучших документалках.' },
  { title: 'Мультикамера и повторы', text: 'Каждая атака с нескольких ракурсов, мгновенные повторы на большом экране.' },
  { title: 'Голос трибун', text: 'Болельщики голосуют за MVP матча прямо в хабе — решают не только судьи.' },
];

const RULES: [string, string][] = [
  ['Время матча', '4 четверти по 8 минут чистого времени'],
  ['Фолы', '5 личных фолов — игрок покидает площадку'],
  ['Тайм-ауты', 'по 2 тайм-аута по 30 секунд на команду'],
  ['Овертайм', '5 минут до первого перевеса в счёте'],
  ['Замены', 'не ограничены, только в паузах игры'],
  ['Состав', '5 игроков на площадке, до 12 в заявке'],
];

export default function About() {
  const w = useWorld();
  const groups = w.event.format.groups;

  const sortedMatches = [...w.matches].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const days = [...new Set(sortedMatches.map((m) => fmtDay(m.startsAt)))];
  const venue = w.event.venue;
  const mapsHref = `https://yandex.ru/maps/?text=${encodeURIComponent(venue.address)}`;

  const tiles: { label: string; value: number; unit: string }[] = [
    { label: 'Команды', value: w.teams.length, unit: 'команд' },
    { label: 'Группы', value: groups.length, unit: 'группы' },
    { label: 'Матчи', value: w.matches.length, unit: 'матчей' },
    { label: 'Игровых дней', value: days.length, unit: 'дня' },
  ];

  return (
    <>
      <PageHead
        kicker={w.event.season}
        title="Об игре"
        text="Медиа-баскетбол: звёзды соцсетей и бывшие профи играют за болельщиков, а каждый матч превращается в контент. Хаб — ваш билет в этот сезон."
      />

      <Stadium />

      <section className="card">
        <div className="card__head">
          <h2 className="h3">Формат турнира</h2>
          <span className="chip chip--accent">Плей-офф</span>
        </div>
        <div className="grid g4">
          {tiles.map((t) => (
            <div key={t.label} className="tile">
              <span className="label">{t.label}</span>
              <span className="tile__v">{t.value}<small>{t.unit}</small></span>
            </div>
          ))}
        </div>
        <div className="divider" style={{ margin: '20px 0' }} />
        <div className="grid g2" style={{ gap: 20 }}>
          {groups.map((g) => (
            <div key={g}>
              <div className="label" style={{ marginBottom: 10 }}>Группа {g}</div>
              <div className="stack" style={{ gap: 8 }}>
                {w.teams.filter((t) => t.group === g).map((t) => (
                  <TeamName key={t.id} team={t} size={26} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', justifyItems: 'center', gap: 10, marginTop: 20, textAlign: 'center' }}>
          <I.arrow style={{ transform: 'rotate(90deg)', color: 'var(--dim)' }} />
          <span className="chip chip--accent">Полуфиналы A1–B2, B1–A2</span>
          <I.arrow style={{ transform: 'rotate(90deg)', color: 'var(--dim)' }} />
          <span className="chip chip--good">Финал</span>
        </div>
      </section>

      <section>
        <div className="card__head" style={{ marginBottom: 14 }}>
          <h2 className="h2">Особенности медиа-баскетбола</h2>
        </div>
        <div className="grid g3">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="card card--raised" style={{ display: 'grid', gap: 10 }}>
              <span className="num" style={{ fontSize: 40, lineHeight: 0.9, color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
              <h3 className="h3" style={{ fontSize: 18 }}>{f.title}</h3>
              <p className="mute" style={{ fontSize: 14 }}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid g-main">
        <section className="card">
          <div className="card__head"><h2 className="h3">Правила игры коротко</h2></div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Правило</th><th>Как есть</th></tr>
              </thead>
              <tbody>
                {RULES.map(([name, text]) => (
                  <tr key={name}>
                    <td style={{ fontWeight: 600 }}>{name}</td>
                    <td className="mute" style={{ whiteSpace: 'normal' }}>{text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="stack" style={{ alignContent: 'start' }}>
          <section className="card">
            <div className="card__head"><h2 className="h3">Как добраться</h2></div>
            <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
              <span className="chip" style={{ height: 40, width: 40, padding: 0, justifyContent: 'center', flex: 'none' }}>
                <I.pin width={20} />
              </span>
              <div>
                <div style={{ fontWeight: 700 }}>{venue.name}</div>
                <div className="mute" style={{ fontSize: 14 }}>{venue.city}</div>
                <div className="mute" style={{ fontSize: 14 }}>{venue.address}</div>
              </div>
            </div>
            <a href={mapsHref} target="_blank" rel="noopener" className="btn btn--ghost btn--sm" style={{ marginTop: 16 }}>
              <I.external width={14} /> Открыть в картах
            </a>
          </section>

          <section className="card">
            <div className="card__head">
              <h2 className="h3">Расписание</h2>
              <Link to="/matches" className="card__more">Всё расписание <I.arrow width={14} /></Link>
            </div>
            {days.length === 0 ? <p className="mute">Расписание появится позже.</p> : (
              <div className="stack" style={{ gap: 0 }}>
                {days.map((d, i) => {
                  const count = w.matches.filter((m) => fmtDay(m.startsAt) === d).length;
                  return (
                    <div key={d} className="row" style={{
                      justifyContent: 'space-between', padding: '10px 0',
                      borderTop: i ? '1px solid var(--line)' : 0,
                    }}>
                      <span style={{ fontWeight: 600 }}>{d}</span>
                      <span className="mono dim" style={{ fontSize: 13 }}>{count} {plural(count, 'матч', 'матча', 'матчей')}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
