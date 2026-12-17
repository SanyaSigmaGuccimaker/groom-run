import * as THREE from 'three';
import {
  WORLD,
  createSky,
  createLights,
  createGround,
  createDecor,
  createPetals,
  createCars,
  updateCars,
  createZags,
  createBride,
  createHero,
  createHeartMesh,
  createObstacleMesh,
} from './world.js';

const LANE_LIMIT = WORLD.laneLimit;
const POSE_INTERVAL_MS = 200;
const POSE_WIDTH = 256;
const POSE_HEIGHT = 192;
const PREVIEW_INTERVAL_MS = 100;
const JUMP_BUFFER_MS = 220;
const VIEW_RANGE_HEARTS = 44;
const VIEW_RANGE_OBSTACLES = 48;
const POSE_STALE_MS = 1300;
const MOTION_STALE_MS = 900;
const SKELETON = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
];
const KEY_POINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

const stage = document.getElementById('stage');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const progressEl = document.getElementById('progress');
const banner = document.getElementById('banner');
const camBox = document.getElementById('cam-box');
const camCanvas = document.getElementById('cam-canvas');
const camCtx = camCanvas.getContext('2d');
const camStatus = document.getElementById('cam-status');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('start-btn');
const noteEl = document.getElementById('note');
const titleEl = document.getElementById('title');
const leadEl = document.getElementById('lead');
const rulesEl = document.getElementById('rules');
const eyebrowEl = document.querySelector('.eyebrow');

const video = document.createElement('video');
video.playsInline = true;
video.muted = true;

// ---------- Рендер и сцена ----------

const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

// Цель — стабильные 30 FPS даже на GTX 1050: кадр рисуется не чаще 30 раз в секунду,
// а разрешение само снижается, если кадр не укладывается в 33 мс. Потолок 1.1 млн
// пикселей (~1080p) и нижний предел 0.5 не дают картинке «мылиться».
const TARGET_FPS = 30;
const FRAME_MS = 1000 / TARGET_FPS;
const perf = { samples: 0, acc: 0, scale: 1, cooldown: 0, maxPixels: 1100000, minScale: 0.5, maxScale: 1 };
function applyResolution() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  let ratio = Math.min(window.devicePixelRatio || 1, 1) * perf.scale;
  ratio = Math.min(ratio, Math.sqrt(perf.maxPixels / (w * h)));
  renderer.setPixelRatio(Math.max(0.3, ratio));
  renderer.setSize(w, h);
}
function tunePerf(dt) {
  perf.samples++;
  perf.acc += dt;
  if (perf.samples < 20) return;
  const avg = perf.acc / perf.samples;
  perf.samples = 0;
  perf.acc = 0;
  if (perf.cooldown > 0) {
    perf.cooldown -= 1;
    return;
  }
  // Запас: если средний кадр дольше 36 мс — снижаем разрешение, если стабильно 33–34 мс — пробуем поднять
  if (avg > 0.036 && perf.scale > perf.minScale) {
    perf.scale = Math.max(perf.minScale, perf.scale - 0.1);
    applyResolution();
    perf.cooldown = 2;
  } else if (avg < 0.0345 && perf.scale < perf.maxScale) {
    perf.scale = Math.min(perf.maxScale, perf.scale + 0.05);
    applyResolution();
    perf.cooldown = 4;
  }
}
applyResolution();

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffcfae, 34, 100);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 160);
camera.updateProjectionMatrix();
camera.position.set(-8.4, 5.8, 0);

const sky = createSky(scene);
const lights = createLights(scene);
lights.sun.castShadow = false;
createGround(scene);
createDecor(scene);
const updatePetals = createPetals(scene);
const zags = createZags(scene);
const cars = createCars(scene);
const bride = createBride(scene);
const hero = createHero(scene);

// Мягкая тень под героем вместо дорогой карты теней
const heroBlob = new THREE.Mesh(
  new THREE.CircleGeometry(0.85, 20),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false }),
);
heroBlob.rotation.x = -Math.PI / 2;
heroBlob.position.y = 0.035;
scene.add(heroBlob);

const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();

// ---------- Препятствия и розы ----------

const lanes = [-3.25, 0, 3.25];
// Тематические наборы по зонам: зал → кухня → улица
const obstacleSets = [
  { single: ['table', 'chairs', 'flowers'], long: 'banquet', wideLow: 'chairs', tall: 'cake', pair: ['table', 'flowers'], low: 'flowers' },
  { single: ['pot', 'crate', 'barrel'], long: 'counter', wideLow: 'crates', tall: 'stove', pair: ['pot', 'crate'], low: 'crate' },
  { single: ['planter', 'bench', 'barrel'], long: 'bench', wideLow: 'barrier', tall: 'planterTall', pair: ['planter', 'barrel'], low: 'planter' },
];
const zoneOf = (x) => (x < WORLD.hallEnd ? 0 : x < WORLD.kitchenEnd ? 1 : 2);
const obstacles = [];

