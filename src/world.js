import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const WORLD = {
  laneLimit: 4.3,
  pathHalfWidth: 5,
  startX: 0,
  endX: 360,
  altarX: 367,
  zagsX: 377,
  hallEnd: 118,
  kitchenEnd: 232,
  baseSpeed: 4.0,
  jumpVelocity: 13.4,
  gravity: 20.5,
  crossings: [258, 304],
  carSpeed: 6.0,
  carWrap: 30,
  carStagger: 2.5,
};

function makeCanvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Паркет свадебного зала: тёплый дуб квадратами «ёлочкой»
function parquetTexture() {
  return makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#b07a44';
    g.fillRect(0, 0, w, h);
    const rnd = rng(11);
    const plank = w / 8;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const tone = 150 + Math.floor(rnd() * 34);
        g.fillStyle = `rgb(${tone},${Math.floor(tone * 0.62)},${Math.floor(tone * 0.34)})`;
        const x = col * plank;
        const y = row * plank;
        g.fillRect(x + 1, y + 1, plank - 2, plank - 2);
        g.strokeStyle = 'rgba(90,55,26,0.35)';
        g.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          g.beginPath();
          g.moveTo(x + 3, y + 8 + i * (plank / 4));
          g.lineTo(x + plank - 3, y + 6 + i * (plank / 4) + rnd() * 3);
          g.stroke();
        }
      }
    }
    g.strokeStyle = 'rgba(70,40,18,0.5)';
    g.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      g.beginPath();
      g.moveTo(0, i * plank);
      g.lineTo(w, i * plank);
      g.stroke();
      g.beginPath();
      g.moveTo(i * plank, 0);
      g.lineTo(i * plank, h);
      g.stroke();
    }
  });
}

// Кухня: светлая плитка в шахматном порядке
function tileTexture() {
  return makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#9aa5ad';
    g.fillRect(0, 0, w, h);
    const rnd = rng(23);
    const n = 4;
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const light = (r + c) % 2 === 0;
        g.fillStyle = light ? '#eef1f2' : '#cfd8dc';
        g.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
        g.fillStyle = light ? 'rgba(255,255,255,0.4)' : 'rgba(120,140,150,0.18)';
        g.fillRect(c * s + 5, r * s + 5, s * 0.35, s * 0.12);
        for (let i = 0; i < 14; i++) {
          g.fillStyle = 'rgba(110,130,140,0.12)';
          g.fillRect(c * s + 3 + rnd() * (s - 6), r * s + 3 + rnd() * (s - 6), 2, 2);
        }
      }
    }
  });
}

// Тротуарная плитка у ЗАГСа
function slabTexture() {
  return makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#8f8a82';
    g.fillRect(0, 0, w, h);
    const rnd = rng(31);
    const n = 3;
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const t = 160 + Math.floor(rnd() * 30);
        g.fillStyle = `rgb(${t},${t - 6},${t - 16})`;
        g.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
        for (let i = 0; i < 30; i++) {
          g.fillStyle = rnd() > 0.5 ? 'rgba(90,84,76,0.22)' : 'rgba(230,224,212,0.22)';
          g.fillRect(c * s + 3 + rnd() * (s - 6), r * s + 3 + rnd() * (s - 6), 2, 2);
        }
      }
    }
  });
}

// Асфальт перекрёстка с прерывистой осевой
function asphaltTexture() {
  return makeCanvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = '#3e424a';
    g.fillRect(0, 0, w, h);
    const rnd = rng(37);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(90,96,106,0.4)' : 'rgba(28,30,36,0.5)';
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    g.fillStyle = '#f1e6c8';
    for (let y = 10; y < h; y += 64) g.fillRect(w / 2 - 3, y, 6, 34);
  });
}

// Красная ковровая дорожка с золотой каймой
function carpetTexture() {
  return makeCanvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#a81f31';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(160,30,48,0.6)';
    for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 3);
    g.fillStyle = '#ffcf6a';
    g.fillRect(0, 0, 8, h);
    g.fillRect(w - 8, 0, 8, h);
    g.fillStyle = '#f2c457';
    g.fillRect(16, 0, 3, h);
    g.fillRect(w - 19, 0, 3, h);
  });
}

// Стена свадебного зала: панели, высокое окно с тёплым светом и шторами
function hallWallTexture() {
  return makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#f2e5d0';
    g.fillRect(0, 0, w, h);
    // лепнина у потолка
    g.fillStyle = '#e2cba4';
    g.fillRect(0, 0, w, 16);
    g.fillStyle = '#ffd98a';
    g.fillRect(0, 14, w, 4);
    // нижние панели
    g.fillStyle = '#c9a273';
    g.fillRect(0, h * 0.68, w, h * 0.32);
    g.fillStyle = '#a67e52';
    g.fillRect(0, h * 0.68, w, 6);
    g.fillStyle = 'rgba(120,86,52,0.55)';
    for (let x = 8; x < w; x += 42) g.fillRect(x, h * 0.72, 30, h * 0.24);
    // окно
    const wx = w * 0.28;
    const ww = w * 0.44;
    const wy = 34;
    const wh = h * 0.52;
    g.fillStyle = '#c9963f';
    g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
    const grd = g.createLinearGradient(0, wy, 0, wy + wh);
    grd.addColorStop(0, '#fff5d6');
    grd.addColorStop(0.6, '#ffe3a8');
    grd.addColorStop(1, '#f7c97e');
    g.fillStyle = grd;
    g.fillRect(wx, wy, ww, wh);
    g.strokeStyle = '#b9863a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(wx + ww / 2, wy);
    g.lineTo(wx + ww / 2, wy + wh);
    g.moveTo(wx, wy + wh * 0.42);
    g.lineTo(wx + ww, wy + wh * 0.42);
    g.stroke();
    // шторы
    g.fillStyle = '#b3233a';
    g.fillRect(wx - 18, wy - 8, 20, wh + 26);
    g.fillRect(wx + ww - 2, wy - 8, 20, wh + 26);
    g.fillStyle = '#ffcf6a';
    g.fillRect(wx - 18, wy + wh + 12, 20, 5);
    g.fillRect(wx + ww - 2, wy + wh + 12, 20, 5);
  });
}

// Стена кухни: белая плитка и стальная полоса
function kitchenWallTexture() {
  return makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#c6d0d6';
    g.fillRect(0, 0, w, h);
    const n = 8;
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const t = 228 + ((r * 7 + c * 3) % 14);
        g.fillStyle = `rgb(${t},${t + 3},${t + 6})`;
        g.fillRect(c * s + 1, r * s + 1, s - 2, s - 2);
      }
    }
    g.fillStyle = '#aeb9c0';
    g.fillRect(0, h * 0.62, w, 8);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(0, h * 0.62 + 8, w, 4);
  });
}

