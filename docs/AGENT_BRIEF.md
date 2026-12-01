# WMS Hub — бриф для агентов

Ты реализуешь страницы React-приложения «WMS Hub» (папка `src/hub`). Перед работой прочитай:
- `src/hub/api/types.ts` — все типы данных;
- `src/hub/api/hub.tsx` — хуки `useHub()` и `useWorld()`;
- `src/hub/api/scoring.ts` — готовые функции подсчёта (используй их, не пиши свои);
- `src/hub/ui/kit.tsx`, `src/hub/ui/match.tsx`, `src/hub/ui/icons.tsx` — готовые компоненты;
- `src/hub/pages/Dashboard.tsx` — **эталон стиля и кода**, повторяй его подход;
- `src/hub/styles/hub.css` — классы дизайн-системы.

## Жёсткие правила
1. Меняй **только файлы из своей задачи**. Не трогай `api/`, `ui/`, `styles/`, `main.tsx` и чужие страницы. Не добавляй npm-зависимости.
2. Каждая страница — `export default function Имя()` в своём файле `src/hub/pages/*.tsx`.
3. Данные:
   - `const w = useWorld()` — это `teams`, `players`, `matches`, `stats`, `rounds`, `pickem`, `store`, `giveaway`, `fans`, `event`, а также `w.team(id)`, `w.player(id)`, `w.standings` (`StandingRow[]`) и `w.totals` (`Map<playerId, PlayerTotals>`);
   - `const { state, api } = useHub()` — это `state.user` (null, если не вошёл), `state.ledger`, `state.orders`, `state.picks`, `state.fantasy`, `state.sold`, `state.giveawayEntered`, а также методы `api!.updateProfile`, `api!.setNickname`, `api!.redeem`;
   - асинхронные действия оборачивай в `const { busy, run } = useAction()` и `run(() => api!.xxx(...), 'Текст успеха')`.
4. Ссылки: `import { Link, useParams } from 'react-router'`. Пути **без** `/hub`: `/teams/vlk`, `/players/vlk-1`, `/matches/sf1`.
5. Стили: только классы из `hub.css` (`card`, `card--raised`, `card__head`, `grid g2/g3/g4/g-main`, `h1/h2/h3`, `label`, `mono`, `num`, `mute`, `dim`, `chip`, `chip--live/--good/--bad/--accent`, `btn btn--primary/--light/--ghost/--sm/--block`, `table-wrap` + `table`, `seg` через компонент `<Seg>`, `tile`, `bar`, `form-dot W/L`, `stack`, `row`, `divider`, `input`, `field`) плюс inline `style`. Не пиши новый CSS-файл.
6. Компоненты из kit: `PageHead`, `Seg`, `TeamBadge`, `TeamName`, `PlayerAvatar`, `UserAvatar`, `Coin`, `Coins`, `Countdown`, `Modal`, `SignInCard`, `SignInButton`, `Bars` (однорядный столбчатый график), `Empty`, `toast`, `useAction`, `fmtInt`, `fmt1`, `fmtDay`, `fmtTime`, `fmtDayTime`, `plural`. Из `ui/match.tsx` — `MatchCard`, `StatusChip`, `stageText`, `STAGE_LABEL`. Иконки: `I.arrow`, `I.check` и т. д. из `ui/icons.tsx`.
7. Весь текст интерфейса — по-русски, коротко и по делу. Числа — через `fmtInt`/`fmt1`.
8. Адаптивность: на ширине 390px ничего не вылезает. Таблицы оборачивай в `<div className="table-wrap">`. Сетки `g2/g3/g4` уже адаптивные.
9. Пустые состояния обязательны: например, «Статистика появится после первого матча».
10. Проверка перед коммитом:
    ```
    npx tsc --noEmit -p tsconfig.json
    npx vite build
    ```
    Обе команды должны пройти без ошибок. Потом `git add -A && git commit`.

---

## Задача `hub-matches` — файлы: `Matches.tsx`, `MatchDetail.tsx`, `Standings.tsx`

**Matches** (`/matches`):
- `PageHead` с kicker «Расписание и результаты», title «Матчи».
- Фильтр `<Seg>`: «Все», «Live», «Скоро», «Сыгранные».
- Матчи сгруппированы по дню (`fmtDay`): заголовок дня `label`, под ним `grid g2` из `MatchCard`.
- Если есть live-матч, наверху блок с `chip--live`.