(() => {
  let ox = 26;
  let oi = 0;
  const add = (type, x, z, halfX, halfZ, opts = {}) => {
    const mesh = createObstacleMesh(scene, type);
    mesh.position.set(x, 0, z);
    if (opts.rotY !== undefined) mesh.rotation.y = opts.rotY;
    if (opts.scaleZ) mesh.scale.z = opts.scaleZ;
    obstacles.push({ x, z, halfX, halfZ, mesh, hit: false, tall: !!opts.tall });
  };
  while (ox < WORLD.endX - 16) {
    // Перед перекрёстком оставляем свободный подъезд
    if (WORLD.crossings.some((c) => Math.abs(ox - c) < 8)) {
      ox += 8.6;
      oi++;
      continue;
    }
    const set = obstacleSets[zoneOf(ox)];
    const kind = oi % 8;
    if (kind === 2) {
      // Длинный стол/прилавок на всю ширину — только перепрыгнуть
      add(set.long, ox, 0, 0.9, 5.5, { scaleZ: 4.4 });
    } else if (kind === 5) {
      // Низкий ряд на всю ширину — прыжок на разбеге
      add(set.wideLow, ox, 0, 0.55, 5.0, { scaleZ: 4.2 });
    } else if (kind === 4) {
      // Высокое препятствие в одной полосе — только объехать
      add(set.tall, ox, lanes[(oi * 2 + 1) % 3], 0.8, 1.05, { tall: true });
    } else if (kind === 6) {
      // Два препятствия на двух полосах — прыжок или третья полоса
      const free = oi % 3;
      for (let l = 0; l < 3; l++) {
        if (l === free) continue;
        add(set.low, ox, lanes[l], 0.8, 1.0);
      }
    } else if (kind === 3 || kind === 7) {
      // Два препятствия, свободна одна полоса
      const free = oi % 3;
      for (let l = 0; l < 3; l++) {
        if (l === free) continue;
        add(set.pair[(oi + l) % 2], ox + (l % 2 === 0 ? -0.18 : 0.18), lanes[l], 0.95, 1.3);
      }
    } else {
      const l = (oi * 2 + 1) % 3;
      add(set.single[oi % 3], ox, lanes[l], 0.95, 1.3, { rotY: (oi * 1.3) % Math.PI });
    }
    ox += 8.6 + ((oi * 2.7) % 5.4);
    oi++;
  }
})();

const hearts = [];
(() => {
  let hi = 0;
  for (let hx = 12; hx < WORLD.endX - 6; hx += 5.6, hi++) {
    let placed = false;
    for (let tries = 0; tries < 3 && !placed; tries++) {
      const z = lanes[(hi + tries) % 3];
      const blocked = obstacles.some(
        (o) => Math.abs(o.x - hx) < 2.0 && Math.abs(o.z - z) < o.halfZ + 0.9,
      );
      if (blocked) continue;
      const gold = hi % 7 === 6;
      const mesh = createHeartMesh(glowTex, gold);
      if (gold) mesh.scale.setScalar(1.35);
      mesh.position.set(hx, 1.55, z);
      scene.add(mesh);
      hearts.push({ x: hx, z, mesh, taken: false, phase: hi * 1.1, value: gold ? 50 : 10 });
      placed = true;
    }
  }
})();

// Частицы-сердечки при сборе и в финале
const burstHearts = [];
const burstGeo = (() => {
  const shape = new THREE.Shape();
  const s = 0.22;
  shape.moveTo(0, -s * 0.9);
  shape.bezierCurveTo(-s * 1.8, s * 0.2, -s * 1.0, s * 1.5, 0, s * 0.55);
  shape.bezierCurveTo(s * 1.0, s * 1.5, s * 1.8, s * 0.2, 0, -s * 0.9);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  geo.center();
  return geo;
})();
const burstMat = new THREE.MeshLambertMaterial({
  color: 0xff4d7d,
  emissive: 0xff2a66,
  emissiveIntensity: 0.9,
  roughness: 0.4,
});

function spawnBurst(x, y, z, n = 8, power = 1) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(burstGeo, burstMat);
    m.position.set(x, y, z);
    m.scale.setScalar(0.8 + Math.random() * 0.7);
    scene.add(m);
    const a = Math.random() * Math.PI * 2;
    burstHearts.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 2.4 * power,
      vy: (2.2 + Math.random() * 2.8) * power,
      vz: Math.sin(a) * 2.6 * power,
      life: 1.0 + Math.random() * 0.5,
      maxLife: 1.5,
    });
  }
}

// ---------- Звук ----------

let audioCtx = null;
function tone(freq, duration = 0.1, type = 'sine', gain = 0.07, delay = 0) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + duration);
  } catch {
    /* звук необязателен */
  }
}

// ---------- Состояние ----------

const milestones = [0.25, 0.5, 0.75];
const milestoneTexts = ['Зал пройден — впереди ресторанная кухня!', 'Кухня позади — до ЗАГСа рукой подать!', 'Почти у алтаря — невеста ждёт!'];
const crossingWarned = new Set();

const game = {
  phase: 'ready', // ready | playing | finish | rescue | victory
  score: 0,
  time: 0,
  stun: 0,
  shake: 0,
  cageTime: 0,
  rescueTime: 0,
  milestoneIndex: 0,
  hasCamera: false,
  best: Number(localStorage.getItem('heart-cage-best') || 0),
};

const state = {
  x: WORLD.startX,
  z: 0,
  y: 0,
  vy: 0,
  onGround: true,
  facingZ: 0,
  lean: 0,
  runPhase: 0,
  prevX: WORLD.startX,
};