// Фасад дома на улице: окна с тёплым светом
function buildingTexture() {
  return makeCanvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#e9dfd1';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,100,86,0.25)';
    for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 1);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x = 16 + c * 36;
        const y = 14 + r * 38;
        g.fillStyle = '#7d6a5d';
        g.fillRect(x - 2, y - 2, 24, 28);
        g.fillStyle = (r + c) % 3 === 0 ? '#ffe6a6' : '#3d4a63';
        g.fillRect(x, y, 20, 24);
        g.fillStyle = '#ffe6a6';
        if ((r + c) % 3 !== 0) g.fillRect(x + 3, y + 3, 6, 6);
        g.fillStyle = '#6b5a4e';
        g.fillRect(x + 9, y, 2, 24);
      }
    }
  });
}

// Вывеска «ЗАГС» золотыми буквами
function signTexture(text) {
  return makeCanvasTexture(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = 'bold 92px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#8a5a12';
    g.fillText(text, w / 2 + 4, h / 2 + 6);
    const grd = g.createLinearGradient(0, 20, 0, h - 20);
    grd.addColorStop(0, '#fff0b0');
    grd.addColorStop(0.5, '#ffc94a');
    grd.addColorStop(1, '#c9871c');
    g.fillStyle = grd;
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

// Ткань костюма: переплетение нитей
function clothTexture(base, shade, accent) {
  return makeCanvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = shade;
    g.globalAlpha = 0.28;
    g.lineWidth = 1;
    for (let i = 0; i < w; i += 4) {
      g.beginPath();
      g.moveTo(i + 0.5, 0);
      g.lineTo(i + 0.5, h);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i + 0.5);
      g.lineTo(w, i + 0.5);
      g.stroke();
    }
    g.globalAlpha = 0.3;
    g.strokeStyle = accent;
    g.lineWidth = 1;
    for (let i = 0; i < w; i += 16) {
      g.beginPath();
      g.moveTo(i + 0.5, 0);
      g.lineTo(i + 0.5, h);
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}

// Лицо: румянец и мягкая тень под чёлкой
function faceTexture() {
  return makeCanvasTexture(128, 64, (g, w, h) => {
    g.fillStyle = '#ffd2ad';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,120,120,0.28)';
    for (const x of [18, 46]) {
      g.beginPath();
      g.ellipse(x, 40, 9, 6, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(190,130,100,0.18)';
    g.fillRect(0, 0, w, 10);
  });
}

function mat(color, opts = {}) {
  const { roughness, metalness, ...rest } = opts;
  return new THREE.MeshLambertMaterial({ color, ...rest });
}

function shadow(mesh, cast = true, receive = false) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSky(scene) {
  const skyGeo = new THREE.SphereGeometry(300, 24, 14);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2b3f7a) },
      midColor: { value: new THREE.Color(0xf08a6a) },
      bottomColor: { value: new THREE.Color(0xffd9a8) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.75, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
  return sky;
}

export function createLights(scene) {
  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x6b6068, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe0bd, 2.3);
  sun.position.set(18, 32, 16);
  sun.castShadow = false;
  scene.add(sun);
  scene.add(sun.target);

  return { sun, hemi };
}

// Полы, стены и потолки трёх зон: зал → кухня → улица с перекрёстками
export function createGround(scene) {
  const base = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat(0x5f5a55));
  base.rotation.x = -Math.PI / 2;
  base.position.set(WORLD.endX / 2, -0.02, 0);
  scene.add(base);

  const makeFloor = (x1, x2, width, tex, tile) => {
    const len = x2 - x1;
    tex.repeat.set(len / tile, width / tile);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(len, width),
      new THREE.MeshLambertMaterial({ color: 0xffffff, map: tex }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set((x1 + x2) / 2, 0.02, 0);
    scene.add(m);
    return m;
  };
  const makeWall = (x1, x2, z, height, tex, tileW, tileH, color = 0xffffff) => {
    const len = x2 - x1;
    tex.repeat.set(len / tileW, height / tileH);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(len, height),
      new THREE.MeshLambertMaterial({ color, map: tex }),
    );
    m.position.set((x1 + x2) / 2, height / 2, z);
    m.rotation.y = z > 0 ? Math.PI : 0;
    scene.add(m);
  };

  const hallTex = hallWallTexture();
  const kitchenTex = kitchenWallTexture();

  // --- Свадебный зал ---
  makeFloor(-32, WORLD.hallEnd, 18.4, parquetTexture(), 3.2);
  makeWall(-32, WORLD.hallEnd, 9.2, 9, hallTex, 6.5, 9);
  makeWall(-32, WORLD.hallEnd, -9.2, 9, hallTex, 6.5, 9);
  const hallCeil = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.hallEnd + 32, 18.4), new THREE.MeshLambertMaterial({ color: 0xf5ead8, emissive: 0x5a4a36 }));
  hallCeil.rotation.x = Math.PI / 2;
  hallCeil.position.set((WORLD.hallEnd - 32) / 2, 9, 0);
  scene.add(hallCeil);
  // балки потолка
  const beamMat = mat(0xc9a273);
  for (let x = -28; x < WORLD.hallEnd; x += 12) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 18.4), beamMat);
    beam.position.set(x, 8.75, 0);
    scene.add(beam);
  }

  // --- Ресторанная кухня ---
  makeFloor(WORLD.hallEnd, WORLD.kitchenEnd, 18.4, tileTexture(), 2.4);
  makeWall(WORLD.hallEnd, WORLD.kitchenEnd, 9.2, 9, kitchenTex, 3.2, 3.2);
  makeWall(WORLD.hallEnd, WORLD.kitchenEnd, -9.2, 9, kitchenTex, 3.2, 3.2);
  const kitCeil = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.kitchenEnd - WORLD.hallEnd, 18.4), new THREE.MeshLambertMaterial({ color: 0xdfe4e6, emissive: 0x6a7278 }));
  kitCeil.rotation.x = Math.PI / 2;
  kitCeil.position.set((WORLD.hallEnd + WORLD.kitchenEnd) / 2, 9, 0);
  scene.add(kitCeil);

  // --- Улица ---
  makeFloor(WORLD.kitchenEnd, WORLD.endX + 60, 14, slabTexture(), 2.6);

  // Перегородки-арки между зонами
  const portal = (x, color) => {
    const groups = [];
    for (const z of [-7.1, 7.1]) groups.push([0.9, 6.2, 4.2, x, 3.1, z]);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 18.4), mat(color));
    lintel.position.set(x, 7.6, 0);
    scene.add(lintel);
    for (const [w, h, d, px, py, pz] of groups) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
      pier.position.set(px, py, pz);
      scene.add(pier);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3), mat(0xd9b36a));
      cap.position.set(px, py + h / 2 + 0.15, pz);
      scene.add(cap);
    }
  };
  portal(WORLD.hallEnd, 0xe9d9c0);
  portal(WORLD.kitchenEnd, 0xd5d9dc);

  // Красная ковровая дорожка от кухни до дверей ЗАГСа
  const carpetLen = WORLD.zagsX - WORLD.kitchenEnd;
  const carpetTex = carpetTexture();
  carpetTex.repeat.set(carpetLen / 3, 1);
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(carpetLen, 1.9),
    new THREE.MeshLambertMaterial({ color: 0xffffff, map: carpetTex }),
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set((WORLD.kitchenEnd + WORLD.zagsX) / 2, 0.07, 0);
  scene.add(carpet);

  // --- Перекрёстки: асфальт, бордюры ---
  const roadTex = asphaltTexture();
  for (const cx of WORLD.crossings) {
    roadTex.repeat.set(1, 6);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 70),
      new THREE.MeshLambertMaterial({ color: 0xffffff, map: roadTex }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, 0.045, 0);
    scene.add(road);
    const kerbMat = mat(0xd8d2c6);
    for (const side of [-2.45, 2.45]) {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 26), kerbMat);
      kerb.position.set(cx + side, 0.07, 0);
      scene.add(kerb);
    }
  }
}


