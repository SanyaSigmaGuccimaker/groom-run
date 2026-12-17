// Автотест проходимости: симулирует физику героя, проверяет ряды препятствий и окно между машинами.
// Запуск: node scripts/test-track.mjs
import { readFileSync } from 'node:fs';

const worldSrc = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
const num = (key) => Number(worldSrc.match(new RegExp(`${key}:\\s*([\\d.]+)`))[1]);
const numList = (key) => worldSrc.match(new RegExp(`${key}:\\s*\\[([^\\]]+)\\]`))[1].split(',').map((v) => Number(v.trim()));
const WORLD = {
  laneLimit: num('laneLimit'),
  jumpVelocity: num('jumpVelocity'),
  gravity: num('gravity'),
  baseSpeed: num('baseSpeed'),
  endX: num('endX'),
  hallEnd: num('hallEnd'),
  kitchenEnd: num('kitchenEnd'),
  crossings: numList('crossings'),
  carSpeed: num('carSpeed'),
  carWrap: num('carWrap'),
  carStagger: num('carStagger'),
};

// Извлекаем ряды препятствий из src/main.js тем же алгоритмом, что в игре
const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const m = src.match(/let ox = 26;[\s\S]*?oi\+\+;\n  \}\n\}\)\(\);/);
if (!m) { console.error('не нашёл генератор препятствий'); process.exit(1); }
const lanes = [-3.25, 0, 3.25];
const obstacleSets = [
  { single: ['table', 'chairs', 'flowers'], long: 'banquet', wideLow: 'chairs', tall: 'cake', pair: ['table', 'flowers'], low: 'flowers' },
  { single: ['pot', 'crate', 'barrel'], long: 'counter', wideLow: 'crates', tall: 'stove', pair: ['pot', 'crate'], low: 'crate' },
  { single: ['planter', 'bench', 'barrel'], long: 'bench', wideLow: 'barrier', tall: 'planterTall', pair: ['planter', 'barrel'], low: 'planter' },
];
const zoneOf = (x) => (x < WORLD.hallEnd ? 0 : x < WORLD.kitchenEnd ? 1 : 2);
const obstacles = [];
let ox = 26, oi = 0;
// повторяем тело цикла из main.js (дубликат намеренный — тест фиксирует правила)
const add = (type, x, z, halfX, halfZ, opts = {}) => {
  obstacles.push({ x, z, halfX, halfZ, tall: !!opts.tall, type });
};
while (ox < WORLD.endX - 16) {
  if (WORLD.crossings.some((c) => Math.abs(ox - c) < 8)) {
    ox += 8.6;
    oi++;
    continue;
  }
  const set = obstacleSets[zoneOf(ox)];
  const kind = oi % 8;
  if (kind === 2) add(set.long, ox, 0, 0.9, 5.5, { scaleZ: 4.4 });
  else if (kind === 5) add(set.wideLow, ox, 0, 0.55, 5.0, { scaleZ: 4.2 });
  else if (kind === 4) add(set.tall, ox, lanes[(oi * 2 + 1) % 3], 0.8, 1.05, { tall: true });
  else if (kind === 6) {
    const free = oi % 3;
    for (let l = 0; l < 3; l++) if (l !== free) add(set.low, ox, lanes[l], 0.8, 1.0);
  } else if (kind === 3 || kind === 7) {
    const free = oi % 3;
    for (let l = 0; l < 3; l++) if (l !== free) add(set.pair[(oi + l) % 2], ox, lanes[l], 0.95, 1.3);
  } else {
    const l = (oi * 2 + 1) % 3;
    add(set.single[oi % 3], ox, lanes[l], 0.95, 1.3);
  }
  ox += 8.6 + ((oi * 2.7) % 5.4);
  oi++;
}

// Физика прыжка как в игре: y(t) = v*t - g*t^2/2
const airtime = (2 * WORLD.jumpVelocity) / WORLD.gravity;
const maxSpeed = WORLD.baseSpeed;
const jumpDist = maxSpeed * airtime;

let failures = 0;
for (const o of obstacles) {
  const jumpable = o.halfX * 2 < jumpDist && !o.tall;
  const sideFree = o.halfZ < 4.9;
  const nearCrossing = WORLD.crossings.some((c) => Math.abs(o.x - c) < 2.6 + o.halfX);
  if (nearCrossing) {
    failures++;
    console.error(`ПЕРЕКРЁСТОК ЗАГОРОЖЕН: x=${o.x} type=${o.type}`);
  }
  if (!jumpable && !sideFree) {
    failures++;
    console.error(`НЕПРОХОДИМО: x=${o.x} type=${o.type} halfX=${o.halfX} halfZ=${o.halfZ} tall=${o.tall}`);
  }
}
const xs = [...new Set(obstacles.map((o) => o.x))].sort((a, b) => a - b);
let minGap = Infinity;
for (let i = 1; i < xs.length; i++) minGap = Math.min(minGap, xs[i] - xs[i - 1]);
const reactTime = minGap / maxSpeed;

// Окно для перехода перекрёстка: машины в двух полосах со сдвигом, окно должно хватать на проход
const carHalfZ = 1.85;
const heroHalf = 0.42;
const laneInner = 2.0;
const period = WORLD.carWrap / WORLD.carSpeed;
const passEvery = Math.min(WORLD.carStagger, period - WORLD.carStagger);
const blockTime = (2 * (carHalfZ + heroHalf)) / WORLD.carSpeed;
const freeWindow = passEvery - blockTime;
const crossDist = 2 * laneInner + 2 * heroHalf;
const crossTime = crossDist / WORLD.baseSpeed;
const windowOk = freeWindow >= crossTime + 0.2;

console.log(`рядов препятствий: ${obstacles.length}, уникальных позиций: ${xs.length}`);
console.log(`прыжок: ${airtime.toFixed(2)}с, дальность: ${jumpDist.toFixed(1)}м, мин. зазор: ${minGap.toFixed(1)}м (${reactTime.toFixed(2)}с реакции)`);
console.log(`перекрёсток: машины каждые ${passEvery.toFixed(2)}с, блокируют ${blockTime.toFixed(2)}с, окно ${freeWindow.toFixed(2)}с, проход ${crossTime.toFixed(2)}с`);
if (failures === 0 && reactTime >= 1.1 && windowOk) {
  console.log('PASS: трасса проходима');
} else {
  console.error(`FAIL: непроходимых рядов ${failures}, время реакции ${reactTime.toFixed(2)}с, окно перекрёстка ${windowOk ? 'ок' : 'мало'}`);
  process.exit(1);
}