const input = {
  targetZ: 0,
  keyboardDir: 0,
  keyboardRun: false,
  poseTargetZ: 0,
  poseForward: false,
  forwardSmooth: 0,
  lastForwardAt: 0,
  handsUp: false,
  mixedGesture: false,
  jumpQueued: false,
  jumpQueuedAt: 0,
  unlockQueued: false,
  landmarks: null,
  world: null,
  lastPoseAt: 0,
  mode: 'search',
  motion: {
    prev: null,
    active: false,
    targetZ: 0,
    lastAt: 0,
    lastRun: 0,
  },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Прыжок запоминается на мгновение: нажатие чуть раньше приземления не теряется
function queueJump() {
  input.jumpQueued = true;
  input.jumpQueuedAt = performance.now();
}

function showBanner(text, autoHide = 0) {
  banner.textContent = text;
  banner.classList.remove('hidden');
  clearTimeout(showBanner.timer);
  if (autoHide > 0) {
    showBanner.timer = setTimeout(() => banner.classList.add('hidden'), autoHide);
  }
}

function hideBanner() {
  banner.classList.add('hidden');
}

function updateHud() {
  scoreEl.textContent = String(game.score);
  timerEl.textContent = game.time.toFixed(1);
  const progress = clamp((state.x - WORLD.startX) / (WORLD.endX - WORLD.startX), 0, 1);
  progressEl.textContent = `${Math.round(progress * 100)}%`;
  return progress;
}

function resetRun() {
  game.score = 0;
  game.time = 0;
  game.stun = 0;
  game.shake = 0;
  game.cageTime = 0;
  game.rescueTime = 0;
  game.milestoneIndex = 0;

  state.x = WORLD.startX;
  state.z = 0;
  state.y = 0;
  state.vy = 0;
  state.onGround = true;
  state.runPhase = 0;

  input.targetZ = 0;
  input.poseTargetZ = 0;
  input.poseForward = false;
  input.forwardSmooth = 0;
  input.lastForwardAt = 0;
  input.handsUp = false;
  input.mixedGesture = false;
  input.jumpQueued = false;
  input.unlockQueued = false;
  state.lean = 0;

  for (const o of obstacles) o.hit = false;
  for (const h of hearts) {
    h.taken = false;
    h.mesh.visible = true;
  }
  for (let i = burstHearts.length - 1; i >= 0; i--) {
    scene.remove(burstHearts[i].mesh);
    burstHearts.splice(i, 1);
  }

  crossingWarned.clear();
  zags.rings.visible = true;
  zags.rings.position.set(1.0, 3.0, 0);
  zags.rings.rotation.set(0, 0, 0);
  zags.rings.scale.setScalar(1);
  bride.group.position.set(WORLD.altarX - 0.15, 0, 0);
  bride.group.rotation.set(0, Math.PI, 0);

  hero.group.position.set(state.x, 0, 0);
  hero.group.rotation.set(0, 0, 0);
  updateHud();
}

function startRun() {
  resetRun();
  game.phase = 'playing';
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
  camBox.classList.toggle('hidden', !game.hasCamera);
  hideBanner();
  if (game.hasCamera) {
    showBanner('Вытяните обе руки вперёд — жених побежит!', 3200);
  } else {
    showBanner('W / ↑ — бежать, ← → — полоса, пробел — прыжок', 3200);
  }
}

function finishRound() {
  game.phase = 'victory';
  if (game.score > game.best) {
    game.best = game.score;
    localStorage.setItem('heart-cage-best', String(game.best));
  }
  hideBanner();
  overlay.classList.remove('hidden');
  eyebrowEl.textContent = 'Свадьба!';
  titleEl.textContent = 'Жених у алтаря!';
  leadEl.textContent = `Жених добежал до ЗАГСа за ${game.time.toFixed(1)} с и собрал ${game.score} букетов. Рекорд: ${game.best}.`;
  rulesEl.classList.add('hidden');
  startBtn.disabled = false;
  startBtn.textContent = 'Играть ещё раз';
  noteEl.textContent = '';
  tone(523, 0.18, 'triangle', 0.08);
  tone(659, 0.18, 'triangle', 0.08, 0.14);
  tone(784, 0.18, 'triangle', 0.08, 0.28);
  tone(1047, 0.4, 'triangle', 0.09, 0.42);
}

function unlockCage() {
  if (game.phase !== 'finish') return;
  game.phase = 'rescue';
  game.cageTime = 0;
  game.rescueTime = 0;
  hideBanner();
  showBanner('Горько!', 1800);
  tone(660, 0.12, 'square', 0.05);
  tone(880, 0.14, 'square', 0.05, 0.1);
  tone(1175, 0.25, 'triangle', 0.07, 0.2);
  spawnBurst(WORLD.altarX - 1.7, 2.4, state.z, 16, 1.25);
}

// ---------- Распознавание: воркер + запасные пути ----------

const preCanvas = document.createElement('canvas');
preCanvas.width = POSE_WIDTH;
preCanvas.height = POSE_HEIGHT;
const preCtx = preCanvas.getContext('2d');

let mirror = localStorage.getItem('heart-cage-mirror') !== '0';

function toggleMirror() {
  mirror = !mirror;
  localStorage.setItem('heart-cage-mirror', mirror ? '1' : '0');
  showBanner(mirror ? 'Камера: зеркально' : 'Камера: как есть', 1200);
}

let poseWorker = null;
let workerReady = false;
let workerFailed = false;
let workerStartedAt = 0;
let poseInFlight = false;
let lastPoseSend = 0;

let mainLandmarker = null;
let mainPoseLoading = false;

// Трекер по движению: работает, когда поза не распознаётся (темно, далеко, плохое качество)
const motionCanvas = document.createElement('canvas');
motionCanvas.width = 80;
motionCanvas.height = 60;
const motionCtx = motionCanvas.getContext('2d', { willReadFrequently: true });
let lastMotionAt = 0;

async function initPose() {
  workerStartedAt = performance.now();
  try {
    poseWorker = new Worker(new URL('./poseWorker.js', import.meta.url), { type: 'module' });
    poseWorker.onmessage = (event) => {
      const msg = event.data;
      if (msg.type === 'ready') {
        workerReady = true;
        workerFailed = false;
        return;
      }
      if (msg.type === 'result') {
        poseInFlight = false;
        handleLandmarks(msg.landmarks, msg.world, msg.ts);
        return;
      }
      if (msg.type === 'error') {
        poseInFlight = false;
        workerFailed = true;
        workerReady = false;
        startMainPoseFallback();
      }
    };
    poseWorker.onerror = () => {
      poseInFlight = false;
      workerFailed = true;
      workerReady = false;
      startMainPoseFallback();
    };
    poseWorker.postMessage({ type: 'init' });
  } catch {
    workerFailed = true;
    startMainPoseFallback();
  }
}

async function startMainPoseFallback() {
  if (mainLandmarker || mainPoseLoading) return;
  mainPoseLoading = true;
  try {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const vision = await FilesetResolver.forVisionTasks('/wasm');
    const options = {
      baseOptions: { modelAssetPath: '/models/pose_landmarker_lite.task', delegate: 'CPU' },
      runningMode: 'VIDEO',
      numPoses: 2,
      minPoseDetectionConfidence: 0.3,
      minPosePresenceConfidence: 0.3,
      minTrackingConfidence: 0.3,
    };
    mainLandmarker = await PoseLandmarker.createFromOptions(vision, options);
  } catch {
    mainLandmarker = null;
  }
  mainPoseLoading = false;
}

function poseScore(lm) {
  if (!lm || lm.length < 29) return -1;
  const shoulderSpan = Math.hypot(lm[11].x - lm[12].x, lm[11].y - lm[12].y);
  const torso = Math.hypot(lm[11].y - lm[23].y, lm[11].x - lm[23].x);
  return shoulderSpan + torso;
}

function handleLandmarks(landmarks, world, ts) {
  input.lastPoseAt = ts || performance.now();
  input.landmarks = landmarks;
  input.world = world;
  if (!landmarks) return;
  applyPose(landmarks, world);
}

function applyPose(lm, world) {
  const shX = (lm[11].x + lm[12].x) / 2;
  const shY = (lm[11].y + lm[12].y) / 2;
  const hipX = (lm[23].x + lm[24].x) / 2;
  const cx = shX * 0.45 + hipX * 0.55;
  // Как в зеркале предпросмотра (mirror включает/выключает это соответствие)
  const dir = mirror ? -1 : 1;
  input.poseTargetZ = clamp(dir * (0.5 - cx) * 2 * LANE_LIMIT, -LANE_LIMIT, LANE_LIMIT);

  // Руки вверх — прыжок / открыть клетку
  const raised =
    lm[15].y < lm[11].y - 0.08 && lm[16].y < lm[12].y - 0.08;
  if (raised && !input.handsUp) {
    if (game.phase === 'playing') queueJump();
    else if (game.phase === 'finish') input.unlockQueued = true;
  }
  input.handsUp = raised;

  // Рука вытянута вперёд (к камере)
  const worldReady = Boolean(world && world[11] && world[15] && world[12] && world[16]);
  let leftForward = false;
  let rightForward = false;
  if (worldReady) {
    leftForward =
      world[11].z - world[15].z > 0.2 &&
      Math.abs(world[15].y - world[11].y) < 0.42 &&
      Math.abs(world[15].x - world[11].x) < 0.48;
    rightForward =
      world[12].z - world[16].z > 0.2 &&
      Math.abs(world[16].y - world[12].y) < 0.42 &&
      Math.abs(world[16].x - world[12].x) < 0.48;
  }
  const sw = Math.max(0.1, Math.abs(lm[11].x - lm[12].x));
  leftForward =
    leftForward ||
    (lm[15].y > shY - 0.07 && lm[15].y < shY + 0.22 && Math.abs(lm[15].x - lm[11].x) < sw * 0.85);
  rightForward =
    rightForward ||
    (lm[16].y > shY - 0.07 && lm[16].y < shY + 0.22 && Math.abs(lm[16].x - lm[12].x) < sw * 0.85);

  const leftUp = lm[15].y < lm[11].y - 0.08;
  const rightUp = lm[16].y < lm[12].y - 0.08;

  // Одна рука вверх, вторая вперёд — бег с прыжком
  const mixed = !raised && ((leftUp && rightForward) || (rightUp && leftForward));
  if (mixed && !input.mixedGesture) {
    if (game.phase === 'playing') queueJump();
    else if (game.phase === 'finish') input.unlockQueued = true;
  }
  input.mixedGesture = mixed;

  const forward = (leftForward && rightForward) || mixed;
  input.poseForward = forward;
  if (forward) input.lastForwardAt = performance.now();
}

function pumpMotion(now) {
  if (!game.hasCamera || document.hidden || video.readyState < 2) return;
  // Трекер по движению — только запасной путь: пока модель видит позу, видео лишний раз не читаем
  if (input.landmarks && now - input.lastPoseAt < POSE_STALE_MS) return;
  if (now - lastMotionAt < 250) return;
  lastMotionAt = now;

  try {
    motionCtx.drawImage(video, 0, 0, motionCanvas.width, motionCanvas.height);
    const data = motionCtx.getImageData(0, 0, motionCanvas.width, motionCanvas.height).data;
    const n = motionCanvas.width * motionCanvas.height;
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      lum[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
    }
    const prev = input.motion.prev;
    input.motion.prev = lum;
    if (!prev) return;

    let count = 0;
    let sumX = 0;
    let weight = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(lum[i] - prev[i]);
      if (d > 18) {
        count++;
        const x = i % motionCanvas.width;
        sumX += (mirror ? motionCanvas.width - 1 - x : x) * d;
        weight += d;
      }
    }
    const changedFrac = count / n;
    if (changedFrac > 0.012 && weight > 0) {
      const cx = sumX / weight / motionCanvas.width;
      input.motion.targetZ = clamp((0.5 - cx) * 2 * LANE_LIMIT, -LANE_LIMIT, LANE_LIMIT);
      input.motion.active = true;
      input.motion.lastAt = now;
    } else if (now - input.motion.lastAt > 600) {
      input.motion.active = false;
    }
  } catch {
    /* пропускаем кадр */
  }
}

