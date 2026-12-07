// =========================================================================
// お台場：湾の上で動くもの・遠くに見えるもの
//   1. 羽田へ降りていく旅客機（着陸灯の白い光・赤緑の航行灯・白いストロボ）が、間を空けて空を横切る
//   2. 台場〜青海の夜は、ときどき湾の上に花火が上がる（3発ぶんを使い回す。乱数なし）
//   3. 吊り橋の遠景：橋を渡ったあとの台場〜有明・湾岸線でも、左手の海の向こうに
//      ライトアップした吊り橋（主塔・ケーブルの灯りの列・桁の灯り）が見える
//   4. 湾岸線の空白区間：恐竜の形のトラス橋と、その下をゆっくり進むコンテナ船
//   空と遠景（1〜3）は曲率シェーダーの対象外（遠景スカイラインと同じ扱い）。毎フレームの生成はない。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, addBoxToGeoList, mergeGeos, aviationBeaconMat } from '../../materials.js';
import { skylineNoCurveMeshes } from '../../bayshoreSkyline.js';
import { BAYSHORE_SECTIONS, sectionIndexAt, placeOnCourse } from '../../bayshoreSections.js';
import { MOODS } from '../../config.js';
import { state } from '../../state.js';
import { applyFogScale } from '../../materials/fogScale.js';
import { hash01 } from '../variety.js';

export const GATE_BRIDGE_POS = 4120;

// ---------- 1. 旅客機 ----------
const PLANE_COUNT = 3;
const PLANE_PERIOD = 42;     // 1機が空を横切る秒数（＋間隔）
function buildPlanes(group, noCurve) {
  const planes = [];
  const landing = makeHDRNeonMat(0xfff4dc, 3.0);
  const red = makeHDRNeonMat(0xff2030, 2.4), green = makeHDRNeonMat(0x30ff70, 2.2);
  const strobe = makeHDRNeonMat(0xffffff, 4.0);
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x1a1d28 });
  [landing, red, green, strobe, bodyMat].forEach(m => { m.fog = false; });
  for (let i = 0; i < PLANE_COUNT; i++) {
    const p = new THREE.Group();
    const body = [];
    addBoxToGeoList(body, 1.4, 1.4, 14, 0, 0, 0);
    addBoxToGeoList(body, 15, 0.25, 2.6, 0, -0.2, 1);
    addBoxToGeoList(body, 5, 0.2, 1.4, 0, 0.3, 6.2);
    addBoxToGeoList(body, 0.2, 2.6, 1.8, 0, 1.6, 6.4);
    const parts = [
      new THREE.Mesh(mergeGeos(body), bodyMat),
      new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), landing),
      new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), red),
      new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), green),
      new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 4), strobe)
    ];
    parts[1].position.set(0, -0.6, -7.6);
    parts[2].position.set(-7.5, -0.2, 1);
    parts[3].position.set(7.5, -0.2, 1);
    parts[4].position.set(0, 2.9, 7.2);
    parts.forEach(m => { p.add(m); noCurve.push(m); });
    p.userData.strobe = parts[4];
    group.add(p);
    planes.push(p);
  }
  return planes;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function updatePlanes(planes, elapsed) {
  for (let i = 0; i < planes.length; i++) {
    const p = planes[i];
    const t = ((elapsed + i * PLANE_PERIOD / PLANE_COUNT) % PLANE_PERIOD) / PLANE_PERIOD;
    // 左奥の高い所から、右手前へ下りながら横切る（最後の 15% は画面外で待つ）
    const u = t / 0.85;
    p.visible = u < 1;
    if (!p.visible) continue;
    const lane = i % 2 === 0 ? 0 : 60;
    _a.set(-640, 190 - lane * 0.4, -760 + lane);
    _b.set(520, 95 - lane * 0.3, -560 + lane);
    p.position.lerpVectors(_a, _b, u);
    // Object3D.lookAt は +z を始点へ向けるので、機首の -z は進行方向になる。
    p.lookAt(_a);
    p.userData.strobe.visible = ((elapsed * 1.25 + i * 0.37) % 1) < 0.08;
  }
}