// Декор зон: столы и люстры зала, техника кухни, дома и фонари улицы
export function createDecor(scene) {
  const dummy = new THREE.Object3D();

  // ===== Свадебный зал: круглые столы с белыми скатертями =====
  const tables = [];
  for (let x = -10; x < WORLD.hallEnd - 4; x += 9) {
    for (const z of [-7.0, 7.0]) tables.push([x + (z > 0 ? 2.2 : 0), z]);
  }
  const clothMat = mat(0xfbf6ee);
  const cloths = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.05, 1.28, 0.92, 14), clothMat, tables.length);
  const tops = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.12, 1.12, 0.06, 14), mat(0xffd27a), tables.length);
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.32, 1), mat(0xf06a8c), tables.length);
  const chairGold = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.95, 0.12), mat(0xd9b25c), tables.length * 4);
  const chairSeat = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), mat(0xe6e0d6), tables.length * 4);
  const chairCush = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), mat(0xc0304a), tables.length * 4);
  tables.forEach(([x, z], i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, 0.46, z);
    dummy.updateMatrix();
    cloths.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 0.95, z);
    dummy.updateMatrix();
    tops.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.22, z);
    dummy.scale.set(1.2, 0.8, 1.2);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    dummy.scale.setScalar(1);
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + 0.4;
      const cx = x + Math.cos(a) * 1.75;
      const cz = z + Math.sin(a) * 1.75;
      const k = i * 4 + c;
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.position.set(cx + Math.cos(a) * 0.22, 0.78, cz + Math.sin(a) * 0.22);
      dummy.updateMatrix();
      chairGold.setMatrixAt(k, dummy.matrix);
      dummy.position.set(cx, 0.47, cz);
      dummy.updateMatrix();
      chairSeat.setMatrixAt(k, dummy.matrix);
      dummy.position.set(cx, 0.54, cz);
      dummy.updateMatrix();
      chairCush.setMatrixAt(k, dummy.matrix);
    }
  });
  for (const m of [cloths, tops, flowers, chairGold, chairSeat, chairCush]) {
    m.frustumCulled = false;
    scene.add(m);
  }

  // Венки цветов вдоль стен зала
  const garlandCount = Math.floor((WORLD.hallEnd + 24) / 7);
  const garland = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), mat(0xf29ab4), garlandCount * 2);
  const garlandLeaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 0), mat(0x4c9a5e), garlandCount * 2);
  for (let i = 0; i < garlandCount; i++) {
    for (let s = 0; s < 2; s++) {
      const z = s === 0 ? 8.6 : -8.6;
      const x = -26 + i * 7;
      dummy.rotation.set(i, i * 0.7, 0);
      dummy.position.set(x, 3.3, z);
      dummy.scale.set(1.9, 0.8, 0.9);
      dummy.updateMatrix();
      garlandLeaf.setMatrixAt(i * 2 + s, dummy.matrix);
      dummy.position.set(x, 3.4, z + (s === 0 ? -0.35 : 0.35));
      dummy.scale.set(1.5, 0.55, 0.5);
      dummy.updateMatrix();
      garland.setMatrixAt(i * 2 + s, dummy.matrix);
    }
  }
  scene.add(garlandLeaf, garland);

  // Люстры зала
  const glow = glowTexture();
  const chx = [];
  for (let x = 0; x < WORLD.hallEnd - 4; x += 12) {
    chx.push([x + 4, 0]);
    chx.push([x + 10, -4.6]);
    chx.push([x + 10, 4.6]);
  }
  const chRod = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 5), mat(0xd9b25c), chx.length);
  const chBody = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), chx.length);
  const chRing = new THREE.InstancedMesh(new THREE.TorusGeometry(0.72, 0.1, 6, 12), mat(0xe8bf63), chx.length);
  const haloMat = new THREE.MeshBasicMaterial({
    map: glow,
    color: 0xffd189,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const chHalo = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), haloMat, chx.length);
  chx.forEach(([x, z], i) => {
    const y = 6.9 + (z === 0 ? 0.5 : 0.2);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.position.set(x, y + 1.5, z);
    dummy.updateMatrix();
    chRod.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, y + 0.3, z);
    dummy.updateMatrix();
    chBody.setMatrixAt(i, dummy.matrix);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    chRing.setMatrixAt(i, dummy.matrix);
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, y + 0.3, z);
    dummy.updateMatrix();
    chHalo.setMatrixAt(i, dummy.matrix);
  });
  scene.add(chRod, chBody, chRing, chHalo);

  // ===== Ресторанная кухня =====
  const kx1 = WORLD.hallEnd + 4;
  const kx2 = WORLD.kitchenEnd - 4;
  const counterXs = [];
  for (let x = kx1; x <= kx2; x += 4.6) counterXs.push(x);
  const nC = counterXs.length;
  const steel = mat(0xb9c3cb);
  const steelDark = mat(0x7b8791);
  const counterBodies = new THREE.InstancedMesh(new THREE.BoxGeometry(4.0, 1.0, 1.5), steel, nC * 2);
  const counterTops = new THREE.InstancedMesh(new THREE.BoxGeometry(4.05, 0.1, 1.65), steelDark, nC * 2);
  const pots = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.36, 0.62, 10), mat(0xc9723a), nC * 2);
  const potLids = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 10), mat(0xd9dde0), nC * 2);
  const burners = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10),
    new THREE.MeshBasicMaterial({ color: 0xff7a2a }),
    nC * 2,
  );
  const hoods = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 0.9, 2.4), steelDark, nC);
  for (let i = 0; i < nC; i++) {
    for (let s = 0; s < 2; s++) {
      const z = s === 0 ? 8.0 : -8.0;
      const k = i * 2 + s;
      const x = counterXs[i];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.position.set(x, 0.5, z);
      dummy.updateMatrix();
      counterBodies.setMatrixAt(k, dummy.matrix);
      dummy.position.set(x, 1.05, z);
      dummy.updateMatrix();
      counterTops.setMatrixAt(k, dummy.matrix);
      const burner = (i + s) % 2 === 0;
      if (burner) {
        dummy.position.set(x - 0.8, 1.115, z);
        dummy.updateMatrix();
        burners.setMatrixAt(k, dummy.matrix);
        dummy.position.set(x - 0.8, 1.45, z);
        dummy.updateMatrix();
        pots.setMatrixAt(k, dummy.matrix);
        dummy.position.set(x - 0.8, 1.79, z);
        dummy.updateMatrix();
        potLids.setMatrixAt(k, dummy.matrix);
      } else {
        dummy.position.set(x + 0.4, 1.45, z);
        dummy.updateMatrix();
        pots.setMatrixAt(k, dummy.matrix);
        dummy.position.set(x + 0.4, 1.79, z);
        dummy.updateMatrix();
        potLids.setMatrixAt(k, dummy.matrix);
        dummy.position.set(x, 1.12, z);
        dummy.scale.set(0.01, 0.01, 0.01);
        dummy.updateMatrix();
        burners.setMatrixAt(k, dummy.matrix);
      }
    }
    dummy.position.set(counterXs[i], 6.0, (i % 2 === 0 ? 8.1 : -8.1));
    dummy.updateMatrix();
    hoods.setMatrixAt(i, dummy.matrix);
  }
  scene.add(counterBodies, counterTops, pots, potLids, burners, hoods);

  // Подвешенные сковороды и лампы кухни
  const panCount = nC * 2;
  const pans = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 12), mat(0xb36a3c), panCount);
  const lampBodies = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 0.55, 10, 1, true), mat(0xdde2e5), nC);
  const lampGlow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), nC);
  for (let i = 0; i < nC; i++) {
    for (let s = 0; s < 2; s++) {
      const x = counterXs[i] + (s === 0 ? -1.0 : 1.0);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.position.set(x, 5.2, s === 0 ? 8.4 : -8.4);
      dummy.updateMatrix();
      pans.setMatrixAt(i * 2 + s, dummy.matrix);
    }
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(counterXs[i], 7.6, 0);
    dummy.updateMatrix();
    lampBodies.setMatrixAt(i, dummy.matrix);
    dummy.position.set(counterXs[i], 7.25, 0);
    dummy.updateMatrix();
    lampGlow.setMatrixAt(i, dummy.matrix);
  }
  scene.add(pans, lampBodies, lampGlow);

  // ===== Улица: дома и фонари =====
  const btex = buildingTexture();
  const bTex = btex.clone();
  bTex.needsUpdate = true;
  bTex.repeat.set(1.6, 2.4);
  const houseMats = [0xf1dcc8, 0xe6d3e0, 0xd8e2ee, 0xf3e3bd, 0xe9d0c4].map(
    (c) => new THREE.MeshLambertMaterial({ color: c, map: bTex }),
  );
  // Дома — два instanced-вызова на всю улицу вместо десятков отдельных мешей
  const spots = [];
  for (let x = WORLD.kitchenEnd + 8; x < WORLD.zagsX - 6; x += 8.2) {
    for (const side of [-1, 1]) spots.push({ x, side, h: 11 + ((spots.length * 5) % 7) });
  }
  const houseMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: bTex });
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(7.2, 15, 6), houseMat, spots.length);
  const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(5.6, 2.6, 4), carMat, spots.length);
  const tint = new THREE.Color();
  const houseTints = [0xf1dcc8, 0xe6d3e0, 0xd8e2ee, 0xf3e3bd, 0xe9d0c4];
  spots.forEach(({ x, side, h }, i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h / 15, 1);
    dummy.position.set(x, h / 2, side * 12.2);
    dummy.updateMatrix();
    houses.setMatrixAt(i, dummy.matrix);
    houses.setColorAt(i, tint.setHex(houseTints[i % houseTints.length]));
    dummy.rotation.set(0, Math.PI / 4, 0);
    dummy.scale.set(1.05, 1, 1);
    dummy.position.set(x, h + 1.2, side * 12.2);
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
    roofs.setColorAt(i, tint.setHex(side > 0 ? 0x8a4a42 : 0x5a5f7a));
  });
  houses.instanceColor.needsUpdate = true;
  roofs.instanceColor.needsUpdate = true;
  scene.add(houses, roofs);

  // Фонари вдоль улицы
  const lx = [];
  for (let x = WORLD.kitchenEnd + 6; x < WORLD.endX - 4; x += 15) {
    for (const z of [-6.3, 6.3]) {
      if (WORLD.crossings.some((c) => Math.abs(c - x) < 4)) continue;
      lx.push([x, z]);
    }
  }
  const postMat = mat(0x3a3540);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 4.2, 6), postMat, lx.length);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), lx.length);
  const lHalo = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8, 2.8), haloMat, lx.length);
  lx.forEach(([x, z], i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.position.set(x, 2.1, z);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 4.35, z);
    dummy.updateMatrix();
    lamps.setMatrixAt(i, dummy.matrix);
    dummy.updateMatrix();
    lHalo.setMatrixAt(i, dummy.matrix);
  });
  scene.add(posts, lamps, lHalo);
}

