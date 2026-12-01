# WMS Hub — промпты для фото

> Сгенерировано скриптом `scripts/gen-image-prompts.mjs` из данных хаба. Команды и игроки вымышленные: когда появятся настоящие, перезапустите скрипт или поправьте строки.

## Как пользоваться

1. **Единый стиль:** к каждому промпту уже добавлен общий стиль. Генерируйте в одном инструменте (Magnific / Midjourney / Flux) и, по возможности, с одним seed — тогда серия будет выглядеть как одна фотосессия.
2. **Негатив** (поле negative prompt, если есть):
   ```
   text, letters, logos of real brands, watermark, signature, cartoon, 3d render look, plastic skin, extra fingers, deformed hands, blurry, oversaturated, low resolution
   ```
3. **Куда класть:** сохраняйте файлы в `public/img/<папка>/` под указанным именем (`.jpg` или `.png`) и запустите `npm run images`. Скрипт сожмёт их в WebP, уберёт оригиналы в `_source/img` и сам подключит фото игроков. Фото можно задать и вручную в админке (`/hub/admin`) — ссылкой вида `/img/players/vlk-1.webp` или кнопкой «Загрузить файл».
4. **Форматы:** логотипы — PNG 1024×1024 с прозрачным фоном; портреты — 4:5 (1024×1280); товары — 4:3 (1600×1200); обложки команд — 16:9 (1920×1080).

### Общий стиль (уже включён в промпты ниже)
```
premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

## Логотипы команд · 1:1 · `public/img/teams/<id>-logo.png`

### Чёрные Волки (Black Wolves) — `vlk-logo.png`
```
minimal sports team emblem for a basketball team called "Black Wolves", aggressive wolf head in profile, sharp geometric fur cuts, bold flat vector shapes, two colors only: ember orange and charcoal black, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

### Неон (Neon) — `neo-logo.png`
```
minimal sports team emblem for a basketball team called "Neon", electric lightning bolt forming an N, glowing tube-light feel, bold flat vector shapes, two colors only: electric cyan and deep navy black, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

### Титаны (Titans) — `ttn-logo.png`
```
minimal sports team emblem for a basketball team called "Titans", stern titan helmet, front view, heavy geometric armor plates, bold flat vector shapes, two colors only: acid lime yellow and olive black, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

### Буря (Storm) — `bur-logo.png`
```
minimal sports team emblem for a basketball team called "Storm", spiralling storm cloud with a lightning strike, bold flat vector shapes, two colors only: lavender violet and midnight indigo, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

### Легион (Legion) — `leg-logo.png`
```
minimal sports team emblem for a basketball team called "Legion", roman legion helmet with crest, angular, front view, bold flat vector shapes, two colors only: crimson red and oxblood black, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

### Сигнал (Signal) — `sgn-logo.png`
```
minimal sports team emblem for a basketball team called "Signal", radio tower emitting three signal waves, bold flat vector shapes, two colors only: emerald green and forest black, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

### Фантомы (Phantoms) — `fnt-logo.png`
```
minimal sports team emblem for a basketball team called "Phantoms", minimal phantom mask with hollow eyes, bold flat vector shapes, two colors only: bone white and graphite black, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

### Ракета (Rocket) — `rkt-logo.png`
```
minimal sports team emblem for a basketball team called "Rocket", rocket launching diagonally with a flame trail, bold flat vector shapes, two colors only: amber gold and espresso black, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters
```

## Обложки команд · 16:9 · `public/img/teams/<id>-cover.jpg`

### Чёрные Волки — `vlk-cover.jpg`
```
six basketball players of team "Black Wolves" standing in a V formation in an empty dark arena, all wearing matching ember orange jerseys with charcoal black trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Неон — `neo-cover.jpg`
```
six basketball players of team "Neon" standing in a V formation in an empty dark arena, all wearing matching electric cyan jerseys with deep navy black trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Титаны — `ttn-cover.jpg`
```
six basketball players of team "Titans" standing in a V formation in an empty dark arena, all wearing matching acid lime yellow jerseys with olive black trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Буря — `bur-cover.jpg`
```
six basketball players of team "Storm" standing in a V formation in an empty dark arena, all wearing matching lavender violet jerseys with midnight indigo trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Легион — `leg-cover.jpg`
```
six basketball players of team "Legion" standing in a V formation in an empty dark arena, all wearing matching crimson red jerseys with oxblood black trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Сигнал — `sgn-cover.jpg`
```
six basketball players of team "Signal" standing in a V formation in an empty dark arena, all wearing matching emerald green jerseys with forest black trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Фантомы — `fnt-cover.jpg`
```
six basketball players of team "Phantoms" standing in a V formation in an empty dark arena, all wearing matching bone white jerseys with graphite black trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Ракета — `rkt-cover.jpg`
```
six basketball players of team "Rocket" standing in a V formation in an empty dark arena, all wearing matching amber gold jerseys with espresso black trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