function pumpPose(now) {
  if (!game.hasCamera || document.hidden) return;

  // Сторож: если воркер не ответил вовремя — сбрасываем и уходим в запасной путь
  if (poseInFlight && now - lastPoseSend > 2500) {
    poseInFlight = false;
  }
  if (!workerReady && !workerFailed && poseWorker && now - workerStartedAt > 12000) {
    workerFailed = true;
    startMainPoseFallback();
  }

  if (now - lastPoseSend < POSE_INTERVAL_MS || poseInFlight) return;
  if (video.readyState < 2) return;

  if (workerReady && poseWorker) {
    lastPoseSend = now;
    poseInFlight = true;
    // Кадр уменьшаем прямо при создании bitmap — без промежуточного canvas и CSS-фильтра
    createImageBitmap(video, { resizeWidth: POSE_WIDTH, resizeHeight: POSE_HEIGHT, resizeQuality: 'low' })
      .then((bitmap) => {
        poseWorker.postMessage({ type: 'frame', bitmap, ts: now }, [bitmap]);
      })
      .catch(() => {
        preCtx.drawImage(video, 0, 0, POSE_WIDTH, POSE_HEIGHT);
        createImageBitmap(preCanvas)
          .then((bitmap) => {
            poseWorker.postMessage({ type: 'frame', bitmap, ts: now }, [bitmap]);
          })
          .catch(() => {
            poseInFlight = false;
          });
      });
    return;
  }

  if (workerFailed && mainLandmarker && !mainPoseLoading) {
    lastPoseSend = now;
    preCtx.drawImage(video, 0, 0, POSE_WIDTH, POSE_HEIGHT);
    try {
      const result = mainLandmarker.detectForVideo(preCanvas, now);
      let best = null;
      let bestScore = -1;
      (result.landmarks || []).forEach((pose, idx) => {
        const score = poseScore(pose);
        if (score > bestScore) {
          bestScore = score;
          best = { pose, idx };
        }
      });
      const world = best && result.worldLandmarks ? result.worldLandmarks[best.idx] : null;
      handleLandmarks(best ? best.pose.map((p) => ({ x: p.x, y: p.y })) : null, world, now);
    } catch {
      /* пропускаем кадр */
    }
  }
}