// Машины на перекрёстках: едут поперёк трассы, жених ждёт окно в потоке
export function createCars(scene) {
  const carColors = [0xc0392b, 0x2c6fbb, 0xf2c14e, 0xf3f3f0, 0x2e9e6b, 0x7a4fb0, 0xe07a2f, 0x3a3f4a];
  const cars = [];
  let ci = 0;
  for (const cx of WORLD.crossings) {
    for (let lane = 0; lane < 2; lane++) {
      const dir = lane === 0 ? 1 : -1;
      const x = cx + (lane === 0 ? -1.0 : 1.0);
      const mesh = createCarMesh(carColors[ci++ % carColors.length]);
      mesh.position.set(x, 0, 0);
      mesh.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      scene.add(mesh);
      const startZ = lane === 0 ? -15 : -15 + WORLD.carWrap - WORLD.carSpeed * WORLD.carStagger;
      cars.push({
        mesh,
        x,
        z: startZ,
        dir,
        speed: WORLD.carSpeed,
        halfX: 0.88,
        halfZ: 1.85,
        crossing: cx,
        lane,
        startZ,
      });
    }
  }
  return cars;
}

const carMat = new THREE.MeshLambertMaterial({ vertexColors: true });

function createCarMesh(color) {
  const parts = [];
  parts.push(coloredPart(new THREE.BoxGeometry(3.5, 0.72, 1.62), color, 0, 0.68, 0));
  parts.push(coloredPart(new THREE.BoxGeometry(1.9, 0.62, 1.42), color, -0.15, 1.28, 0));
  parts.push(coloredPart(new THREE.BoxGeometry(1.7, 0.44, 1.46), 0x9fc4d8, -0.15, 1.3, 0));
  parts.push(coloredPart(new THREE.BoxGeometry(0.2, 0.3, 1.5), color, 1.72, 0.55, 0));
  parts.push(coloredPart(new THREE.BoxGeometry(0.2, 0.3, 1.5), color, -1.72, 0.55, 0));
  for (const sx of [-1.1, 1.1]) {
    for (const sz of [-0.82, 0.82]) {
      parts.push(coloredPart(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10), 0x1b1b22, sx, 0.36, sz, Math.PI / 2, 0, 0));
    }
  }
  for (const sz of [-0.52, 0.52]) {
    parts.push(coloredPart(new THREE.BoxGeometry(0.08, 0.18, 0.34), 0xfff2b8, 1.78, 0.74, sz));
    parts.push(coloredPart(new THREE.BoxGeometry(0.08, 0.18, 0.34), 0xd02828, -1.78, 0.74, sz));
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return new THREE.Mesh(merged, carMat);
}

const carTime = { last: 0 };

