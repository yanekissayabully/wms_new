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