let lastPreviewAt = 0;
function drawCameraPreview(now) {
  if (!game.hasCamera) return;
  if (now - lastPreviewAt < PREVIEW_INTERVAL_MS) return;
  lastPreviewAt = now;
  const cw = camCanvas.width;
  const ch = camCanvas.height;
  camCtx.save();
  camCtx.clearRect(0, 0, cw, ch);
  camCtx.translate(mirror ? cw : 0, 0);
  camCtx.scale(mirror ? -1 : 1, 1);
  if (video.readyState >= 2) {
    camCtx.drawImage(video, 0, 0, cw, ch);
  }
  const lm = input.landmarks;
  if (lm && now - input.lastPoseAt < POSE_STALE_MS) {
    camCtx.strokeStyle = '#8dff8a';
    camCtx.lineWidth = 3;
    camCtx.lineCap = 'round';
    for (const [a, b] of SKELETON) {
      const pa = lm[a];
      const pb = lm[b];
      if (!pa || !pb) continue;
      camCtx.beginPath();
      camCtx.moveTo(pa.x * cw, pa.y * ch);
      camCtx.lineTo(pb.x * cw, pb.y * ch);
      camCtx.stroke();
    }
    camCtx.fillStyle = '#ffd93d';
    for (const i of KEY_POINTS) {
      const p = lm[i];
      if (!p) continue;
      camCtx.beginPath();
      camCtx.arc(p.x * cw, p.y * ch, 4, 0, Math.PI * 2);
      camCtx.fill();
    }
  }
  camCtx.restore();

  const poseFresh = input.landmarks && now - input.lastPoseAt < POSE_STALE_MS;
  const motionFresh = input.motion.active && now - input.motion.lastAt < MOTION_STALE_MS;
  if (poseFresh) {
    camStatus.textContent = 'Поза найдена ✓';
    camStatus.style.color = '#a8ffb0';
  } else if (motionFresh) {
    camStatus.textContent = 'Упрощённый трэк: по движению';
    camStatus.style.color = '#ffe08a';
  } else {
    camStatus.textContent = 'Встаньте в кадр — я ищу человека…';
    camStatus.style.color = '#fff';
  }
}

// ---------- Обновление игры ----------

