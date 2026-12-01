// Generates docs/IMAGE_PROMPTS.md from the hub data, so every team, player and
// store item gets its own prompt in one consistent visual style.
// Run: node --experimental-strip-types scripts/gen-image-prompts.mjs
import { writeFileSync } from 'node:fs';

const { TEAMS, PLAYERS, buildWorld } = await import('../src/hub/api/demo-data.ts');
const world = buildWorld('pre');

const STYLE = 'premium sports campaign photography, low-key studio lighting, deep pitch-black background, warm ember-orange rim light from behind, subtle haze, cinematic contrast, shot on 85mm lens, shallow depth of field, fine film grain, editorial, high detail, photorealistic';
const NEG = 'text, letters, logos of real brands, watermark, signature, cartoon, 3d render look, plastic skin, extra fingers, deformed hands, blurry, oversaturated, low resolution';

// English cues for each fictional team (generators understand English better).
// Colour names instead of hex codes: image models read words, not #ff6a1f.
const TEAM_CUES = {
  vlk: { en: 'Black Wolves', mascot: 'aggressive wolf head in profile, sharp geometric fur cuts', color: 'ember orange', color2: 'charcoal black' },
  neo: { en: 'Neon', mascot: 'electric lightning bolt forming an N, glowing tube-light feel', color: 'electric cyan', color2: 'deep navy black' },
  ttn: { en: 'Titans', mascot: 'stern titan helmet, front view, heavy geometric armor plates', color: 'acid lime yellow', color2: 'olive black' },
  bur: { en: 'Storm', mascot: 'spiralling storm cloud with a lightning strike', color: 'lavender violet', color2: 'midnight indigo' },
  leg: { en: 'Legion', mascot: 'roman legion helmet with crest, angular, front view', color: 'crimson red', color2: 'oxblood black' },
  sgn: { en: 'Signal', mascot: 'radio tower emitting three signal waves', color: 'emerald green', color2: 'forest black' },
  fnt: { en: 'Phantoms', mascot: 'minimal phantom mask with hollow eyes', color: 'bone white', color2: 'graphite black' },
  rkt: { en: 'Rocket', mascot: 'rocket launching diagonally with a flame trail', color: 'amber gold', color2: 'espresso black' },
};
const POSE = {
  PG: 'holding the ball on his hip, confident half-smile, looking straight into the lens',
  SG: 'spinning the ball on one finger, slight head tilt, intense stare',
  SF: 'ball under one arm, chin up, three-quarter angle',
  PF: 'arms crossed over the chest, ball at his feet, serious expression',
  C: 'tall, holding the ball high with both hands above his head, shot from a low angle',
};
const STORE = {
  jersey: 'a premium basketball jersey on an invisible mannequin, ember-orange with black trim, number on the chest, fabric texture visible',
  vip: 'a matte black VIP pass with orange lanyard lying on dark marble, embossed lettering-free design, soft spotlight',
  meet: 'a basketball locker room after the game, team jerseys hanging in lockers, warm light, empty, inviting',
  ticket: 'a stylish physical event ticket with holographic foil strip on a dark textured surface, ember accents',
  hoodie: 'a heavyweight off-white hoodie with a small embroidered abstract zigzag emblem on the chest, folded, studio product shot',
  cap: 'a black snapback cap with a small orange embroidered zigzag emblem, three-quarter view, product shot',
  ball: 'an orange basketball covered with handwritten marker autographs (illegible scribbles), on a black pedestal, dramatic spotlight',
  code: 'a smartphone floating at an angle showing colorful sticker artwork of basketball players, glowing screen, dark background',
};

const lines = [];
const out = (s = '') => lines.push(s);

out('# WMS Hub — промпты для фото');
out();
out('> Сгенерировано скриптом `scripts/gen-image-prompts.mjs` из данных хаба. Команды и игроки вымышленные: когда появятся настоящие, перезапустите скрипт или поправьте строки.');
out();
out('## Как пользоваться');
out();
out('1. **Единый стиль:** к каждому промпту уже добавлен общий стиль. Генерируйте в одном инструменте (Magnific / Midjourney / Flux) и, по возможности, с одним seed — тогда серия будет выглядеть как одна фотосессия.');
out('2. **Негатив** (поле negative prompt, если есть):');
out('   ```');
out(`   ${NEG}`);
out('   ```');
out('3. **Куда класть:** сохраняйте файлы в `public/img/<папка>/` под указанным именем (`.jpg` или `.png`) и запустите `npm run images`. Скрипт сожмёт их в WebP, уберёт оригиналы в `_source/img` и сам подключит фото игроков. Фото можно задать и вручную в админке (`/hub/admin`) — ссылкой вида `/img/players/vlk-1.webp` или кнопкой «Загрузить файл».');
out('4. **Форматы:** логотипы — PNG 1024×1024 с прозрачным фоном; портреты — 4:5 (1024×1280); товары — 4:3 (1600×1200); обложки команд — 16:9 (1920×1080).');
out();
out('### Общий стиль (уже включён в промпты ниже)');
out('```');
out(STYLE);
out('```');
out();