## Портреты игроков · 4:5 · `public/img/players/<id>.jpg`

У всех игроков одна схема: меняются цвет формы, номер, позиция и характер. Внешность генератор придумает сам — лица вымышленные.

### Чёрные Волки

**Кастет** · #59 · PG — `vlk-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an ember orange basketball jersey with the number 59, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in ember orange from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Фрост** · #62 · SG — `vlk-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an ember orange basketball jersey with the number 62, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in ember orange from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Бублик** · #20 · SF — `vlk-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an ember orange basketball jersey with the number 20, ball under one arm, chin up, three-quarter angle, colored accent light in ember orange from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Ракетчик** · #6 · PF — `vlk-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an ember orange basketball jersey with the number 6, arms crossed over the chest, ball at his feet, serious expression, colored accent light in ember orange from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Шторм** · #52 · C — `vlk-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an ember orange basketball jersey with the number 52, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in ember orange from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Дым** · #45 · SG — `vlk-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an ember orange basketball jersey with the number 45, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in ember orange from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Неон

**Кэп** · #21 · PG — `neo-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an electric cyan basketball jersey with the number 21, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in electric cyan from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Тень** · #29 · SG — `neo-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an electric cyan basketball jersey with the number 29, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in electric cyan from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Молот** · #93 · SF — `neo-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an electric cyan basketball jersey with the number 93, ball under one arm, chin up, three-quarter angle, colored accent light in electric cyan from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Пиксель** · #48 · PF — `neo-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an electric cyan basketball jersey with the number 48, arms crossed over the chest, ball at his feet, serious expression, colored accent light in electric cyan from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Гвоздь** · #70 · C — `neo-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an electric cyan basketball jersey with the number 70, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in electric cyan from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Барон** · #90 · SG — `neo-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an electric cyan basketball jersey with the number 90, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in electric cyan from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Титаны

**Хаски** · #29 · PG — `ttn-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an acid lime yellow basketball jersey with the number 29, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in acid lime yellow from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Гром** · #54 · SG — `ttn-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an acid lime yellow basketball jersey with the number 54, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in acid lime yellow from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Лис** · #10 · SF — `ttn-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an acid lime yellow basketball jersey with the number 10, ball under one arm, chin up, three-quarter angle, colored accent light in acid lime yellow from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Сокол** · #69 · PF — `ttn-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an acid lime yellow basketball jersey with the number 69, arms crossed over the chest, ball at his feet, serious expression, colored accent light in acid lime yellow from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Кедр** · #62 · C — `ttn-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an acid lime yellow basketball jersey with the number 62, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in acid lime yellow from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Зефир** · #37 · SG — `ttn-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an acid lime yellow basketball jersey with the number 37, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in acid lime yellow from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Буря

**Спайк** · #60 · PG — `bur-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a lavender violet basketball jersey with the number 60, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in lavender violet from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Мамба** · #27 · SG — `bur-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a lavender violet basketball jersey with the number 27, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in lavender violet from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Блиц** · #17 · SF — `bur-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a lavender violet basketball jersey with the number 17, ball under one arm, chin up, three-quarter angle, colored accent light in lavender violet from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Вольт** · #68 · PF — `bur-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a lavender violet basketball jersey with the number 68, arms crossed over the chest, ball at his feet, serious expression, colored accent light in lavender violet from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Кит** · #54 · C — `bur-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing a lavender violet basketball jersey with the number 54, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in lavender violet from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Самурай** · #22 · SG — `bur-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing a lavender violet basketball jersey with the number 22, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in lavender violet from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Легион

**Ворон** · #57 · PG — `leg-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a crimson red basketball jersey with the number 57, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in crimson red from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Дрейк** · #44 · SG — `leg-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a crimson red basketball jersey with the number 44, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in crimson red from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Шайба** · #15 · SF — `leg-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a crimson red basketball jersey with the number 15, ball under one arm, chin up, three-quarter angle, colored accent light in crimson red from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Флоу** · #49 · PF — `leg-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a crimson red basketball jersey with the number 49, arms crossed over the chest, ball at his feet, serious expression, colored accent light in crimson red from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Бизон** · #50 · C — `leg-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing a crimson red basketball jersey with the number 50, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in crimson red from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Граф** · #84 · SG — `leg-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing a crimson red basketball jersey with the number 84, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in crimson red from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Сигнал

**Кукуруза** · #92 · PG — `sgn-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an emerald green basketball jersey with the number 92, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in emerald green from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Нитро** · #9 · SG — `sgn-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an emerald green basketball jersey with the number 9, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in emerald green from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Ястреб** · #15 · SF — `sgn-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an emerald green basketball jersey with the number 15, ball under one arm, chin up, three-quarter angle, colored accent light in emerald green from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Мираж** · #71 · PF — `sgn-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an emerald green basketball jersey with the number 71, arms crossed over the chest, ball at his feet, serious expression, colored accent light in emerald green from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Пульс** · #46 · C — `sgn-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an emerald green basketball jersey with the number 46, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in emerald green from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Танк** · #27 · SG — `sgn-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an emerald green basketball jersey with the number 27, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in emerald green from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Фантомы