function update(dt, t) {
  const playing = game.phase === 'playing';
  const finishing = game.phase === 'finish';
  const now = performance.now();
  const ts = t / 1000;
  state.prevX = state.x;

  updateCars(cars, ts, state.x);

  if (playing) {
    game.time += dt;
    if (game.stun > 0) game.stun -= dt;
  }

  // Источник управления: поза → движение → клавиатура
  const poseFresh = game.hasCamera && input.landmarks && now - input.lastPoseAt < POSE_STALE_MS;
  const motionFresh =
    game.hasCamera && input.motion.active && now - input.motion.lastAt < MOTION_STALE_MS;

  let targetZ = input.targetZ;
  let forwardWanted = false;

  if (poseFresh) {
    input.mode = 'pose';
    targetZ = input.poseTargetZ;
    forwardWanted = input.poseForward || now - input.lastForwardAt < 320;
  } else if (motionFresh) {
    input.mode = 'motion';
    targetZ = input.motion.targetZ;
    forwardWanted = true;
  } else {
    input.mode = game.hasCamera ? 'search' : 'keys';
  }

  if (input.keyboardDir !== 0) {
    targetZ = clamp(targetZ + input.keyboardDir * 6.5 * dt, -LANE_LIMIT, LANE_LIMIT);
  }
  if (input.keyboardRun) forwardWanted = true;

  input.targetZ = clamp(targetZ, -LANE_LIMIT, LANE_LIMIT);
  input.forwardSmooth += ((forwardWanted ? 1 : 0) - input.forwardSmooth) * Math.min(1, dt * 9);
  const running = input.forwardSmooth > 0.55;

  if (input.jumpQueued) {
    if (now - input.jumpQueuedAt > JUMP_BUFFER_MS) {
      input.jumpQueued = false;
    } else if (state.onGround && playing) {
      input.jumpQueued = false;
      state.vy = WORLD.jumpVelocity;
      state.onGround = false;
      tone(440, 0.12, 'triangle', 0.06);
      tone(660, 0.1, 'triangle', 0.04, 0.06);
    }
  }
  if (input.unlockQueued) {
    input.unlockQueued = false;
    unlockCage();
  }

  if (playing) {
    if (running) {
      const speed = WORLD.baseSpeed * (game.stun > 0 ? 0.3 : 1);
      state.x = Math.min(WORLD.endX, state.x + speed * dt);
    }
    if (state.x >= WORLD.endX) {
      game.phase = 'finish';
      if (game.hasCamera) showBanner('Поднимите обе руки — скажите «Да!»', 0);
      else showBanner('Нажмите пробел — сказать «Да!»', 0);
      tone(587, 0.16, 'triangle', 0.06);
    }
  }

  if (finishing) {
    state.x += (WORLD.endX - state.x) * Math.min(1, dt * 5);
  }

  // Боковое движение к цели (как в зеркале)
  const prevZ = state.z;
  const ease = 1 - Math.exp(-dt * 10);
  state.z += (input.targetZ - state.z) * ease;
  state.z = clamp(state.z, -LANE_LIMIT - 0.3, LANE_LIMIT + 0.3);
  if (Math.abs(state.z - prevZ) > 0.0005) state.facingZ = state.z - prevZ;

  // Прыжок
  if (!state.onGround) {
    state.vy -= WORLD.gravity * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
      state.onGround = true;
    }
  }

  // Анимация героя (все колебания — в секундах, без дрожания)
  const moving = playing && running && game.stun <= 0;
  if (moving) state.runPhase += dt * 11.5;
  const swing = moving ? Math.sin(state.runPhase) : state.onGround ? 0 : 0.35;
  hero.legs[0].rotation.z = swing * 0.85;
  hero.legs[1].rotation.z = -swing * 0.85;
  // Колени подседают на шаге
  for (let i = 0; i < 2; i++) {
    const knee = hero.legs[i].children[1];
    if (knee) knee.rotation.z = Math.max(0, -swing * (i === 0 ? 1 : -1)) * 0.9;
  }
  hero.arms[0].rotation.z = -swing * 0.75;
  hero.arms[1].rotation.z = swing * 0.75;
  // Локти согнуты всегда, сильнее в беге
  for (let i = 0; i < 2; i++) {
    const elbow = hero.forearms[i];
    if (elbow) elbow.rotation.z = i === 0 ? 1.0 - swing * 0.5 : 1.0 + swing * 0.5;
  }
  if (!state.onGround) {
    hero.arms[0].rotation.z = -2.4;
    hero.arms[1].rotation.z = 2.4;
  }
  hero.capePivot.rotation.z = moving
    ? -(0.55 + Math.sin(ts * 9) * 0.08)
    : -(0.25 + Math.sin(ts * 2) * 0.03);
  if (hero.tail) hero.tail.rotation.z = 0.25 + Math.sin(ts * 6) * 0.12;

  const leanTarget = clamp((input.targetZ - state.z) * 0.22, -0.22, 0.22);
  state.lean += (leanTarget - state.lean) * Math.min(1, dt * 6);
  const stunWobble = game.stun > 0 ? Math.sin(ts * 14) * 0.22 * Math.min(1, game.stun / 0.5) : 0;
  hero.group.position.set(state.x, state.y, state.z);
  hero.group.rotation.x = -state.lean + stunWobble;

  heroBlob.position.set(state.x, 0.035, state.z);
  const blobScale = Math.max(0.45, 1 - state.y * 0.22);
  heroBlob.scale.set(blobScale, blobScale, 1);
  heroBlob.material.opacity = 0.26 * blobScale;

  if (playing) {
    // Сбор роз (плавное покачивание, только ближние к герою видны и считаются)
    for (const h of hearts) {
      if (h.taken) continue;
      const distAhead = h.x - state.x;
      const near = distAhead > -10 && distAhead < VIEW_RANGE_HEARTS;
      h.mesh.visible = near;
      if (!near) continue;
      h.mesh.rotation.y = ts * 2 + h.phase;
      h.mesh.position.y = 1.55 + Math.sin(ts * 2.2 + h.phase) * 0.12;
      const dx = distAhead;
      const dz = h.z - state.z;
      const dy = 1.55 - (state.y + 1.4);
      if (dx * dx + dz * dz < 1.5 && Math.abs(dy) < 1.9) {
        h.taken = true;
        h.mesh.visible = false;
        game.score += h.value;
        tone(h.value > 10 ? 1046 : 880, 0.08, 'sine', 0.06);
        tone(h.value > 10 ? 1568 : 1320, 0.09, 'sine', 0.045, 0.05);
        spawnBurst(h.x, 1.7, h.z, h.value > 10 ? 10 : 5, h.value > 10 ? 1.2 : 0.8);
      }
    }

    // Столкновения с препятствиями: герой упирается в препятствие и не проходит сквозь
    for (const o of obstacles) {
      const ahead = o.x - state.x;
      if (ahead > -o.halfX - 0.6 && ahead < VIEW_RANGE_OBSTACLES) o.mesh.visible = true;
      else if (ahead >= VIEW_RANGE_OBSTACLES || ahead < -14) o.mesh.visible = false;
      if (state.y > (o.tall ? 3.2 : 1.15)) continue;
      if (Math.abs(o.z - state.z) > o.halfZ + 0.28) continue;
      const halfHero = 0.42;
      const front = o.x - o.halfX;
      const back = o.x + o.halfX;
      if (state.x + halfHero > front && state.x - halfHero < back) {
        state.x = Math.min(state.x, front - halfHero);
        if (!o.hit || now - o.hit > 900) {
          o.hit = now;
          game.stun = 0.75;
          game.shake = 0.4;
          tone(140, 0.2, 'sawtooth', 0.07);
          showBanner('Ой! Руки вверх — прыжок через препятствие', 1600);
        }
      }
    }

    // Перекрёстки: машины едут поперёк трассы — нужно переждать поток
    for (const c of WORLD.crossings) {
      if (state.x > c - 13 && state.x < c - 4 && !crossingWarned.has(c)) {
        crossingWarned.add(c);
        showBanner('Впереди перекрёсток — переждите машины!', 1900);
        tone(520, 0.14, 'triangle', 0.05);
      }
      for (const car of cars) {
        if (car.crossing !== c) continue;
        if (Math.abs(state.x - car.x) > car.halfX + 0.42) continue;
        if (Math.abs(state.z - car.z) > car.halfZ + 0.32) continue;
        if (state.y > 1.4) continue;
        state.x = c - 2.95;
        game.vy = 0;
        game.stun = 1.0;
        game.shake = 0.9;
        tone(110, 0.3, 'sawtooth', 0.09);
        tone(70, 0.34, 'square', 0.06, 0.05);
        showBanner('Машина! Остановитесь и пропустите поток', 1700);
        break;
      }
    }

    // Вехи пути
    const progress = clamp((state.x - WORLD.startX) / (WORLD.endX - WORLD.startX), 0, 1);
    while (
      game.milestoneIndex < milestones.length &&
      progress >= milestones[game.milestoneIndex]
    ) {
      showBanner(milestoneTexts[game.milestoneIndex], 1800);
      tone(700, 0.14, 'triangle', 0.05);
      game.milestoneIndex++;
    }
  }

  // Кольца и невеста у алтаря
  if (game.phase === 'rescue') {
    game.cageTime += dt;
    const lift = Math.min(1, game.cageTime / 1.15);
    const eased = 1 - Math.pow(1 - lift, 3);
    zags.rings.position.y = 3.0 + eased * 2.4 + Math.sin(ts * 3) * 0.1;
    zags.rings.rotation.y = eased * 5;
    zags.rings.rotation.z = eased * 0.6;
    zags.rings.scale.setScalar(1 + eased * 0.9);

    game.rescueTime += dt;
    const run = Math.min(1, game.rescueTime / 1.25);
    const targetX = state.x + 0.95;
    const targetZ = state.z;
    const easedRun = run * run * (3 - 2 * run);
    bride.group.position.x = THREE.MathUtils.lerp(WORLD.altarX - 0.2, targetX, easedRun);
    bride.group.position.z = THREE.MathUtils.lerp(0, targetZ, easedRun);
    bride.group.position.y = Math.abs(Math.sin(run * Math.PI * 3)) * 0.18;
    bride.group.rotation.y = Math.PI;

    if (game.rescueTime > 1.25 && game.rescueTime < 2.4 && Math.random() < dt * 30) {
      spawnBurst(
        THREE.MathUtils.lerp(targetX, WORLD.altarX, 0.5) + (Math.random() - 0.5) * 2.5,
        2 + Math.random() * 2,
        targetZ + (Math.random() - 0.5) * 2,
        2,
        1,
      );
    }

    if (game.rescueTime > 2.5) finishRound();
  } else {
    bride.group.position.y = Math.sin(ts * 1.6) * 0.03;
    zags.rings.position.y = 3.0 + Math.sin(ts * 1.8) * 0.08;
    zags.rings.rotation.y = ts * 0.9;
    bride.arms[0].rotation.x = -0.25 + Math.sin(ts * 1.6) * 0.08;
    bride.arms[1].rotation.x = 0.25 - Math.sin(ts * 1.6) * 0.08;
    bride.group.rotation.y = Math.PI + Math.sin(ts * 0.5) * 0.15;
  }

  // Частицы
  for (let i = burstHearts.length - 1; i >= 0; i--) {
    const p = burstHearts[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      burstHearts.splice(i, 1);
      continue;
    }
    p.vy -= 4.5 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.mesh.rotation.y += dt * 3;
    const s = Math.max(0.01, p.life / p.maxLife);
    p.mesh.scale.setScalar(0.7 + s * 0.6);
  }

  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 1.8);

  updateHud();
}