// ---------- 2. 花火 ----------
const BURSTS = 3, PARTICLES = 150, BURST_LIFE = 2.8, BURST_EVERY = 3.2;
const FIREWORK_COLORS = [0xff4fc6, 0x7ad8ff, 0xffd060, 0xb0ff80, 0xff7040, 0xffffff];
function buildFireworks(group, noCurve) {
  const bursts = [];
  // 火の粉を丸くぼかす小さなテクスチャ（四角い点にしない）
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 32, 32);
  const spark = new THREE.CanvasTexture(c);
  for (let b = 0; b < BURSTS; b++) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(PARTICLES * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    // 粒ごとの飛ぶ向き（球面上に均等に、乱数なし）
    const dirs = new Float32Array(PARTICLES * 3);
    for (let k = 0; k < PARTICLES; k++) {
      const y = 1 - (k + 0.5) / PARTICLES * 2;
      const r = Math.sqrt(1 - y * y), th = k * 2.39996;
      const sp = 0.85 + 0.15 * Math.sin(k * 7.1);
      dirs[k * 3] = Math.cos(th) * r * sp; dirs[k * 3 + 1] = y * sp; dirs[k * 3 + 2] = Math.sin(th) * r * sp;
    }
    const mat = new THREE.PointsMaterial({ size: 6, sizeAttenuation: true, color: 0xffffff, transparent: true, map: spark,
      opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    pts.userData = { dirs, id: -1 };
    group.add(pts);
    noCurve.push(pts);
    bursts.push(pts);
  }
  return bursts;
}
const FIREWORK_SECTIONS = new Set(['daiba', 'aomi']);
function updateFireworks(bursts, elapsed, key) {
  const night = !MOODS[state.mood].daylight;
  const active = night && FIREWORK_SECTIONS.has(key);
  for (let b = 0; b < bursts.length; b++) {
    const pts = bursts[b];
    // b 番目の玉は BURST_EVERY 秒ずつずらして打ち上がる
    const cycle = BURST_EVERY * BURSTS;
    const local = (elapsed - b * BURST_EVERY) / cycle;
    const id = Math.floor(local);
    const age = (local - id) * cycle;
    if (!active || age > BURST_LIFE || id < 0) { pts.visible = false; continue; }
    pts.visible = true;
    const ud = pts.userData;
    if (ud.id !== id) {
      ud.id = id;
      const h = hash01(id, b);
      ud.cx = -140 - h * 100;
      ud.cy = 60 + hash01(id, b + 7) * 40;
      ud.cz = -200 - hash01(id, b + 13) * 140;
      ud.r = 26 + hash01(id, b + 21) * 18;
      pts.material.color.setHex(FIREWORK_COLORS[Math.floor(hash01(id, b + 29) * FIREWORK_COLORS.length)]);
    }
    const k = age / BURST_LIFE;
    const spread = ud.r * (1 - Math.pow(1 - Math.min(1, age / 0.9), 3));
    const drop = age * age * 2.4;
    const pos = pts.geometry.attributes.position.array, dirs = ud.dirs;
    for (let i = 0; i < PARTICLES; i++) {
      pos[i * 3] = ud.cx + dirs[i * 3] * spread;
      pos[i * 3 + 1] = ud.cy + dirs[i * 3 + 1] * spread - drop;
      pos[i * 3 + 2] = ud.cz + dirs[i * 3 + 2] * spread;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    pts.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    pts.material.size = 6 * (1 - k * 0.4);
  }
}

// ---------- 3. 吊り橋の遠景 ----------
// 橋の実物（周回 1,180m）が見えない区間で、左手の海の向こうに出す
function bridgeBackdropVisible(lapD) {
  return (lapD > 1560 && lapD < 3080) || lapD > 3640 || lapD < 420;
}
function buildBridgeBackdrop(group, noCurve) {
  const g = new THREE.Group();
  const fogScale = { value: 0.3 };
  const towerMat = applyFogScale(new THREE.MeshBasicMaterial({ color: 0xe8f0ff }), fogScale);
  const deckMat = applyFogScale(new THREE.MeshBasicMaterial({ color: 0x232838 }), fogScale);
  const cableLight = applyFogScale(makeHDRNeonMat(0xd8f2ff, 1.6), fogScale);
  const deckLight = applyFogScale(makeHDRNeonMat(0xffd28a, 1.5), fogScale);
  const beacon = aviationBeaconMat.clone();
  beacon.fog = false;
  const towers = [], deck = [], cables = [], dlights = [];
  const SPAN = 300, TOWER_H = 90;
  for (const tx of [-SPAN / 2, SPAN / 2]) {
    for (const tz of [-6, 6]) addBoxToGeoList(towers, 3.2, TOWER_H, 3.2, tx, TOWER_H / 2, tz);
    for (const ty of [30, 58, 84]) addBoxToGeoList(towers, 3, 3, 12, tx, ty, 0);
  }
  addBoxToGeoList(deck, SPAN * 2.2, 4, 16, 0, 22, 0);
  // ケーブル：主径間と側径間の放物線に沿って灯りを並べる
  for (const tz of [-6, 6]) {
    for (let x = -SPAN * 1.05; x <= SPAN * 1.05; x += 6) {
      let y;
      if (Math.abs(x) <= SPAN / 2) { const u = x / (SPAN / 2); y = 30 + (TOWER_H - 30) * u * u; }
      else { const u = (Math.abs(x) - SPAN / 2) / (SPAN * 0.55); y = TOWER_H - (TOWER_H - 26) * Math.sqrt(Math.min(1, u)); }
      addBoxToGeoList(cables, 1.0, 1.0, 1.0, x, y, tz);
    }
  }
  for (let x = -SPAN * 1.1; x <= SPAN * 1.1; x += 9) addBoxToGeoList(dlights, 1.6, 0.6, 0.6, x, 24.2, 8.2);
  const add = (list, mat) => { const m = new THREE.Mesh(mergeGeos(list), mat); g.add(m); noCurve.push(m); return m; };
  add(towers, towerMat); add(deck, deckMat); add(cables, cableLight); add(dlights, deckLight);
  for (const tx of [-SPAN / 2, SPAN / 2]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), beacon);
    b.position.set(tx, TOWER_H + 2, 0);
    g.add(b); noCurve.push(b);
  }
  // 左手の海の向こう、道路とほぼ平行に（少しこちらへ振る）
  g.position.set(-420, -6, -560);
  g.rotation.y = Math.PI / 2 - 0.5;
  group.add(g);
  return { group: g, beacon };
}

