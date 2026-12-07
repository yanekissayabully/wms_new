import { Link, useParams } from 'react-router';
import { useWorld } from '../api/hub';
import { NEWS_CAT, buildNewsFeed } from '../api/news';
import { I } from '../ui/icons';
import { Empty, TeamBadge, fmtDayTime, useNow } from '../ui/kit';

export default function NewsDetail() {
  const { id } = useParams();
  const w = useWorld();
  const now = useNow(60000);
  const feed = buildNewsFeed(w, now);
  const item = feed.find((n) => n.id === id);

  if (!item) {
    return (
      <div className="card">
        <Empty
          icon={I.news}
          title="Новость не найдена"
          text="Возможно, она ещё не опубликована или была удалена."
          action={<Link to="/news" className="btn btn--primary btn--sm">Ко всем новостям</Link>}
        />
      </div>
    );
  }

  const related = feed.filter((n) => n.id !== item.id).slice(0, 6);
  const teams = (item.teamIds ?? []).map((tid) => w.team(tid)).filter(Boolean);
  const paragraphs = item.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <div className="grid g-main" style={{ alignItems: 'start' }}>
      <article className="card rise" style={{ display: 'grid', gap: 20 }}>
        <div className="row row--between wrap" style={{ gap: 10 }}>
          <Link to="/news" className="whead__more"><I.back width={13} /> Все новости</Link>
          <span className="row" style={{ gap: 8 }}>
            <span className="chip chip--accent">{NEWS_CAT[item.category]}</span>
            <span className="label">{fmtDayTime(item.publishedAt)}</span>
          </span>
        </div>

        <h1 className="h2" style={{ fontSize: 'clamp(26px, 3vw, 42px)', lineHeight: 0.98 }}>{item.title}</h1>
        <p style={{ fontSize: 17, color: 'var(--text)', opacity: 0.88, lineHeight: 1.5 }}>{item.lead}</p>

        {item.imageUrl && (
          <div style={{ borderRadius: 'var(--r-sm)', overflow: 'hidden', border: '1px solid var(--line)', aspectRatio: '16 / 9', background: 'var(--bg)' }}>
            <img src={item.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        )}

        <div className="stack" style={{ gap: 14, fontSize: 15.5, lineHeight: 1.68, color: 'var(--mute)' }}>
          {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        </div>

        {(teams.length > 0 || item.link || item.matchId) && (
          <>
            <div className="divider" />
            <div className="row row--between wrap" style={{ gap: 12 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                {teams.map((t) => (
                  <Link key={t!.id} to={`/teams/${t!.id}`} className="chip" style={{ height: 32, padding: '0 12px 0 6px', gap: 8 }}>
                    <TeamBadge team={t} size={22} />
                    <span style={{ color: 'var(--text)', textTransform: 'none', fontFamily: 'var(--sans)', fontSize: 13 }}>{t!.name}</span>
                  </Link>
                ))}
              </div>
              <div className="row" style={{ gap: 8 }}>
                {item.matchId && (
                  <Link to={`/matches/${item.matchId}`} className="btn btn--primary btn--sm">
                    Страница матча <I.arrow width={14} />
                  </Link>
                )}
                {item.link && item.link !== `/matches/${item.matchId}` && (
                  <Link to={item.link} className="btn btn--primary btn--sm">
                    Перейти в раздел <I.arrow width={14} />
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </article>

      <aside className="wbox">
        <div className="whead">
          <span className="whead__t"><I.news width={15} className="accent" /> Ещё новости</span>
          <Link to="/news" className="whead__more">Все <I.arrow width={12} /></Link>
        </div>
        <div>
          {related.map((n) => (
            <Link key={n.id} to={`/news/${n.id}`} className="nrow" style={{ gridTemplateColumns: 'auto minmax(0, 1fr)' }}>
              <span className={`nrow__cat nrow__cat--${n.category}`}>{NEWS_CAT[n.category]}</span>
              <span className="nrow__title" style={{ whiteSpace: 'normal' }}>{n.title}</span>
            </Link>
          ))}
        </div>
      </aside>
    </div>
  );
}