export function updateCars(cars, ts, heroX) {
  const dt = Math.min(0.1, Math.max(0, ts - carTime.last));
  carTime.last = ts;
  const wrap = WORLD.carWrap;
  for (const car of cars) {
    car.z += car.dir * car.speed * dt;
    if (car.z > wrap / 2) car.z -= wrap;
    if (car.z < -wrap / 2) car.z += wrap;
    car.mesh.position.z = car.z;
    car.mesh.visible = Math.abs(car.crossing - heroX) < 55;
  }
}


// Деталь препятствия/машины: геометрия + цвет в вершинах, чтобы всё слилось в один draw call
function coloredPart(geoIn, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  // mergeGeometries требует одинаковый набор атрибутов и индексацию: всё приводим к неиндексированному виду
  const geo = geoIn.index ? geoIn.toNonIndexed() : geoIn;
  const c = new THREE.Color(color);
  const pos = geo.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  for (let i = 0; i < pos.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
  geo.setAttribute('color', colors);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1),
  );
  geo.applyMatrix4(m);
  return geo;
}

function buildParts(parts) {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return new THREE.Mesh(merged, carMat);
}

const obstacleCache = new Map();

function buildObstacle(type) {
  const P = coloredPart;
  const parts = [];
  if (type === 'table') {
    parts.push(P(new THREE.CylinderGeometry(0.78, 0.95, 0.86, 14), 0xfbf6ee, 0, 0.43, 0));
    parts.push(P(new THREE.TorusGeometry(0.88, 0.05, 6, 14), 0xe8bf63, 0, 0.86, 0, Math.PI / 2));
    parts.push(P(new THREE.IcosahedronGeometry(0.28, 1), 0xf06a8c, 0, 1.08, 0));
    parts.push(P(new THREE.IcosahedronGeometry(0.2, 0), 0xffd27a, 0.22, 1.0, 0.14));
  } else if (type === 'banquet') {
    parts.push(P(new THREE.BoxGeometry(1.5, 0.86, 1.9), 0xfbf6ee, 0, 0.43, 0));
    parts.push(P(new THREE.BoxGeometry(1.6, 0.08, 2.02), 0xffd27a, 0, 0.9, 0));
    for (let z = -0.7; z <= 0.7; z += 0.7) {
      parts.push(P(new THREE.IcosahedronGeometry(0.26, 1), 0xf06a8c, 0, 1.1, z));
      parts.push(P(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 6), 0xffe8b0, 0.35, 1.14, z));
    }
  } else if (type === 'chairs') {
    for (let z = -0.75; z <= 0.75; z += 0.5) {
      parts.push(P(new THREE.BoxGeometry(0.72, 0.1, 0.42), 0xf2ede4, 0, 0.5, z));
      parts.push(P(new THREE.BoxGeometry(0.64, 0.05, 0.34), 0xb3233a, 0, 0.57, z));
      parts.push(P(new THREE.BoxGeometry(0.1, 0.95, 0.42), 0xd9b25c, -0.36, 0.75, z));
      parts.push(P(new THREE.BoxGeometry(0.08, 0.5, 0.06), 0xd9b25c, 0.31, 0.25, z - 0.16));
      parts.push(P(new THREE.BoxGeometry(0.08, 0.5, 0.06), 0xd9b25c, 0.31, 0.25, z + 0.16));
    }
  } else if (type === 'flowers') {
    parts.push(P(new THREE.IcosahedronGeometry(0.62, 1), 0x3f8e54, 0, 0.62, 0));
    const bl = [0xf06a8c, 0xffd27a, 0xffffff, 0xe0405e];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      parts.push(P(new THREE.IcosahedronGeometry(0.24, 0), bl[i % 4], Math.cos(a) * 0.42, 0.85 + (i % 3) * 0.12, Math.sin(a) * 0.55));
    }
  } else if (type === 'cake') {
    parts.push(P(new THREE.CylinderGeometry(0.62, 0.66, 0.5, 14), 0xfff8ef, 0, 0.25, 0));
    parts.push(P(new THREE.CylinderGeometry(0.46, 0.5, 0.45, 14), 0xfff1e2, 0, 0.72, 0));
    parts.push(P(new THREE.CylinderGeometry(0.3, 0.34, 0.4, 14), 0xfff8ef, 0, 1.14, 0));
    parts.push(P(new THREE.TorusGeometry(0.62, 0.045, 6, 14), 0xf06a8c, 0, 0.32, 0, Math.PI / 2));
    parts.push(P(new THREE.TorusGeometry(0.46, 0.04, 6, 14), 0xe8bf63, 0, 0.78, 0, Math.PI / 2));
    parts.push(P(new THREE.SphereGeometry(0.14, 8, 6), 0xe8bf63, 0, 1.48, 0));
  } else if (type === 'barrel') {
    parts.push(P(new THREE.CylinderGeometry(0.5, 0.54, 0.95, 12), 0x8a5a33, 0, 0.48, 0));
    parts.push(P(new THREE.TorusGeometry(0.52, 0.045, 6, 12), 0x4c4f58, 0, 0.25, 0, Math.PI / 2));
    parts.push(P(new THREE.TorusGeometry(0.52, 0.045, 6, 12), 0x4c4f58, 0, 0.74, 0, Math.PI / 2));
    parts.push(P(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 12), 0xa06c3f, 0, 0.97, 0));
  } else if (type === 'pot') {
    parts.push(P(new THREE.CylinderGeometry(0.6, 0.54, 0.86, 12), 0xb9c3cb, 0, 0.43, 0));
    parts.push(P(new THREE.CylinderGeometry(0.64, 0.64, 0.08, 12), 0x8f9aa3, 0, 0.9, 0));
    parts.push(P(new THREE.SphereGeometry(0.1, 6, 5), 0x3a3f4a, 0, 1.0, 0));
    for (const z of [-0.64, 0.64]) {
      parts.push(P(new THREE.TorusGeometry(0.13, 0.04, 5, 8), 0x7b8791, 0, 0.68, z));
    }
  } else if (type === 'counter') {
    parts.push(P(new THREE.BoxGeometry(1.4, 0.95, 2.0), 0xb9c3cb, 0, 0.48, 0));
    parts.push(P(new THREE.BoxGeometry(1.52, 0.08, 2.1), 0x7b8791, 0, 0.99, 0));
    parts.push(P(new THREE.CylinderGeometry(0.3, 0.26, 0.42, 10), 0xc9723a, 0.1, 1.24, -0.4));
    parts.push(P(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10), 0xdfe3e6, 0.1, 1.48, -0.4));
    parts.push(P(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 10), 0xff7a2a, -0.15, 1.04, 0.5));
  } else if (type === 'crate') {
    parts.push(P(new THREE.BoxGeometry(1.2, 0.78, 1.2), 0xa9793f, 0, 0.39, 0));
    parts.push(P(new THREE.BoxGeometry(1.28, 0.1, 0.12), 0x7d5528, 0, 0.8, 0.5));
    parts.push(P(new THREE.BoxGeometry(1.28, 0.1, 0.12), 0x7d5528, 0, 0.8, -0.5));
    parts.push(P(new THREE.IcosahedronGeometry(0.2, 0), 0xd94f3a, 0.1, 0.85, 0.2));
    parts.push(P(new THREE.IcosahedronGeometry(0.2, 0), 0x4f9a4a, -0.15, 0.85, -0.15));
    parts.push(P(new THREE.IcosahedronGeometry(0.18, 0), 0xe8a13a, 0.2, 0.85, -0.3));
  } else if (type === 'stove') {
    parts.push(P(new THREE.BoxGeometry(1.1, 1.05, 1.4), 0x59616b, 0, 0.52, 0));
    parts.push(P(new THREE.BoxGeometry(1.2, 0.2, 1.5), 0x2f343c, 0, 1.12, 0));
    parts.push(P(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 10), 0xff7a2a, 0, 1.24, -0.35));
    parts.push(P(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 10), 0xffb03a, 0, 1.24, 0.35));
    parts.push(P(new THREE.BoxGeometry(0.95, 0.55, 1.2), 0x7b8791, 0, 1.55, 0));
    parts.push(P(new THREE.BoxGeometry(0.6, 0.25, 0.9), 0x9aa5ad, 0, 1.95, 0));
  } else if (type === 'planter') {
    parts.push(P(new THREE.BoxGeometry(1.1, 0.7, 1.2), 0xb9ada0, 0, 0.35, 0));
    parts.push(P(new THREE.BoxGeometry(1.2, 0.1, 1.3), 0xa09384, 0, 0.72, 0));
    parts.push(P(new THREE.IcosahedronGeometry(0.5, 1), 0x3f8e54, 0, 0.95, 0));
    const bl = [0xffffff, 0xf06a8c, 0xffd27a];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.push(P(new THREE.IcosahedronGeometry(0.18, 0), bl[i % 3], Math.cos(a) * 0.36, 1.1, Math.sin(a) * 0.42));
    }
  } else if (type === 'bench') {
    parts.push(P(new THREE.BoxGeometry(0.78, 0.1, 1.9), 0x9a6a3c, 0, 0.5, 0));
    parts.push(P(new THREE.BoxGeometry(0.76, 0.1, 1.9), 0xa97a48, -0.02, 0.68, 0));
    parts.push(P(new THREE.BoxGeometry(0.14, 0.95, 1.9), 0x7d5528, -0.34, 0.98, 0));
    parts.push(P(new THREE.BoxGeometry(0.78, 0.1, 1.9), 0x9a6a3c, -0.02, 0.26, 0));
    for (const z of [-0.8, 0.8]) {
      parts.push(P(new THREE.BoxGeometry(0.7, 0.5, 0.1), 0x35363e, 0, 0.25, z));
    }
  } else if (type === 'barrier') {
    parts.push(P(new THREE.BoxGeometry(0.42, 0.22, 1.95), 0xf2f0e8, 0, 0.86, 0));
    for (let z = -0.8; z <= 0.8; z += 0.64) {
      parts.push(P(new THREE.BoxGeometry(0.46, 0.24, 0.3), 0xd23c34, 0, 0.86, z));
    }
    for (const z of [-0.8, 0.8]) {
      parts.push(P(new THREE.BoxGeometry(0.5, 0.9, 0.12), 0x6b7078, 0, 0.45, z));
      parts.push(P(new THREE.BoxGeometry(0.7, 0.1, 0.24), 0x6b7078, 0, 0.05, z));
    }
  } else if (type === 'planterTall') {
    parts.push(P(new THREE.CylinderGeometry(0.62, 0.75, 0.85, 10), 0xb9ada0, 0, 0.43, 0));
    parts.push(P(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 8), 0x7a5230, 0, 1.6, 0));
    parts.push(P(new THREE.IcosahedronGeometry(0.95, 1), 0x3f8e54, 0, 2.9, 0));
    parts.push(P(new THREE.IcosahedronGeometry(0.7, 1), 0x4fa562, 0.25, 3.5, 0.2));
  } else {
    parts.push(P(new THREE.BoxGeometry(1.2, 0.8, 1.2), 0xb9c3cb, 0, 0.4, 0));
  }
  return buildParts(parts);
}

