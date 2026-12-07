import { useState } from 'react';
import { Link } from 'react-router';
import { useWorld } from '../api/hub';
import { NEWS_CAT, buildNewsFeed, groupNewsByDay } from '../api/news';
import type { NewsCategory } from '../api/types';
import { I } from '../ui/icons';
import { Empty, PageHead, Seg, fmtDayTime, fmtTime, useNow } from '../ui/kit';

type Filter = 'all' | NewsCategory;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'announce', label: NEWS_CAT.announce },
  { id: 'match', label: NEWS_CAT.match },
  { id: 'games', label: NEWS_CAT.games },
  { id: 'teams', label: NEWS_CAT.teams },
  { id: 'store', label: NEWS_CAT.store },
];

export default function News() {
  const w = useWorld();
  const now = useNow(60000);
  const [cat, setCat] = useState<Filter>('all');

  const all = buildNewsFeed(w, now);
  const list = cat === 'all' ? all : all.filter((n) => n.category === cat);
  const featured = cat === 'all' ? (list.find((n) => n.pinned) ?? list[0]) : undefined;
  const rest = featured ? list.filter((n) => n.id !== featured.id) : list;
  const days = groupNewsByDay(rest, now);

  return (
    <>
      <PageHead
        kicker="Редакция и итоги матчей"
        title="Новости"
        text="Анонсы, итоги каждого матча, обновления пикема, фэнтези и магазина."
        right={<Seg value={cat} onChange={setCat} items={FILTERS} />}
      />

      {featured && (
        <Link to={`/news/${featured.id}`} className="nfeat rise" style={{ minHeight: 280 }}>
          {featured.imageUrl && <img className="nfeat__img" src={featured.imageUrl} alt="" />}
          <div className="nfeat__scrim" />
          <div className="nfeat__body">
            <div className="row" style={{ gap: 8 }}>
              <span className="chip chip--accent">{NEWS_CAT[featured.category]}</span>
              <span className="label">{fmtDayTime(featured.publishedAt)}</span>
            </div>
            <h2 className="h2" style={{ fontSize: 'clamp(24px, 2.8vw, 38px)' }}>{featured.title}</h2>
            <p className="mute" style={{ fontSize: 15, maxWidth: '68ch' }}>{featured.lead}</p>
          </div>
        </Link>
      )}

      {days.length === 0 ? (
        <div className="card">
          <Empty icon={I.news} title="Пока нет новостей" text="В этой категории ещё нет публикаций." />
        </div>
      ) : (
        <section className="wbox">
          {days.map((day) => (
            <div key={day.key}>
              <div className="nday__head">{day.label}</div>
              {day.items.map((n) => (
                <Link key={n.id} to={`/news/${n.id}`} className="nrow">
                  <span className={`nrow__cat nrow__cat--${n.category}`}>{NEWS_CAT[n.category]}</span>
                  <span style={{ minWidth: 0, display: 'grid', gap: 2 }}>
                    <span className="nrow__title">{n.title}</span>
                    <span className="dim" style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.lead}</span>
                  </span>
                  <span className="mono dim" style={{ fontSize: 11.5 }}>{fmtTime(n.publishedAt)}</span>
                </Link>
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
