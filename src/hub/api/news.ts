// Unified news feed: combines editorial articles from `world.news`
// with automatic match recaps generated from finished matches.
import type { World } from './adapter';
import type { NewsCategory, NewsItem } from './types';

export const NEWS_CAT: Record<NewsCategory, string> = {
  announce: 'Анонс',
  match: 'Матч',
  teams: 'Команды',
  games: 'Игры',
  store: 'Магазин',
};

export type FeedItem = NewsItem & { auto?: boolean };

/** Build the complete sorted news feed (newest first, future-dated hidden). */
export function buildNewsFeed(w: World, now = Date.now()): FeedItem[] {
  const team = (id?: string | null) => w.teams.find((t) => t.id === id);
  const player = (id?: string | null) => w.players.find((p) => p.id === id);

  const editorial: FeedItem[] = (w.news ?? []).filter((n) => Date.parse(n.publishedAt) <= now);
  const coveredMatches = new Set(editorial.map((n) => n.matchId).filter(Boolean));

  const recaps: FeedItem[] = w.matches
    .filter((m) => m.status === 'final' && m.score && m.homeId && m.awayId && !coveredMatches.has(m.id))
    .map((m) => {
      const h = team(m.homeId);
      const a = team(m.awayId);
      const hs = m.score!.home;
      const as = m.score!.away;
      const win = hs > as ? h : a;
      const lose = hs > as ? a : h;
      const wScore = Math.max(hs, as);
      const lScore = Math.min(hs, as);
      const mvp = player(m.mvpId);
      const mvpStat = w.stats.find((s) => s.matchId === m.id && s.playerId === m.mvpId);
      const stageLabel = m.stage === 'group' ? `Группа ${m.group}, тур ${m.round}`
        : m.stage === 'semi' ? 'Полуфинал'
        : m.stage === 'third' ? 'Матч за 3-е место'
        : 'Финал';
      const publishedAt = new Date(Date.parse(m.startsAt) + 95 * 60000).toISOString();
      const lead = mvp && mvpStat
        ? `${stageLabel}. MVP матча — ${mvp.nickname} (${mvpStat.pts} очк., ${mvpStat.reb} подб., ${mvpStat.ast} пер.).`
        : `${stageLabel}. Итоговый счёт ${hs}:${as}.`;
      const body = [
        `${win?.name ?? 'Победитель'} обыграли ${lose?.name ?? 'соперника'} со счётом ${wScore}:${lScore} в рамках этапа «${stageLabel}».`,
        mvp && mvpStat
          ? `Лучшим игроком встречи признан ${mvp.nickname} (#${mvp.number}, ${team(mvp.teamId)?.name ?? ''}): ${mvpStat.pts} очков, ${mvpStat.reb} подборов и ${mvpStat.ast} передач за ${mvpStat.min} минут.`
          : '',
        'Полный бокс-скор, статистика по четвертям и фэнтези-очки доступны на странице матча.',
      ].filter(Boolean).join('\n\n');

      return {
        id: `recap-${m.id}`,
        title: `${win?.name ?? 'Команда'} обыграли ${lose?.name ?? 'соперника'} (${wScore}:${lScore})`,
        lead,
        body,
        category: 'match',
        publishedAt,
        imageUrl: win?.coverUrl,
        teamIds: [m.homeId!, m.awayId!],
        matchId: m.id,
        link: `/matches/${m.id}`,
        auto: true,
      };
    });

  return [...editorial, ...recaps].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/** Group news by calendar day ("Сегодня", "Вчера", "2 декабря"), like HLTV. */
export function groupNewsByDay(items: FeedItem[], now = Date.now()): { key: string; label: string; items: FeedItem[] }[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const t0 = today.getTime();
  const map = new Map<string, { key: string; label: string; items: FeedItem[] }>();

  for (const item of items) {
    const d = new Date(item.publishedAt);
    const day = new Date(d);
    day.setHours(0, 0, 0, 0);
    const diffDays = Math.round((t0 - day.getTime()) / 86400000);
    const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
    const label = diffDays === 0 ? 'Сегодня' : diffDays === 1 ? 'Вчера' : `${day.getDate()} ${MONTHS[day.getMonth()]}`;
    const bucket = map.get(key) ?? { key, label, items: [] };
    bucket.items.push(item);
    map.set(key, bucket);
  }
  return [...map.values()];
}