export function createObstacleMesh(scene, type) {
  if (!obstacleCache.has(type)) obstacleCache.set(type, buildObstacle(type));
  const mesh = obstacleCache.get(type).clone();
  scene.add(mesh);
  return mesh;
}

// Торжественная арка алтаря, Загс, невеста и гости
export function createZags(scene) {
  const zx = WORLD.zagsX;
  const ax = WORLD.altarX;
  const white = mat(0xf7f1e6);
  const gold = mat(0xe8bf63);

  // Само здание ЗАГСа
  const body = new THREE.Mesh(new THREE.BoxGeometry(9, 12, 19), white);
  body.position.set(zx + 4.5, 6, 0);
  scene.add(body);
  // колонны
  const colGeo = new THREE.CylinderGeometry(0.34, 0.4, 9.2, 10);
  const capGeo = new THREE.BoxGeometry(1.0, 0.4, 1.0);
  for (let z = -6.6; z <= 6.6; z += 2.64) {
    const col = new THREE.Mesh(colGeo, white);
    col.position.set(zx - 0.55, 4.6, z);
    scene.add(col);
    const cap = new THREE.Mesh(capGeo, gold);
    cap.position.set(zx - 0.55, 9.3, z);
    scene.add(cap);
    const base = new THREE.Mesh(capGeo, gold);
    base.position.set(zx - 0.55, 0.2, z);
    scene.add(base);
  }
  // антаблемент и фронтон
  const arch = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 16.5), white);
  arch.position.set(zx - 0.3, 10.2, 0);
  scene.add(arch);
  const tri = new THREE.Shape();
  tri.moveTo(-8.2, 0);
  tri.lineTo(8.2, 0);
  tri.lineTo(0, 3.4);
  tri.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: false });
  pedGeo.rotateY(Math.PI / 2);
  pedGeo.translate(zx + 0.9, 10.95, 0);
  const ped = new THREE.Mesh(pedGeo, white);
  scene.add(ped);
  const pedTrim = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 17), gold);
  pedTrim.position.set(zx - 0.3, 11.05, 0);
  scene.add(pedTrim);

  // Вывеска «ЗАГС»
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.4),
    new THREE.MeshBasicMaterial({ map: signTexture('ЗАГС'), transparent: true }),
  );
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(zx - 0.36, 8.55, 0);
  scene.add(sign);

  // Вход: тёмный проём с тёплым светом и золотые створки
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.6), new THREE.MeshBasicMaterial({ color: 0x5e1c2a }));
  doorGlow.rotation.y = -Math.PI / 2;
  doorGlow.position.set(zx - 0.02, 4.0, 0);
  scene.add(doorGlow);
  for (const z of [-1.62, 1.62]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.8, 0.3), gold);
    frame.position.set(zx - 0.05, 4.0, z);
    scene.add(frame);
  }
  const doorTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 3.6), gold);
  doorTop.position.set(zx - 0.05, 6.9, 0);
  scene.add(doorTop);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.5, 1.5), mat(0xb3202f));
    leaf.position.set(zx - 0.1, 4.0, s * 2.45);
    leaf.rotation.y = s * -0.5;
    scene.add(leaf);
  }
  // ступени
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 9 - i * 1.2), mat(0xe7dfd2));
    step.position.set(zx - 2.6 + i * 0.5, 0.07 + (2 - i) * 0.14, 0);
    scene.add(step);
  }
  const carpets = mat(0xb3202f);
  for (let i = 0; i < 3; i++) {
    const cs = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.02, 2.2), carpets);
    cs.position.set(zx - 2.6 + i * 0.5, 0.15 + (2 - i) * 0.14, 0);
    scene.add(cs);
  }

  // Алтарь: цветочная арка, столик и кольца
  const altarGroup = new THREE.Group();
  altarGroup.position.set(ax, 0, 0);
  scene.add(altarGroup);
  const pillarGeo = new THREE.CylinderGeometry(0.14, 0.18, 4.4, 8);
  for (const z of [-1.7, 1.7]) {
    const p = new THREE.Mesh(pillarGeo, gold);
    p.position.set(0, 2.2, z);
    altarGroup.add(p);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.2, 8), white);
    foot.position.set(0, 0.1, z);
    altarGroup.add(foot);
  }
  const arcGeo = new THREE.TorusGeometry(1.7, 0.13, 8, 24, Math.PI);
  const arc = new THREE.Mesh(arcGeo, gold);
  arc.rotation.y = Math.PI / 2;
  arc.position.set(0, 4.4, 0);
  altarGroup.add(arc);
  const roses = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 0), mat(0xf06a8c), 22);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.26, 0), mat(0x3f8e54), 22);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 22; i++) {
    const a = (i / 21) * Math.PI;
    const r = 1.72;
    dummy.position.set(0, 4.4 + Math.sin(a) * r, Math.cos(a) * r);
    dummy.rotation.set(i, i * 0.6, 0);
    dummy.scale.set(1.3, 0.8, 0.9);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0.12, 4.42 + Math.sin(a) * r, Math.cos(a) * r);
    dummy.scale.setScalar(0.9 + (i % 3) * 0.15);
    dummy.updateMatrix();
    roses.setMatrixAt(i, dummy.matrix);
  }
  altarGroup.add(leaves, roses);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.9, 10), white);
  stand.position.set(1.4, 0.45, 0);
  altarGroup.add(stand);
  const standTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 10), gold);
  standTop.position.set(1.4, 0.94, 0);
  altarGroup.add(standTop);

  // Золотые кольца — их «поднимают» в финале
  const rings = new THREE.Group();
  const ringMat = mat(0xffd257);
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 10, 22), ringMat);
  r1.position.z = -0.3;
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 10, 22), ringMat);
  r2.position.z = 0.3;
  rings.add(r1, r2);
  rings.position.set(1.0, 3.0, 0);
  altarGroup.add(rings);

  // Гости по обе стороны дорожки
  const guestSpots = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const x = WORLD.endX - 6 + c * 3.2 - r * 0.5;
      const z = (2.7 + r * 0.95) * (r % 2 === 0 ? 1 : -1);
      guestSpots.push([x, z, r % 2 === 0 ? -1 : 1, (c + r) % 3]);
    }
  }
  const dressColors = [0x3b4a6b, 0xb3233a, 0x2f6f5a, 0xe0d6ee, 0x6b4a8a, 0xc98a3a, 0x2c6fbb, 0xf0e4d0];
  const bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.46, 1.35, 8), new THREE.MeshLambertMaterial({ vertexColors: false, color: 0xffffff }), guestSpots.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xffd2ad), guestSpots.length);
  const hair = new THREE.InstancedMesh(new THREE.SphereGeometry(0.215, 10, 8), mat(0x4a3222), guestSpots.length);
  const col = new THREE.Color();
  const armParts = [];
  guestSpots.forEach(([x, z, rotY, ci], i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.position.set(x, 0.7, z);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    bodies.setColorAt(i, col.setHex(dressColors[(ci + i) % dressColors.length]));
    dummy.position.set(x, 1.62, z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 1.7, z);
    dummy.scale.set(1, 0.75, 1);
    dummy.updateMatrix();
    hair.setMatrixAt(i, dummy.matrix);
    dummy.scale.setScalar(1);
    // руки к дорожке — все в одном меше
    armParts.push(coloredPart(new THREE.BoxGeometry(0.14, 0.7, 0.16), dressColors[(ci + i) % dressColors.length], x, 1.25, z - rotY * 0.34));
  });
  bodies.instanceColor.needsUpdate = true;
  scene.add(bodies, heads, hair, buildParts(armParts));

  return { rings, archGroup: altarGroup, arch, zagsX: zx };
}