**MatchDetail** (`/matches/:id`):
- Шапка-«табло»: две команды (`TeamBadge` size 72, ссылки на `/teams/:id`), счёт крупно (`num`, 64px) или время начала и `Countdown`. Ниже `StatusChip` и `stageText`.
- Если есть `score.quarters`, таблица по четвертям: Q1–Q4 и Итог.
- Бокс-скор: для каждой команды таблица игроков из `w.stats.filter(s => s.matchId === id && s.teamId === ...)`. Колонки: игрок (`PlayerAvatar` + nickname, ссылка на `/players/:id`), МИН, ОЧК, ПОД, ПЕР, ПХ, БШ, ПОТ, 3О, ФЭН (`statPoints(s, w.matches)` из scoring). Сортировка по очкам.
- Карточка «MVP матча» (`m.mvpId`): аватар, ник, команда, строка статистики.
- Матч не сыгран: превью — составы обеих команд (игроки команды из `w.players`) и сравнение команд из `w.standings` (победы, разница).
- Матч не найден: `Empty`.

**Standings** (`/standings`):
- `<Seg>`: «Группы», «Игроки», «MVP».
- «Группы»: для каждой группы таблица из `w.standings` (#, команда через `TeamName`, И, В, П, ЗАБ, ПРОП, +/−, форма — `form-dot`). После места `w.event.format.advancePerGroup` строка с классом `cut` (пунктир) и подпись «Зона плей-офф».
- «Игроки»: таблица лидеров из `w.totals` с переключателем метрики (`Seg`: Очки, Подборы, Передачи, Перехваты, Блок-шоты, Фэнтези). Значение за игру через `perGame` из scoring. Топ-20.
- «MVP»: `mvpRace(w.totals)` из scoring, топ-10 карточками.

---

## Задача `hub-teams` — файлы: `Teams.tsx`, `TeamDetail.tsx`, `Players.tsx`, `PlayerDetail.tsx`

**Teams** (`/teams`):
- `PageHead` «8 команд сезона».
- `grid g4` карточек команд: фон — `linear-gradient(160deg, ${team.color}26, transparent 60%), var(--s1)`. Внутри: `TeamBadge` size 64, название (`h2`), город и группа (`label`), девиз (`mute`), рекорд из `w.standings` (В–П), капитан (`w.player(team.captainId)`). Ссылка на `/teams/:id`.

**TeamDetail** (`/teams/:id`):
- Hero-карточка в цветах команды: большой `TeamBadge` (120), название `h1`, девиз, город, группа, место в группе и рекорд, `form-dot` последних матчей.
- Плитки (`grid g4`, класс `tile`): очков за игру, пропущено за игру, разница, побед.
- Состав: `grid g3` карточек игроков. В карточке `PlayerAvatar` 56, ник, имя, позиция, номер, роль (`media` → «Медиа», `pro` → «Профи»), фэнтези-цена (`fmt1(price)` FC), очки за игру. Ссылка на игрока.
- Матчи команды: `MatchCard` в `grid g2`.

**Players** (`/players`):
- Поиск `input` (по нику и имени), фильтры `Seg`: позиция (Все, PG, SG, SF, PF, C) и роль (Все, Медиа, Профи). Сортировка `Seg`: Очки, Фэнтези-цена, Фэнтези-очки.
- Карточки `grid g4`: `PlayerAvatar` 64, ник (`h3`), имя (`mute`), `TeamName` short, позиция, цена FC, очков за игру.

**PlayerDetail** (`/players/:id`):
- Hero: `PlayerAvatar` 140, ник `h1`, имя, команда (ссылка), номер, позиция, рост, подписчики (`followers`), роль, био.
- Плитки: ОЧК, ПОД, ПЕР — за игру; фэнтези-очки всего; MVP-награды (`w.totals.get(id)`).
- График `Bars`: фэнтези-очки по матчам (`statPoints`), подпись — соперник short.
- Таблица по матчам: соперник, дата, МИН, ОЧК, ПОД, ПЕР, ПХ, БШ, ФЭН; ссылка на матч.
- Блок «Фэнтези»: цена и кнопка «В фэнтези-состав» (ссылка на `/fantasy`).

---

## Задача `hub-store` — файлы: `Store.tsx`, `Leaderboard.tsx`, `PublicProfile.tsx`

**Store** (`/store`):
- `PageHead` kicker «Обмен WMSCoin», title «Магазин». Справа баланс (`Coins`), если пользователь вошёл.
- Фильтр `Seg` по категории: Все, Мерч, Впечатления, Билеты, Цифровое (`merch` / `experience` / `tickets` / `digital`).
- Сначала featured-товары: широкие карточки в `grid g2`, затем остальные в `grid g4`.
- Карточка товара:
  - «арт» — блок 4:3 с фоном `radial-gradient(circle at 30% 30%, ${art.color}55, transparent 60%), var(--s2)` и крупной иконкой или эмодзи по `art.kind` (`jersey` 👕, `ticket` 🎟️, `cap` 🧢, `ball` 🏀, `hoodie` 🧥, `vip` ⭐, `meet` 🤝, `code` ✨) размером 64px по центру;
  - название, подзаголовок, цена (`Coins`);
  - остаток: `stock - (state.sold[id] ?? 0)` и полоса `bar`; «Осталось N»;
  - тип выдачи (`pickup` — «Выдача на арене», `shipping` — «Доставка», `digital` — «Цифровой код»).
- Кнопка «Обменять»:
  - пользователь не вошёл — `SignInButton`;
  - не хватает монет — кнопка disabled и текст «Не хватает N WMC»;
  - иначе открывает `Modal`: товар, цена, баланс после покупки. Для `shipping` поля ФИО, телефон, адрес (`input`) и чекбокс согласия на обработку персональных данных. Подтверждение — `run(() => api!.redeem(item.id, delivery), 'Заказ оформлен')`, затем закрыть модалку.
- Внизу блок «Мои заказы» из `state.orders`: название, цена, дата, статус чипом (`new` — «Новый», `confirmed` — «Подтверждён», `ready` — «Готов к выдаче», `shipped` — «Отправлен», `done` — «Получен», `cancelled` — «Отменён»).
- Пояснение мелким текстом: «WMC нельзя купить или вывести — только заработать в пикеме, фэнтези и активностях».

**Leaderboard** (`/leaderboard`):
- `Seg`: «Общий», «Пикем», «Фэнтези».
- Данные — `w.fans`. Если пользователь вошёл, добавь его строкой: `nickname`, `pickem` = сумма `state.ledger` с `type === 'pickem'`, `fantasy` = сумма `state.fantasy?.history` points. «Общий» = `pickem + fantasy`.
- Топ-3 подиумом (3 карточки, первая выше и с `var(--accent)`), остальные таблицей. Строку пользователя подсветить (`background: rgba(255,106,31,.08)`). Ник — ссылка на `/u/:nick`.

**PublicProfile** (`/u/:nick`):
- Ищи в `w.fans` по `nickname`; если это ник текущего пользователя — бери `state.user`.
- Hero: `UserAvatar` 96, ник `h1`, любимая команда (`TeamName`), места в рейтингах пикема и фэнтези.
- Плитки: пикем, фэнтези, WMC.
- Не найден: `Empty`.

---

## Задача `hub-profile` — файл: `Profile.tsx`

**Profile** (`/me`):
- Не вошёл: `SignInCard` с заголовком «Личный кабинет» и текстом про +500 WMC.
- Вошёл, сетка `g-main`:
  - **Левая колонка — карточка профиля:**
    - `UserAvatar` 112 и кнопка «Сменить фото» (скрытый `input type=file accept="image/*"`). Файл читается через `FileReader`, рисуется на canvas с центр-кропом в квадрат 256×256, затем `canvas.toDataURL('image/jpeg', .85)` уходит в `api!.updateProfile({ avatarUrl })`. Файлы больше 5 МБ отклонять тостом;
    - ник с кнопкой «Изменить» → инлайн-поле и `api!.setNickname`. Подсказка «3–20 символов, раз в 30 дней»;
    - био: `textarea` с счётчиком `n/160` и кнопкой «Сохранить» → `updateProfile({ bio })`;
    - любимая команда: сетка кнопок `TeamBadge` (8 команд), выбранная обведена `outline: 2px solid var(--accent)` → `updateProfile({ favTeamId })`;
    - ссылка «Публичный профиль» → `/u/:nick`;
    - баннер «+100 WMC за заполненный профиль», пока нет аватара или био;
    - кнопка «Выйти» → `api!.signOut()`.
  - **Правая колонка:**
    - карточка баланса: `Coins size="lg"`, всего заработано и потрачено (из `state.ledger`);
    - «История монет»: список `state.ledger` (дата `fmtDayTime`, `title`, сумма зелёным `+N` или обычным `−N`);
    - «Мои заказы» из `state.orders`, со статусами как в задаче `hub-store`;
    - «Ачивки»: бейджи из `state.user.badges`, например `early` → «Ранний болельщик». Плюс неактивные будущие: «Первый прогноз», «Идеальная группа», «Был на арене».

---

## Задача `hub-about` — файл: `About.tsx`

**About** (`/about`) — всё об ивенте.
- `PageHead`: kicker `w.event.season`, title «Об игре», текст про медиа-баскетбол.
- **360° стадиона** — первая большая карточка (`card card--flush`, высота `min(70vh, 640px)`):
  - библиотека `@photo-sphere-viewer/core` (уже установлена). Импорт: `import { Viewer } from '@photo-sphere-viewer/core'; import '@photo-sphere-viewer/core/index.css';`;
  - создавай `new Viewer({ container: ref.current, panorama: '/stadium/pano-placeholder.jpg', navbar: ['zoom', 'fullscreen'], defaultZoomLvl: 30, touchmoveTwoFingers: true, mousewheelCtrlKey: true })` в `useEffect`, в cleanup вызывай `viewer.destroy()`;
  - сверху поверх карточки — плашка `chip` «Панорама-заглушка — заменим на 360° арены»;
  - под вьюером ряд кнопок-зон (`btn btn--ghost btn--sm`): «Площадка» (yaw 0, pitch −0.15), «Трибуны» (yaw 1.6, pitch 0.1), «VIP-ложа» (yaw 3.1, pitch 0.05), «Вход» (yaw −1.6, pitch 0). Клик → `viewer.animate({ yaw, pitch, zoom: 40, speed: '2rpm' })`.
- **Формат турнира**: `grid g4` плиток (`tile`): «8 команд», «2 группы», «16 матчей», «3 игровых дня». Ниже схема: две группы (команды из `w.teams` с `TeamBadge`) → «Полуфиналы A1–B2, B1–A2» → «Финал».
- **Особенности медиа-баскетбола**: `grid g3` карточек (`card card--raised`, номер `01..06` крупно `num` + заголовок `h3` + текст `mute`). Пункты: «Звёзды против профи», «Четверти по 8 минут», «Шоу в перерывах», «Микрофоны на игроках», «Мультикамера и повторы», «Голос трибун» (болельщики голосуют за MVP в хабе).
- **Правила игры коротко**: таблица (`table`) из 6 строк: время матча, фолы, тайм-ауты, овертайм, замены, состав.
- **Как добраться**: карточка с `w.event.venue` (название, город, адрес), иконка `I.pin`, кнопка «Открыть в картах» (`href="https://yandex.ru/maps/?text=" + encodeURIComponent(address)`, `target="_blank" rel="noopener"`).
- **Расписание**: список игровых дней (уникальные `fmtDay(m.startsAt)` из `w.matches`) и число матчей в каждом. Ссылка «Всё расписание» → `/matches`.

---

## Задача `hub-seed` — файл: `scripts/seed-firestore.mjs` (новый)

Node-скрипт, который заливает демо-мир в Firestore для первого запуска Firebase-режима.
- Запуск: `node --experimental-strip-types scripts/seed-firestore.mjs --phase pre` (переменная `GOOGLE_APPLICATION_CREDENTIALS` указывает на ключ сервисного аккаунта).
- Использует `firebase-admin` (**не добавляй** в корневой package.json — пользователь поставит сам; в начале файла комментарий `// npm i -D firebase-admin`).
- Данные берёт из `src/hub/api/demo-data.ts`: импортируй через `tsx` или скомпилируй через `esbuild` (`npx esbuild src/hub/api/demo-data.ts --bundle --format=esm --platform=node --outfile=.seed/demo-data.mjs`, затем `await import`). Используй вариант с esbuild через `child_process.execSync`.
- Пишет коллекции из `docs/HUB_SPEC.md` §11 для `eventId = 'wms-basketball-s01'`: `events/{id}`, `teams`, `players`, `matches`, `matchStats` (id = `${matchId}_${playerId}`), `fantasyRounds`, `pickemStages`, `storeItems` (+ `active: true`, `sold: 0`), `giveaways`. Каждому документу (кроме `events` и `storeItems`) добавляй `eventId`.
- **Даты** (`startsAt`, `locksAt`, `opensAt`, `closesAt`, `drawAt`) превращай в `Timestamp.fromDate(new Date(iso))`: на них опираются правила безопасности.
- Пишет пачками `db.batch()` не больше 400 операций, логирует количество по коллекциям.
- Флаг `--dry` печатает, что было бы записано, без записи.
- Не трогает `users`, `ledger`, `orders`.

---

# Админка (`/admin`)

Вкладки лежат в `src/hub/pages/admin/*.tsx`, каждая — `export default function Admin<Имя>()`. **Эталон — `src/hub/pages/admin/Teams.tsx`**: повторяй его устройство (список `AdminList` + модалка `EditModal` + поля из `ui/admin.tsx`). Импорты из `../../api/...` и `../../ui/...`.

Набор из `src/hub/ui/admin.tsx`:
- `useAdmin()` → `{ admin, busy, save(col, doc, okText) → Promise<boolean>, remove(col, id, title) → Promise<boolean>, run }`. Коллекции: `'event' | 'teams' | 'players' | 'matches' | 'stats' | 'rounds' | 'pickem' | 'store' | 'giveaway'`. Строки статистики сохраняются через `save('stats', statLine)`: ключ — пара `matchId` + `playerId`.
- `admin.orders()`, `admin.setOrderStatus(id, status)`, `admin.runJob('settlePickem' | 'scoreRound', id)` → строка-результат (оборачивай в `run(() => …, текст)`).
- Поля: `TextField`, `TextArea`, `NumberField`, `SelectField`, `DateTimeField` (работает с ISO-строками), `ColorField`, `CheckField`, `ImageField` (ссылка или загрузка файла; задай `aspect` и `maxSide`), а также `FormGrid`, `EditModal` (проп `wide` для широких форм), `AdminList` (`columns: { label, render, align? }[]`), `AdminSection`, `slugify`.
- Данные читаются через `useWorld()`, как на обычных страницах. После `save` мир обновится сам.
- Перед сохранением проверяй обязательные поля; если не заполнено, вызывай `toast.err('…')` из `ui/kit`.

## Задача `admin-players` — файл `src/hub/pages/admin/Players.tsx`
- `AdminSection` «Игроки · N» с кнопкой «+ Игрок».
- Над списком фильтр по команде: чипы как в `Fantasy.tsx` (`chip` / `chip--accent` с `TeamBadge` size 18).
- Колонки: `PlayerAvatar` 30 + ник, имя (`mute`), команда (`TeamName` short size 22), позиция, номер, роль (Медиа/Профи), цена FC (`fmt1`), фото (`chip--good` «фото» или «—»).
- Модалка: ник, имя, команда (`SelectField` из `w.teams`), номер (0–99), позиция (PG/SG/SF/PF/C), роль (`media` — «Медиа», `pro` — «Профи»), рост, подписчики (текст «1.2M»), фэнтези-цена (`step` 0.5, 4–14), био (`TextArea` max 200), фото (`ImageField aspect="4 / 5" maxSide={900}`).
- id нового игрока: `${teamId}-${slugify(nickname)}`. Удаление — кнопкой в модалке.

## Задача `admin-matches` — файл `src/hub/pages/admin/Matches.tsx`
- Список матчей по `startsAt`. Колонки: стадия (`stageText` из `ui/match`), хозяева и гости (`TeamName` short), время (`fmtDayTime`), статус (`StatusChip`), счёт.
- Кнопка «+ Матч» (id `m-${Date.now()}`).
- Модалка `wide`:
  - стадия (`group` / `semi` / `third` / `final`), группа (если `group`), тур (число), хозяева и гости (`SelectField` по `w.teams`, плюс вариант «Определится» = пустая строка → сохраняй `null`), начало (`DateTimeField`), статус (Запланирован / Live / Завершён), `liveClock` (если live);
  - счёт: два `NumberField`; четверти — 4 строки по два `NumberField`; кнопка «Сумма по четвертям → счёт»;
  - MVP (`SelectField` из игроков обеих команд).
- В той же модалке блок «Статистика игроков»: для каждой из двух команд таблица игроков её состава с `<input className="input mono" type="number">` (ширина 64px) по колонкам МИН, ОЧК, ПОД, ПЕР, ПХ, БШ, ПОТ, 3О. Начальные значения — из `w.stats` для этого матча.
- При сохранении модалки сначала `save('matches', match)`, затем для каждого игрока с ненулевой статистикой `save('stats', { matchId, playerId, teamId, min, pts, reb, ast, stl, blk, tov, fg3 }, '')`. Тост «Матч и статистика сохранены» один раз в конце (передавай `okText` только в последний вызов).
- Подсказка под счётом: «Очки игроков в сумме: N», чтобы сверять с итоговым счётом.

## Задача `admin-games` — файл `src/hub/pages/admin/Games.tsx`
Три секции (`AdminSection`):
1. **Пикем** — карточка на каждую стадию из `w.pickem`:
   - заголовок, статус-чип («Подсчитан» `chip--good` / «Ждёт результатов»), поля «Открытие» и «Закрытие» (`DateTimeField`), бонус за идеальный прогноз;
   - для каждого вопроса: награда (`NumberField`) и выбор правильного ответа — `chip`-кнопки, выбранные `chip--accent`, ровно `q.picks` штук. Варианты: `groupTeams` — команды группы `q.group`; `semiPair` — две команды матча `q.matchId`; `playoffTeams` — команды полуфиналов; `playoffPlayers` — игроки команд полуфиналов.
   - Кнопки: «Сохранить» → `save('pickem', stage)` с `results`; «Подсчитать и начислить» → `run(() => admin.runJob('settlePickem', id), …)`, активна, когда у всех вопросов выбрано нужное число ответов и стадия ещё не подсчитана.
2. **Туры фэнтези** — `AdminList` по `w.rounds`: название, дедлайн (`fmtDayTime`), матчей в туре, статус («Подсчитан» / «—»). Модалка: название, дедлайн, кнопка «Подсчитать тур» → `admin.runJob('scoreRound', id)`.
3. **Розыгрыш** — форма `w.giveaway`:
   - название, приз (`prize.name`), стоимость в ₽ (`prize.valueRub`), закрытие приёма, дата розыгрыша, хеш сида (`seedHash`), число участников, ссылка на 3D-модель (`modelUrl`, подсказка «GLB-файл, например /models/car.glb»), картинка (`ImageField aspect="16 / 9"`);
   - список характеристик `prize.specs`: строки «название / значение» с кнопкой удаления и «+ Характеристика»;
   - «Сохранить» → `save('giveaway', giveaway)`.

## Задача `admin-store` — файл `src/hub/pages/admin/Store.tsx`
1. **Товары** — `AdminList`:
   - колонки: картинка (40×30, `imageUrl` или эмодзи по `art.kind`, как в `pages/Store.tsx`), название, категория, цена (`Coins` size sm), остаток `stock − state.sold[id]`, лимит, активен ли;
   - модалка: название, подзаголовок, категория (`merch` / `experience` / `tickets` / `digital` с русскими подписями), цена WMC, остаток, лимит на человека, тип выдачи (`pickup` / `shipping` / `digital`), иконка-заглушка `art.kind`, цвет `art.color`, «Рекомендуем» (`featured`), «Показывать в магазине» (`active`, по умолчанию true), фото (`ImageField aspect="4 / 3" maxSide={1200}`);
   - id нового товара: `slugify(title)`.
2. **Заказы**:
   - список из `admin.orders()`: загружай в `useEffect`, перезагружай после смены статуса;
   - колонки: дата, покупатель (`nickname`), товар, цена, доставка (ФИО, телефон, адрес — мелко `dim`), статус (`SelectField` или `select.input`; при смене → `run(() => admin.setOrderStatus(id, status), 'Статус обновлён')`);
   - отмена (`cancelled`) возвращает монеты — напиши это подсказкой под заголовком.