function updateCamera(dt, t) {
  const rescueFocus = game.phase === 'rescue' || game.phase === 'victory';
  let offsetX = -8.4;
  let offsetY = 5.8;
  let offsetZ = 0;
  let lookX = state.x + 9.2;
  let lookY = 2.1;
  let lookZ = state.z * 0.28;

  if (rescueFocus) {
    const tx = (state.x + bride.group.position.x) / 2;
    const tz = (state.z + bride.group.position.z) / 2;
    offsetX = -6.2;
    offsetY = 3.6;
    offsetZ = 3.4;
    lookX = tx + 1.2;
    lookY = 1.8;
    lookZ = tz;
  } else if (game.phase === 'finish') {
    offsetX = -7.2;
    offsetY = 4.4;
    offsetZ = 1.2;
    lookX = state.x + 8.5;
    lookY = 2.4;
    lookZ = 0;
  }

  const k = 1 - Math.exp(-dt * 3.2);
  camera.position.x += (state.x + offsetX - camera.position.x) * k;
  camera.position.y += (offsetY + state.y * 0.25 - camera.position.y) * k;
  camera.position.z += (state.z * 0.55 + offsetZ - camera.position.z) * k;

  const ts = t / 1000;
  const shakeAmt = game.shake * 0.22;
  const sx = Math.sin(ts * 46) * shakeAmt;
  const sy = Math.cos(ts * 38) * shakeAmt * 0.8;

  camera.lookAt(lookX + sx, lookY + sy + Math.sin(ts * 0.8) * 0.15, lookZ);

  sky.position.x = camera.position.x;
  lights.sun.position.set(state.x + 18, 32, 16);
  lights.sun.target.position.set(state.x + 4, 0, 0);
}