// Невеста в белом платье
export function createBride(scene) {
  const bride = new THREE.Group();
  const dressMat = mat(0xfff3f6);
  const pinkMat = mat(0xff8fb1);
  const skinMat = mat(0xffd7b8);
  const gold = mat(0xe8bf63);

  const skirt = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.05, 16, 2), dressMat);
  skirt.position.y = 1.02;
  bride.add(skirt);
  const lace = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.09, 6, 16), mat(0xffd6e2));
  lace.rotation.x = Math.PI / 2;
  lace.position.y = 0.22;
  bride.add(lace);
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.86, 12), dressMat);
  bodice.position.y = 2.36;
  bride.add(bodice);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 14), gold);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.96;
  bride.add(belt);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 8), skinMat);
  neck.position.y = 2.86;
  bride.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12), skinMat);
  head.position.y = 3.16;
  bride.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.305, 16, 12), mat(0x8a5a2e));
  hair.position.set(-0.03, 3.22, 0);
  hair.scale.set(1, 0.82, 1.02);
  bride.add(hair);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x8a5a2e));
  bun.position.set(-0.28, 3.12, 0);
  bride.add(bun);
  const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 12, Math.PI), gold);
  tiara.position.set(0.04, 3.36, 0);
  tiara.rotation.z = -0.25;
  bride.add(tiara);
  const eyesMat = new THREE.MeshBasicMaterial({ color: 0x3a2a22 });
  for (const z of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), eyesMat);
    eye.position.set(0.26, 3.19, z);
    bride.add(eye);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 5, 10, Math.PI), mat(0xc0455a));
  smile.position.set(0.27, 3.06, 0);
  smile.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  bride.add(smile);

  const bouquet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), pinkMat);
  bouquet.position.set(0.42, 2.3, 0);
  bride.add(bouquet);
  const bFlowers = [
    [0.52, 2.44, 0.1, 0xffffff],
    [0.5, 2.18, -0.12, 0xffd27a],
    [0.36, 2.5, -0.06, 0xf06a8c],
  ];
  for (const [x, y, z, c] of bFlowers) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), mat(c));
    f.position.set(x, y, z);
    bride.add(f);
  }

  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 2.62, s * 0.34);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.72, 4, 8), skinMat);
    arm.position.y = -0.42;
    pivot.add(arm);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), dressMat);
    puff.position.y = 0;
    pivot.add(puff);
    pivot.rotation.x = s * 0.55;
    bride.add(pivot);
    arms.push(pivot);
  }

  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 1.7, 1, 4),
    new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  veil.position.set(-0.3, 2.5, 0);
  veil.rotation.y = Math.PI / 2;
  veil.rotation.z = -0.12;
  bride.add(veil);

  bride.userData = { arms };
  scene.add(bride);
  return { group: bride, arms };
}