out('## Логотипы команд · 1:1 · `public/img/teams/<id>-logo.png`');
out();
for (const t of TEAMS) {
  const c = TEAM_CUES[t.id];
  out(`### ${t.name} (${c.en}) — \`${t.id}-logo.png\``);
  out('```');
  out(`minimal sports team emblem for a basketball team called "${c.en}", ${c.mascot}, bold flat vector shapes, two colors only: ${c.color} and ${c.color2}, thick confident geometry, esports-style mascot logo, perfectly centered, symmetrical balance, transparent background, no text, no letters`);
  out('```');
  out();
}

out('## Обложки команд · 16:9 · `public/img/teams/<id>-cover.jpg`');
out();
for (const t of TEAMS) {
  const c = TEAM_CUES[t.id];
  out(`### ${t.name} — \`${t.id}-cover.jpg\``);
  out('```');
  out(`six basketball players of team "${c.en}" standing in a V formation in an empty dark arena, all wearing matching ${c.color} jerseys with ${c.color2} trim, captain in the center holding a ball, dramatic overhead spotlights, smoke on the floor, wide shot, ${STYLE}`);
  out('```');
  out();
}

out('## Портреты игроков · 4:5 · `public/img/players/<id>.jpg`');
out();
out('У всех игроков одна схема: меняются цвет формы, номер, позиция и характер. Внешность генератор придумает сам — лица вымышленные.');
out();
for (const t of TEAMS) {
  out(`### ${t.name}`);
  out();
  const c = TEAM_CUES[t.id];
  for (const p of PLAYERS.filter((x) => x.teamId === t.id)) {
    const vibe = p.role === 'pro'
      ? 'athletic former professional basketball player, 30 years old, calm veteran confidence'
      : 'charismatic media personality and content creator, mid-20s, playful but focused, stylish haircut';
    out(`**${p.nickname}** · #${p.number} · ${p.position} — \`${p.id}.jpg\``);
    out('```');
    out(`waist-up portrait of a ${vibe}, wearing a${c.color.startsWith('ember') || c.color.startsWith('amber') || c.color.startsWith('acid') || c.color.startsWith('emerald') || c.color.startsWith('electric') ? 'n' : ''} ${c.color} basketball jersey with the number ${p.number}, ${POSE[p.position]}, colored accent light in ${c.color} from the side, ${STYLE}`);
    out('```');
    out();
  }
}

out('## Товары магазина · 4:3 · `public/img/store/<id>.jpg`');
out();
for (const it of world.store) {
  out(`### ${it.title} — \`${it.id}.jpg\``);
  out('```');
  out(`${STORE[it.art.kind] ?? it.title}, centered product composition, ${STYLE}`);
  out('```');
  out();
}

out('## Розыгрыш · 16:9 · `public/img/giveaway/car.jpg`');
out();
out('Если модель машины держим в секрете — силуэт под покрывалом. Когда марка известна, лучше получить у дилера официальные фото и 3D-модель (GLB) и указать её в админке, в поле «3D-модель».');
out('```');
out(`a sleek sports coupe hidden under a fitted black silk car cover in a dark studio, only the silhouette visible, single ember-orange rim light tracing the curves, reflective black floor, mysterious teaser mood, wide shot, ${STYLE}`);
out('```');
out();

out('## Панорама 360° · 2:1 · `public/img/venue/pano.jpg`');
out();
out('Лучше использовать настоящую панораму арены (у тебя она есть). Временная сгенерированная:');
out('```');
out('equirectangular 360 degree panorama of an indoor basketball arena at night, center court with glossy parquet, packed stands, giant jumbotron above center court, orange and teal lighting, seamless left and right edges, photorealistic, 8k');
out('```');
out();

out('## Обложка хаба и соцсетей · 1200×630 · `public/img/og-hub.jpg`');
out('```');
out(`dramatic close-up of a basketball leaving a player's fingertips toward the hoop, arena lights blooming in the background, ember-orange and deep black palette, plenty of negative space on the left for a title, ${STYLE}`);
out('```');

writeFileSync(new URL('../docs/IMAGE_PROMPTS.md', import.meta.url), lines.join('\n') + '\n');
console.log(`docs/IMAGE_PROMPTS.md: ${TEAMS.length} teams, ${PLAYERS.length} players, ${world.store.length} store items`);