// ---------- Главный цикл ----------

const clock = new THREE.Clock();
let physicsAcc = 0;

let lastRenderAt = 0;

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  // Ограничитель кадра: на 60/120/144 Гц рисуем ровно ~30 кадров в секунду,
  // не тратя GPU впустую между кадрами.
  if (now - lastRenderAt < FRAME_MS - 2) return;
  lastRenderAt = now;
  const rawDt = Math.min(0.1, clock.getDelta());

  pumpMotion(now);
  pumpPose(now);

  const active = game.phase === 'playing' || game.phase === 'finish' || game.phase === 'rescue';
  if (active) {
    // Фиксированный шаг физики: столкновения не зависят от частоты кадров
    physicsAcc += rawDt;
    const step = 1 / 60;
    let iter = 0;
    while (physicsAcc >= step && iter < 5) {
      update(step, now);
      physicsAcc -= step;
      iter++;
      if (game.phase !== 'playing' && game.phase !== 'finish' && game.phase !== 'rescue') break;
    }
    if (iter === 5) physicsAcc = 0;
  } else {
    physicsAcc = 0;
  }

  updateCamera(rawDt, now);
  updatePetals(now / 1000, state.x, rawDt);
  drawCameraPreview(now);
  tunePerf(rawDt);

  renderer.render(scene, camera);
  if (frameCount % 30 === 0) {
    const fps = Math.round(30000 / Math.max(1, now - frameLastReport));
    frameLastReport = now;
    window.__gameFps = fps;
  }
  frameCount++;
}

let frameCount = 0;
let frameLastReport = performance.now();

// ---------- Камера и запуск ----------

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Нет доступа к камере');
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20, max: 24 }, facingMode: 'user' },
      audio: false,
    });
  } catch {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  }
  video.srcObject = stream;
  await video.play();
  game.hasCamera = true;
}

async function onStartClick() {
  if (game.phase === 'playing' || game.phase === 'finish' || game.phase === 'rescue') return;
  startBtn.disabled = true;
  startBtn.textContent = 'Загружаю сцену и распознавание…';
  noteEl.textContent = 'Разрешите доступ к камере в окне браузера.';
  noteEl.classList.remove('warn');

  initPose();

  try {
    await startCamera();
  } catch {
    noteEl.textContent =
      'Камера недоступна. Разрешите её в браузере или играйте с клавиатуры: W/↑ — бежать, ←/→ — полоса, пробел — прыжок.';
    noteEl.classList.add('warn');
    game.hasCamera = false;
    startBtn.disabled = false;
    startBtn.textContent = 'Продолжить без камеры';
    startBtn.dataset.fallback = '1';
    return;
  }

  startBtn.dataset.fallback = '';
  startBtn.disabled = false;
  startRun();
}

startBtn.addEventListener('click', () => {
  if (startBtn.dataset.fallback === '1') {
    startBtn.dataset.fallback = '';
    startBtn.disabled = false;
    startRun();
    return;
  }
  onStartClick();
});

document.getElementById('nokey-btn').addEventListener('click', () => {
  if (game.phase === 'playing' || game.phase === 'finish' || game.phase === 'rescue') return;
  game.hasCamera = false;
  startRun();
});

document.getElementById('mirror-btn').addEventListener('click', toggleMirror);

function isRunKey(k) {
  return k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'ц' || k === 'Ц';
}

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'm' || k === 'M' || k === 'ь' || k === 'Ь') {
    toggleMirror();
    return;
  }
  if (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'ф' || k === 'Ф') input.keyboardDir = -1;
  if (k === 'ArrowRight' || k === 'd' || k === 'D' || k === 'в' || k === 'В') input.keyboardDir = 1;
  if (isRunKey(k)) input.keyboardRun = true;
  if (e.code === 'Space') {
    e.preventDefault();
    if (game.phase === 'playing') queueJump();
    else if (game.phase === 'finish') input.unlockQueued = true;
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key;
  if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D', 'ф', 'Ф', 'в', 'В'].includes(k)) {
    input.keyboardDir = 0;
  }
  if (isRunKey(k)) input.keyboardRun = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applyResolution();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    poseInFlight = false;
    input.motion.prev = null;
    clock.getDelta();
  }
});

startBtn.dataset.fallback = '';
updateHud();
requestAnimationFrame(frame);