// Жених: тёмно-синий костюм, белая рубашка, бордовый галстук-бабочка и бутоньерка
export function createHero(scene) {
  const hero = new THREE.Group();
  const suitTex = clothTexture('#2a3554', '#161d36', '#55689a');
  const suitDarkTex = clothTexture('#1f2740', '#10162a', '#3c4a70');
  const suit = new THREE.MeshLambertMaterial({ color: 0xffffff, map: suitTex });
  const suitDark = new THREE.MeshLambertMaterial({ color: 0xffffff, map: suitDarkTex });
  const shirt = mat(0xffffff);
  const skin = mat(0xffd2ad);
  const faceMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: faceTexture() });
  const hairMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: clothTexture('#5a3a24', '#35200f', '#8a5c3a') });
  const shoe = mat(0x14141c);
  const tie = mat(0xb31b34);
  const gold = mat(0xf2c457);
  const roseMat = mat(0xe0314f);
  const leafMat = mat(0x3f8f4a);

  // Ноги: брюки и туфли
  hero.legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0, 1.02, side * 0.17);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.42, 4, 10), suitDark);
    thigh.position.y = -0.24;
    leg.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.5;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 4, 10), suitDark);
    shin.position.y = -0.18;
    knee.add(shin);
    const shoeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.26), shoe);
    shoeMesh.position.set(0.1, -0.45, 0);
    knee.add(shoeMesh);
    leg.add(knee);
    hero.add(leg);
    hero.legs.push(leg);
  }

  // Пиджак: полы и торс
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.64, 14, 1, true), suitDark);
  skirt.material.side = THREE.DoubleSide;
  skirt.position.y = 1.22;
  hero.add(skirt);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.5, 6, 12), suit);
  torso.position.y = 1.64;
  hero.add(torso);

  // Белая рубашка на груди, бабочка, пуговицы, бутоньерка
  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.2), shirt);
  shirtFront.position.set(0.32, 1.83, 0);
  hero.add(shirtFront);
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), tie);
  bowCenter.position.set(0.37, 1.96, 0);
  hero.add(bowCenter);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.17, 6), tie);
    wing.rotation.x = side * (Math.PI / 2);
    wing.position.set(0.37, 1.96, side * 0.13);
    hero.add(wing);
  }
  for (const y of [1.58, 1.44, 1.3]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), gold);
    btn.position.set(0.35, y, 0.07);
    hero.add(btn);
  }
  const rose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), roseMat);
  rose.position.set(0.34, 1.86, 0.23);
  hero.add(rose);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), leafMat);
  leaf.scale.set(1, 0.4, 1.4);
  leaf.position.set(0.34, 1.79, 0.25);
  hero.add(leaf);
  // лацканы
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.11), suitDark);
    lapel.position.set(0.345, 1.8, side * 0.14);
    lapel.rotation.x = side * -0.35;
    hero.add(lapel);
  }

  // Руки: рукава, белые манжеты, кисти
  hero.arms = [];
  hero.forearms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(0, 1.94, side * 0.44);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), suit);
    arm.add(shoulder);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.4, 4, 10), suit);
    sleeve.position.y = -0.26;
    arm.add(sleeve);
    const elbow = new THREE.Group();
    elbow.position.y = -0.54;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.3, 4, 10), suit);
    forearm.position.y = -0.18;
    elbow.add(forearm);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 10), shirt);
    cuff.position.y = -0.36;
    elbow.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skin);
    hand.position.y = -0.45;
    elbow.add(hand);
    arm.add(elbow);
    hero.add(arm);
    hero.arms.push(arm);
    hero.forearms.push(elbow);
  }

  // Голова, причёска, глаза, улыбка
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), faceMat);
  head.position.y = 2.32;
  hero.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.325, 18, 14), hairMat);
  hair.position.set(-0.035, 2.4, 0);
  hair.scale.set(1, 0.86, 1.03);
  hero.add(hair);
  const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), hairMat);
  quiff.position.set(0.15, 2.58, 0.02);
  quiff.scale.set(1.15, 0.65, 1.15);
  hero.add(quiff);
  const dark = new THREE.MeshBasicMaterial({ color: 0x2b1c14 });
  for (const z of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), dark);
    eye.position.set(0.285, 2.35, z);
    hero.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, 0.13), hairMat);
    brow.position.set(0.3, 2.46, z);
    brow.rotation.x = z > 0 ? -0.12 : 0.12;
    hero.add(brow);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 5, 10, Math.PI), mat(0xc0455a));
  smile.position.set(0.285, 2.22, 0);
  smile.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  hero.add(smile);

  // Фалды фрака развеваются за спиной
  const capePivot = new THREE.Group();
  capePivot.position.set(-0.26, 1.56, 0);
  const tailGeo = new THREE.PlaneGeometry(0.78, 0.95, 2, 4);
  tailGeo.translate(0, -0.475, 0);
  const tail = new THREE.Mesh(
    tailGeo,
    new THREE.MeshLambertMaterial({ map: suitDarkTex, side: THREE.DoubleSide }),
  );
  tail.rotation.y = Math.PI / 2;
  capePivot.add(tail);
  hero.add(capePivot);

  scene.add(hero);
  return { group: hero, legs: hero.legs, arms: hero.arms, forearms: hero.forearms, capePivot, torso };
}

// Букет-сердце для сбора
export function createHeartMesh(glowTex, gold = false) {
  const geo = new THREE.IcosahedronGeometry(0.3, 1);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({
      color: gold ? 0xffcf4a : 0xf05a86,
      emissive: gold ? 0x7a5200 : 0x6a1030,
      emissiveIntensity: 0.55,
    }),
  );
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: gold ? 0xffd86a : 0xff8fb1,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.scale.set(1.6, 1.6, 1);
  mesh.add(halo);
  return mesh;
}

// Лепестки, летящие вдоль трассы
export function createPetals(scene) {
  const count = 90;
  const geo = new THREE.PlaneGeometry(0.22, 0.14);
  const material = new THREE.MeshBasicMaterial({
    color: 0xffc2d4,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const seeds = [];
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < count; i++) {
    seeds.push({
      x: rnd() * 60,
      y: rnd() * 6,
      z: (rnd() - 0.5) * 14,
      phase: rnd() * 6.28,
      speed: 0.3 + rnd() * 0.5,
    });
  }
  const dummy = new THREE.Object3D();
  const span = 60;
  return (ts, heroX) => {
    for (let i = 0; i < count; i++) {
      const p = seeds[i];
      let x = p.x - ((ts * p.speed) % span);
      if (x < 0) x += span;
      const wx = heroX - 10 + x;
      dummy.position.set(wx, p.y + Math.sin(ts * 1.2 + p.phase) * 0.4, p.z + Math.cos(ts * 0.8 + p.phase) * 0.5);
      dummy.rotation.set(ts * 1.5 + p.phase, ts * 0.9 + p.phase, ts * 1.1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}
