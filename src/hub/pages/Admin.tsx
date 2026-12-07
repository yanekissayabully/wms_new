import { lazy, Suspense, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useHub } from '../api/hub';
import { I } from '../ui/icons';
import { Empty, PageHead, Seg, SignInButton } from '../ui/kit';

const TABS = [
  { id: 'overview', label: 'Обзор', C: lazy(() => import('./admin/Overview')) },
  { id: 'news', label: 'Новости', C: lazy(() => import('./admin/News')) },
  { id: 'teams', label: 'Команды', C: lazy(() => import('./admin/Teams')) },
  { id: 'players', label: 'Игроки', C: lazy(() => import('./admin/Players')) },
  { id: 'matches', label: 'Матчи и статистика', C: lazy(() => import('./admin/Matches')) },
  { id: 'games', label: 'Пикем · фэнтези · розыгрыш', C: lazy(() => import('./admin/Games')) },
  { id: 'store', label: 'Магазин и заказы', C: lazy(() => import('./admin/Store')) },
] as const;
type TabId = (typeof TABS)[number]['id'];

export default function Admin() {
  const { state, api } = useHub();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'overview') as TabId;

  let body: ReactNode;
  if (!state.user) {
    body = <Empty icon={I.lock} title="Нужен вход" text="Админка доступна администраторам." action={<SignInButton />} />;
  } else if (state.user.role !== 'admin' || !api?.admin) {
    body = (
      <Empty icon={I.lock} title="Нет доступа" text={api?.mode === 'demo'
        ? 'В демо включите «Открыть всё» на жёлтой полосе вверху — вы станете администратором.'
        : 'Попросите владельца проекта выдать вашему аккаунту роль администратора.'} />
    );
  } else {
    const T = TABS.find((t) => t.id === tab)!.C;
    body = (
      <>
        <div style={{ position: 'sticky', top: 'calc(var(--top) + 8px)', zIndex: 20 }}>
          <Seg value={tab} onChange={(v) => setParams({ tab: v })} items={TABS.map((t) => ({ id: t.id, label: t.label }))} />
        </div>
        <Suspense fallback={<p className="mute">Загрузка…</p>}><T /></Suspense>
      </>
    );
  }

  return (
    <>
      <PageHead kicker={api?.mode === 'demo' ? 'Управление · демо-режим' : 'Управление'} title="Админка"
        text={api?.mode === 'demo'
          ? 'Здесь можно редактировать всё: команды, игроков, матчи, статистику, пикем, фэнтези, магазин и розыгрыш. В демо правки хранятся в этом браузере.'
          : 'Правки сразу уходят в базу и видны всем болельщикам.'} />
      {body}
    </>
  );
}