**Вайб** · #15 · PG — `fnt-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a bone white basketball jersey with the number 15, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in bone white from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Скаут** · #81 · SG — `fnt-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a bone white basketball jersey with the number 81, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in bone white from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Джокер** · #95 · SF — `fnt-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a bone white basketball jersey with the number 95, ball under one arm, chin up, three-quarter angle, colored accent light in bone white from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Лёд** · #18 · PF — `fnt-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing a bone white basketball jersey with the number 18, arms crossed over the chest, ball at his feet, serious expression, colored accent light in bone white from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Гамбит** · #55 · C — `fnt-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing a bone white basketball jersey with the number 55, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in bone white from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Феникс** · #53 · SG — `fnt-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing a bone white basketball jersey with the number 53, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in bone white from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Ракета

**Чили** · #92 · PG — `rkt-1.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an amber gold basketball jersey with the number 92, holding the ball on his hip, confident half-smile, looking straight into the lens, colored accent light in amber gold from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Крот** · #54 · SG — `rkt-2.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an amber gold basketball jersey with the number 54, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in amber gold from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Ранчо** · #31 · SF — `rkt-3.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an amber gold basketball jersey with the number 31, ball under one arm, chin up, three-quarter angle, colored accent light in amber gold from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Байт** · #87 · PF — `rkt-4.jpg`
```
waist-up portrait of a charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut, wearing an amber gold basketball jersey with the number 87, arms crossed over the chest, ball at his feet, serious expression, colored accent light in amber gold from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Зверь** · #68 · C — `rkt-5.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an amber gold basketball jersey with the number 68, tall, holding the ball high with both hands above his head, shot from a low angle, colored accent light in amber gold from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

**Комета** · #76 · SG — `rkt-6.jpg`
```
waist-up portrait of a athletic former professional basketball player, 30 years old, calm veteran confidence, wearing an amber gold basketball jersey with the number 76, spinning the ball on one finger, slight head tilt, intense stare, colored accent light in amber gold from the side, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

## Товары магазина · 4:3 · `public/img/store/<id>.jpg`

### Игровая джерси сезона — `jersey.jpg`
```
a premium basketball jersey on an invisible mannequin, ember-orange with black trim, number on the chest, fabric texture visible, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### VIP-проход на финал — `vip.jpg`
```
a matte black VIP pass with orange lanyard lying on dark marble, embossed lettering-free design, soft spotlight, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Мит-энд-грит с командой — `meet.jpg`
```
a basketball locker room after the game, team jerseys hanging in lockers, warm light, empty, inviting, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Билет на игровой день — `ticket.jpg`
```
a stylish physical event ticket with holographic foil strip on a dark textured surface, ember accents, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Худи WMS — `hoodie.jpg`
```
a heavyweight off-white hoodie with a small embroidered abstract zigzag emblem on the chest, folded, studio product shot, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Кепка WMS — `cap.jpg`
```
a black snapback cap with a small orange embroidered zigzag emblem, three-quarter view, product shot, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Мяч с автографами — `ball.jpg`
```
an orange basketball covered with handwritten marker autographs (illegible scribbles), on a black pedestal, dramatic spotlight, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

### Стикерпак и обои — `code.jpg`
```
a smartphone floating at an angle showing colorful sticker artwork of basketball players, glowing screen, dark background, centered product composition, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

## Розыгрыш · 16:9 · `public/img/giveaway/car.jpg`

Если модель машины держим в секрете — силуэт под покрывалом. Когда марка известна, лучше получить у дилера официальные фото и 3D-модель (GLB) и указать её в админке, в поле «3D-модель».
```
a sleek sports coupe hidden under a fitted black silk car cover in a dark studio, only the silhouette visible, single ember-orange rim light tracing the curves, reflective black floor, mysterious teaser mood, wide shot, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```

## Панорама 360° · 2:1 · `public/img/venue/pano.jpg`

Лучше использовать настоящую панораму арены (у тебя она есть). Временная сгенерированная:
```
equirectangular 360 degree panorama of an indoor basketball arena at night, center court with glossy parquet, packed stands, giant jumbotron above center court, orange and teal lighting, seamless left and right edges, photorealistic, 8k
```

## Обложка хаба и соцсетей · 1200×630 · `public/img/og-hub.jpg`
```
dramatic close-up of a basketball leaving a player's fingertips toward the hoop, arena lights blooming in the background, ember-orange and deep black palette, plenty of negative space on the left for a title, premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic
```