// ---------- 4. 湾岸線のトラス橋とコンテナ船 ----------
function buildGateBridge(group) {
  const g = new THREE.Group();
  g.name = 'odaiba-gate-bridge';
  const truss = [], deck = [], lights = [];
  const X0 = -120;  // 左手の海の上（道路から 120m 先から始まる）
  const L = 360, H = 46;
  // 恐竜が向かい合うような2つの山形のトラス（中央で低くつながる）
  const height = (u) => { const a = Math.abs(u - 0.5) * 2; return 12 + (H - 12) * Math.sin(Math.min(1, a / 0.75) * Math.PI) ** 0.8 * (a < 0.75 ? 1 : 0.6); };
  const N = 36;
  for (const z of [-7, 7]) {
    for (let k = 0; k < N; k++) {
      const u0 = k / N, u1 = (k + 1) / N;
      const x0 = X0 - u0 * L, x1 = X0 - u1 * L;
      const h0 = height(u0), h1 = height(u1);
      const mx = (x0 + x1) / 2, len = Math.abs(x1 - x0);
      // 上弦・下弦
      const ang = Math.atan2(h1 - h0, x1 - x0);
      addBoxToGeoList(truss, Math.hypot(len, h1 - h0) + 0.4, 0.9, 0.9, mx, 18 + (h0 + h1) / 2, z, 0, 0, ang);
      addBoxToGeoList(truss, len, 0.7, 0.7, mx, 17, z);
      // 斜材と鉛直材
      const columnH = h0 + 1; // 下弦 y=17 から上弦 y=18+h0 まで
      addBoxToGeoList(truss, 0.5, columnH, 0.5, x0, 17 + columnH / 2, z);
      const diagonalH = (k % 2 ? h0 : h1) + 1;
      const diag = Math.hypot(len, diagonalH);
      addBoxToGeoList(truss, diag, 0.45, 0.45, mx, 17 + diagonalH / 2, z, 0, 0, (k % 2 ? 1 : -1) * Math.atan2(diagonalH, len));
      if (k % 3 === 0) addBoxToGeoList(lights, 0.8, 0.8, 0.8, x0, 18 + h0, z);
    }
  }
  addBoxToGeoList(deck, L, 1.4, 16, X0 - L / 2, 16.5, 0);
  for (const px of [X0 - 20, X0 - L * 0.32, X0 - L * 0.68, X0 - L + 20]) addBoxToGeoList(deck, 5, 20, 12, px, 6.5, 0);
  for (let x = X0; x > X0 - L; x -= 10) addBoxToGeoList(lights, 1.4, 0.4, 0.4, x, 17.4, 8.3);
  g.add(new THREE.Mesh(mergeGeos(truss), new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.5, metalness: 0.4 })));
  g.add(new THREE.Mesh(mergeGeos(deck), sharedMat.concrete));
  g.add(new THREE.Mesh(mergeGeos(lights), makeHDRNeonMat(0xcfeaff, 1.5)));
  // コンテナ船：船体・積み上げたコンテナ・船橋・灯り
  const ship = new THREE.Group();
  const hull = [], boxes = [], bridgeBox = [], shipLights = [];
  addBoxToGeoList(hull, 150, 9, 24, 0, -2, 0);
  addBoxToGeoList(hull, 20, 7, 18, 78, -2.5, 0, 0, 0, 0.18);
  const COLS = ['#a23a2e', '#2e5a8a', '#c8a030', '#3a7a4a', '#7a7a80'];
  const boxMats = COLS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const boxLists = COLS.map(() => []);
  for (let bx = -60; bx <= 50; bx += 6.4) {
    for (let bz = -9; bz <= 9; bz += 2.6) {
      const tiers = 2 + Math.floor(hash01(Math.round(bx), Math.round(bz * 10)) * 3);
      for (let t = 0; t < tiers; t++) addBoxToGeoList(boxLists[Math.floor(hash01(Math.round(bx) + t * 31, Math.round(bz * 10)) * COLS.length)], 6.1, 2.5, 2.4, bx, 3.8 + t * 2.6, bz);
    }
  }
  addBoxToGeoList(bridgeBox, 10, 14, 22, -68, 9, 0);
  for (let y = 5; y < 15; y += 3) addBoxToGeoList(shipLights, 10.2, 0.6, 22.2, -68, y, 0);
  addBoxToGeoList(shipLights, 0.6, 0.6, 0.6, 85, 6, 0);
  ship.add(new THREE.Mesh(mergeGeos(hull), new THREE.MeshStandardMaterial({ color: 0x1c2230, roughness: 0.6 })));
  boxLists.forEach((l, i) => { const m = mergeGeos(l); if (m) ship.add(new THREE.Mesh(m, boxMats[i])); });
  ship.add(new THREE.Mesh(mergeGeos(bridgeBox), new THREE.MeshStandardMaterial({ color: 0xe0e4ea, roughness: 0.5 })));
  ship.add(new THREE.Mesh(mergeGeos(shipLights), makeHDRNeonMat(0xffe2b0, 1.4)));
  ship.position.set(-300, -2.8, -40);
  ship.rotation.y = 0.15;
  g.add(ship);
  group.add(g);
  return { group: g, ship, boxes };
}

export function buildBayLife({ group }) {
  const noCurve = skylineNoCurveMeshes;
  const planes = buildPlanes(group, noCurve);
  const fireworks = buildFireworks(group, noCurve);
  const bridge = buildBridgeBackdrop(group, noCurve);
  const gate = buildGateBridge(group);
  return { planes, fireworks, bridge, gate };
}

export function updateBayLife(parts, elapsed, lapD) {
  const key = BAYSHORE_SECTIONS[sectionIndexAt(lapD)].key;
  const tunnel = key === 'tunnel';
  updatePlanes(parts.planes, elapsed);
  if (tunnel) parts.planes.forEach(p => { p.visible = false; });
  updateFireworks(parts.fireworks, elapsed, key);
  parts.bridge.group.visible = !tunnel && bridgeBackdropVisible(lapD);
  parts.bridge.beacon.color.copy(aviationBeaconMat.color);
  placeOnCourse(parts.gate.group, GATE_BRIDGE_POS, lapD, 120);
  // 船は橋の下をゆっくり横切る（往復）
  parts.gate.ship.position.x = -300 + Math.sin(elapsed * 0.02) * 110;
}
