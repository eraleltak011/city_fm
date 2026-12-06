// 大ガードの先：思い出横丁。高層街の中で、ここだけ背の低い木造の飲み屋が軒を連ねる。
//   沿道に2階建ての店が並び、屋根上の看板・軒先の赤提灯・暖簾・袖看板（進行方向へ向く）で
//   遠くからでも賑わいが分かるようにする。中央の光るゲートの奥へ提灯の連なる路地が続き、
//   焼き鳥の煙が立ちのぼる。文字は1枚のアトラスにまとめ、材質ごとに結合して描画コールを抑える。
import * as THREE from 'three';
import { sharedMat, shinjukuShopMats, makeHDRNeonMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { addRoadLight } from '../../../roadGlow.js';
import { merged, fixture } from './helpers.js';
import { createSignAtlas, addAtlasQuad as addQuad } from './signAtlas.js';

const FRONT_X = -17.2;  // 店先の面（道路は +x 側）
const GATE_HALF = 4.4;  // ゲートの半幅
const ALLEY_END = -60;  // 路地の奥
const FRONTAGE = 50;    // 沿道の店が並ぶ範囲（±z）
// 奥へ続く路地。中央がゲートの大路地、左右に小路（inner は歩ける幅の半分）
const ALLEYS = [
  { z: -27, inner: 1.6, name: '焼鳥小路', bg: '#3a1208', border: '#ff8a3d' },
  { z: 0, inner: 2.2, gate: true },
  { z: 27, inner: 1.6, name: '思い出小路', bg: '#14324a', border: '#7fd7ff' }
];
// 道路をまたぐ提灯の列（z）と、右側の歩道の電柱の位置
const ROAD_LANTERN_Z = [-44, -22, 13, 38];
const ROAD_POLE_X = 12.6;

// 提灯：縦長の楕円球（円柱だと正面から四角い板に見える）
function addLantern(list, r, h, x, y, z) {
  const geo = new THREE.SphereGeometry(1, 10, 8);
  geo.scale(r, h / 2, r);
  geo.translate(x, y, z);
  list.push(geo);
}

const SHOPS = [
  ['やきとり 鳥久', '焼鳥', 'もつ焼', '#5a1a14', '#fff1d0', '#ff8a3d'],
  ['もつ煮込み 岐阜屋', '酒', 'もつ煮', '#14324a', '#ffffff', '#7fd7ff'],
  ['酒場 ささや', '大衆酒場', '酒場', '#3a1d0e', '#ffe0a0', '#ffb300'],
  ['ホルモン 朝日', 'ホルモン', '焼肉', '#4a0e18', '#ffffff', '#ff4060'],
  ['おでん 千代', 'おでん', 'おでん', '#173a26', '#f4ffe8', '#7dff9a'],
  ['ラーメン 若月', 'らーめん', '中華そば', '#5a3a08', '#fff6cc', '#ffd166'],
  ['串かつ 天狗', '串かつ', '立飲み', '#2a1840', '#fde9ff', '#d38bff'],
  ['うなぎ カブト', 'うなぎ', '鰻', '#3a1608', '#ffe9c8', '#ff9a50']
];
const NOREN_COLORS = ['#1d2e5c', '#7a1520', '#24331f', '#3d2414'];

export function buildOmoide(ctx) {
  const { woodMat, roofMat, lanternMat, curtainMat } = ctx.mats;
  const interiorMat = makeHDRNeonMat(0xff9447, 0.95);
  const whiteLanternMat = makeHDRNeonMat(0xfff0d0, 1.5);
  const bulbMat = makeHDRNeonMat(0xffe7a0, 2.4);
  const atlas = createSignAtlas();

  const alley = new THREE.Group();
  alley.name = 'omoide';
  const backMat = shinjukuShopMats[2 % shinjukuShopMats.length];
  const walls = [], backWalls = [], roofs = [], steel = [], interiors = [], windows = [], lanterns = [], whites = [],
    caps = [], text = [], bulbs = [], crates = [];
  const smokeSources = [];
  const lightSpots = [];

  // ---- 1. 沿道の店：路地の入口のあいだを2階建ての飲み屋が埋める ----
  const widths = [6, 5.2, 6.8, 5.6, 6.2, 5.0, 6.6, 5.8];
  let shopIndex = 0;
  const norenFor = (k) => atlas.board(SHOPS[k % SHOPS.length][1], NOREN_COLORS[k % NOREN_COLORS.length], '#ffffff', '#ffffff', true);
  const frontShop = (cz, w, k) => {
    const [boardText, , sideText, bg, fg, border] = SHOPS[shopIndex % SHOPS.length];
    const depth = 8.5;
    const groundH = 3.2, upperH = 2.4 + (k % 3 === 1 ? 0.6 : 0);
    const backX = FRONT_X - depth / 2;
    // 1F：両側の柱・奥の壁、明るい店内（カウンターと客の気配）
    addBoxToGeoList(walls, depth, groundH, 0.3, backX, groundH / 2, cz - w / 2 + 0.15);
    addBoxToGeoList(walls, depth, groundH, 0.3, backX, groundH / 2, cz + w / 2 - 0.15);
    addBoxToGeoList(interiors, 0.1, groundH - 0.5, w - 0.7, FRONT_X - 1.2, (groundH - 0.5) / 2 + 0.1, cz);
    addBoxToGeoList(walls, 0.6, 1.0, w - 0.8, FRONT_X - 0.7, 0.5, cz); // カウンター
    // 2F：外壁と小窓（灯りの点く窓・消えた窓）
    addBoxToGeoList(walls, depth, upperH, w, backX, groundH + upperH / 2, cz);
    for (let wz = -1; wz <= 1; wz += 2) {
      const lit = (shopIndex + wz) % 3 !== 0;
      addBoxToGeoList(lit ? windows : roofs, 0.08, 0.9, w * 0.3, FRONT_X + 0.03, groundH + upperH * 0.55, cz + wz * w * 0.22);
    }
    // 軒先のトタン庇と、2Fの屋根
    addBoxToGeoList(roofs, 1.9, 0.1, w + 0.2, FRONT_X + 0.85, groundH + 0.05, cz, 0, 0, -0.22);
    addBoxToGeoList(roofs, depth + 0.6, 0.18, w + 0.2, backX + 0.3, groundH + upperH + 0.15, cz, 0, 0, 0.05);
    // 屋根上の看板（道路を向く）と骨組み
    const bw = Math.min(w * 0.92, 6.2), bh = bw * 0.36;
    const by = groundH + upperH + 0.5 + bh / 2;
    addQuad(text, atlas.board(boardText, bg, fg, border), bw, bh, FRONT_X + 0.25, by, cz, 'road');
    addBoxToGeoList(steel, 0.12, bh + 0.4, 0.12, FRONT_X + 0.1, by - 0.1, cz - bw * 0.4);
    addBoxToGeoList(steel, 0.12, bh + 0.4, 0.12, FRONT_X + 0.1, by - 0.1, cz + bw * 0.4);
    // 看板の縁を回る電球（遠くからも横丁の賑わいとして光る）
    for (let b = 0; b < 8; b++) {
      const t = (b + 0.5) / 8;
      addBoxToGeoList(bulbs, 0.12, 0.12, 0.12, FRONT_X + 0.32, by + bh / 2 + 0.12, cz - bw / 2 + bw * t);
      addBoxToGeoList(bulbs, 0.12, 0.12, 0.12, FRONT_X + 0.32, by - bh / 2 - 0.12, cz - bw / 2 + bw * t);
    }
    // 暖簾（道路を向く）
    addQuad(text, norenFor(shopIndex), w * 0.72, 0.95, FRONT_X + 0.08, groundH - 0.55, cz, 'road');
    // 進行方向（手前から来る車）へ向いた袖看板。歩道の上へ大きく張り出す
    const sz = cz + (w / 2 - 0.4);
    addQuad(text, atlas.vertical(sideText, bg, fg, border), 0.95, 3.4, FRONT_X + 2.0, groundH + 1.5, sz, 'ahead');
    addBoxToGeoList(steel, 2.0, 0.08, 0.08, FRONT_X + 1.0, groundH + 2.9, sz);
    addBoxToGeoList(steel, 2.0, 0.08, 0.08, FRONT_X + 1.0, groundH + 0.1, sz);
    // 軒先の提灯（赤2つ＋ときどき白の大提灯）
    for (const off of [-0.32, 0.32]) {
      const lz = cz + off * w;
      const big = shopIndex % 3 === 2 && off > 0;
      addLantern(big ? whites : lanterns, big ? 0.5 : 0.36, big ? 1.25 : 0.9,
        FRONT_X + 1.55, groundH - 0.75, lz);
      for (const y of [-1, 1]) {
        addCylinderToGeoList(caps, 0.24, 0.24, 0.1, 8, FRONT_X + 1.55, groundH - 0.75 + y * (big ? 0.62 : 0.46), lz);
      }
    }
    // 店先のビールケース
    if (k % 2 === 0) addBoxToGeoList(crates, 0.6, 0.9, 0.9, FRONT_X + 0.9, 0.45, cz - (w / 2 - 0.9));
    // 店先の丸椅子と樽、配管。奥行きを出しつつ既存の材質にまとめる。
    for (const dz of [-1.1, 1.1]) {
      addCylinderToGeoList(crates, 0.28, 0.28, 0.12, 8, FRONT_X + 1.2, 0.72, cz + dz);
      addCylinderToGeoList(steel, 0.06, 0.09, 0.65, 6, FRONT_X + 1.2, 0.35, cz + dz);
    }
    if (k % 3 === 1) addCylinderToGeoList(crates, 0.42, 0.46, 0.95, 10, FRONT_X + 0.65, 0.5, cz + w * 0.35);
    addBoxToGeoList(steel, 0.12, groundH + upperH - 0.2, 0.12, FRONT_X + 0.12,
      (groundH + upperH) / 2, cz - w * 0.43);
    addQuad(text, atlas.board(boardText, bg, fg, border), 1.4, 0.9, FRONT_X + 1.0, 1.15, cz + w * 0.34, 'ahead');
    if (k % 3 === 0) smokeSources.push(new THREE.Vector3(FRONT_X + 1.0, 2.4, cz));
    lightSpots.push([FRONT_X + 1.55, groundH - 0.75, cz]);
    shopIndex++;
  };
  // 路地の入口（中央がゲートの大路地）。路地の両側の店は奥行き3m
  const shopSpan = (a) => a.inner + 3.3;
  for (let si = 0; si <= ALLEYS.length; si++) {
    const z0 = si === 0 ? -FRONTAGE : ALLEYS[si - 1].z + shopSpan(ALLEYS[si - 1]);
    const z1 = si === ALLEYS.length ? FRONTAGE : ALLEYS[si].z - shopSpan(ALLEYS[si]);
    let z = z0, k = 0;
    while (z < z1 - 3.5) {
      let w = widths[(shopIndex * 3 + k) % widths.length];
      if (z + w > z1 || z1 - (z + w) < 3.5) w = z1 - z; // 最後の店で端をそろえる
      frontShop(z + w / 2, w, k);
      z += w + 0.25;
      k++;
    }
  }

  // ---- 2. 奥へ続く路地（x方向）：両側の小さな店、頭上の提灯、突き当たりの灯り ----
  ALLEYS.forEach((A, ai) => {
    const { z: zc, inner } = A;
    addBoxToGeoList(steel, -ALLEY_END + FRONT_X + 2, 0.12, inner * 2 + 1, (ALLEY_END + FRONT_X) / 2, 0.06, zc);
    let n = 0;
    for (let x = FRONT_X - 2; x > ALLEY_END + 2; x -= 4.6, n++) {
      for (const s of [-1, 1]) {
        const zf = zc + s * inner;
        const h = 4.6 + ((n + ai + (s > 0 ? 1 : 0)) % 3) * 0.9;
        addBoxToGeoList(walls, 4.4, h, 3, x - 2.3, h / 2, zf + s * 1.5);
        addBoxToGeoList(interiors, 3.4, 2.4, 0.1, x - 2.3, 1.4, zf + s * 0.02);
        addBoxToGeoList(roofs, 4.6, 0.1, 1.2, x - 2.3, 3.0, zf - s * 0.45, s * 0.25, 0, 0);
        addQuad(text, norenFor(Math.round(-x / 4.6) + (s > 0 ? 3 : 0) + ai), 3.0, 0.8, x - 2.3, 2.35, zf - s * 0.06,
          s < 0 ? 'alleyL' : 'alleyR');
        // 路地の2階の灯る窓（奥まで点々と続く）
        if ((n + s + ai) % 2 === 0) addBoxToGeoList(windows, 1.6, 0.8, 0.08, x - 2.3, h - 1.2, zf + s * 0.01);
      }
      // 路地を横切る提灯の列（たるんだ電線に吊る）
      const across = inner * 2;
      for (let k = 0; k < 3; k++) {
        const t = (k + 0.5) / 3;
        const zz = zc - inner + t * across;
        const sag = Math.sin(t * Math.PI) * 0.35;
        addLantern((k + n) % 2 ? whites : lanterns, 0.24, 0.6, x - 1.2, 4.2 - sag, zz);
      }
      addBoxToGeoList(steel, 0.04, 0.04, across, x - 1.2, 4.6, zc);
    }
    // 突き当たりの灯り
    addBoxToGeoList(interiors, 0.1, 3.4, inner * 2 - 0.2, ALLEY_END + 0.2, 2.0, zc);
    if (A.gate) return;
    // 小路の入口：電球で縁取った小さなアーチ看板（道路向き）と、手前へ向く縦看板
    const aw = inner * 2 + 1.6, ah = 1.3, ay = 5.0;
    addBoxToGeoList(steel, 0.25, ay + 0.8, 0.25, FRONT_X + 0.2, (ay + 0.8) / 2, zc - aw / 2);
    addBoxToGeoList(steel, 0.25, ay + 0.8, 0.25, FRONT_X + 0.2, (ay + 0.8) / 2, zc + aw / 2);
    addQuad(text, atlas.board(A.name, A.bg, '#fff6d8', A.border), aw, ah, FRONT_X + 0.4, ay, zc, 'road');
    for (let b = 0; b <= 10; b++) {
      const t = b / 10;
      addBoxToGeoList(bulbs, 0.13, 0.13, 0.13, FRONT_X + 0.5, ay + ah / 2 + 0.15, zc - aw / 2 + aw * t);
      addBoxToGeoList(bulbs, 0.13, 0.13, 0.13, FRONT_X + 0.5, ay - ah / 2 - 0.15, zc - aw / 2 + aw * t);
    }
    addQuad(text, atlas.vertical(A.name, A.bg, '#fff4d4', A.border), 1.1, 4.4, FRONT_X + 2.2, 5.6, zc + aw / 2 + 0.3, 'ahead');
    addBoxToGeoList(steel, 2.2, 0.1, 0.1, FRONT_X + 1.1, 7.5, zc + aw / 2 + 0.3);
    addBoxToGeoList(steel, 2.2, 0.1, 0.1, FRONT_X + 1.1, 3.7, zc + aw / 2 + 0.3);
    addRoadLight(alley, FRONT_X + 0.4, ay, zc, new THREE.Color(A.border), { edge: true, strength: 0.8 });
  });

  // ---- 3. 入口ゲート：電球で縁取った大看板＋進行方向へ向く縦看板 ----
  const gateY = 6.9;
  addBoxToGeoList(steel, 0.4, gateY + 1.3, 0.4, FRONT_X + 0.3, (gateY + 1.3) / 2, -GATE_HALF);
  addBoxToGeoList(steel, 0.4, gateY + 1.3, 0.4, FRONT_X + 0.3, (gateY + 1.3) / 2, GATE_HALF);
  addBoxToGeoList(steel, 0.5, 0.5, GATE_HALF * 2 + 0.6, FRONT_X + 0.3, gateY - 1.25, 0);
  const gw = GATE_HALF * 2 + 0.4, gh = 2.4;
  addQuad(text, atlas.board('思い出横丁', '#7a0f14', '#fff6d8', '#ffd166'), gw, gh, FRONT_X + 0.6, gateY, 0, 'road');
  for (let b = 0; b <= 18; b++) {
    const t = b / 18;
    addBoxToGeoList(bulbs, 0.16, 0.16, 0.16, FRONT_X + 0.7, gateY + gh / 2 + 0.2, -gw / 2 + gw * t);
    addBoxToGeoList(bulbs, 0.16, 0.16, 0.16, FRONT_X + 0.7, gateY - gh / 2 - 0.2, -gw / 2 + gw * t);
  }
  addQuad(text, atlas.vertical('思い出横丁', '#174636', '#fff4d4', '#86e7b3'), 1.5, 6.4, FRONT_X + 2.4, 5.2,
    GATE_HALF + 0.5, 'ahead');
  addBoxToGeoList(steel, 2.4, 0.12, 0.12, FRONT_X + 1.2, 8.2, GATE_HALF + 0.5);
  addBoxToGeoList(steel, 2.4, 0.12, 0.12, FRONT_X + 1.2, 2.3, GATE_HALF + 0.5);

  // ---- 4. 路地のあいだの街区：低い屋根の重なりと、奥に立つ古い雑居ビル（屋上看板が道路向き） ----
  //   手前2階建て → 屋根の海 → 奥の4〜5階建て、と奥へ段々に高くなり、横方向の奥行きが見える
  const blocks = [];
  let prev = -FRONTAGE;
  ALLEYS.forEach(A => { blocks.push([prev, A.z - shopSpan(A)]); prev = A.z + shopSpan(A); });
  blocks.push([prev, FRONTAGE]);
  blocks.forEach(([b0, b1], bi) => {
    const mid = (b0 + b1) / 2, span = b1 - b0;
    addBoxToGeoList(walls, 14, 4.2, span - 0.6, FRONT_X - 8.5 - 7, 2.1, mid);
    addBoxToGeoList(roofs, 14.6, 0.2, span, FRONT_X - 8.5 - 7, 4.35, mid, 0, 0, 0.06);
    // 奥の雑居ビルを2棟（高さ違い）
    for (let q = 0; q < 2; q++) {
      const bz = b0 + span * (q ? 0.7 : 0.28), bwz = Math.min(span * 0.4, 9);
      const bh = 9 + ((bi * 2 + q) % 3) * 2.2;
      const bx = FRONT_X - 30 - q * 6;
      addBoxToGeoList(backWalls, 9, bh, bwz, bx, bh / 2, bz);
      // 道路向きの窓（灯り）を段ごとに
      for (let fy = 4.5; fy < bh - 1; fy += 2.6) {
        addBoxToGeoList((bi + q + Math.round(fy)) % 3 ? windows : roofs, 0.08, 1.0, bwz * 0.7, bx + 4.55, fy, bz);
      }
      const [bt, , , bg, fg, border] = SHOPS[(bi * 3 + q + 2) % SHOPS.length];
      const sw = Math.min(bwz, 7), sh = sw * 0.34;
      addQuad(text, atlas.board(bt, bg, fg, border), sw, sh, bx + 4.6, bh + 0.4 + sh / 2, bz, 'road');
      addBoxToGeoList(steel, 0.1, sh + 0.5, 0.1, bx + 4.5, bh + sh / 2 + 0.2, bz - sw * 0.4);
      addBoxToGeoList(steel, 0.1, sh + 0.5, 0.1, bx + 4.5, bh + sh / 2 + 0.2, bz + sw * 0.4);
    }
  });

  // ---- 5. 歩道の電柱と、道路をまたいで吊られた提灯の列（運転席から頭上を流れる） ----
  for (const pz of ROAD_LANTERN_Z) {
    for (const px of [FRONT_X + 2.6, ROAD_POLE_X]) {
      addCylinderToGeoList(steel, 0.16, 0.2, 10, 8, px, 5, pz);
      addBoxToGeoList(steel, 0.1, 0.1, 2.2, px, 9.2, pz);
      addBoxToGeoList(crates, 0.4, 0.5, 0.4, px, 7.2, pz); // 柱上トランス
    }
    const x0 = FRONT_X + 2.6, x1 = ROAD_POLE_X, N = 14;
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      const sag = Math.sin(t * Math.PI) * 1.1;
      const x = x0 + (x1 - x0) * t;
      const y = 7.6 - sag;
      // 電線は短い区間の箱でたるみを描く
      if (k < N) {
        const xn = x0 + (x1 - x0) * (k + 1) / N, yn = 7.6 - Math.sin((k + 1) / N * Math.PI) * 1.1;
        addBoxToGeoList(steel, Math.hypot(xn - x, yn - y), 0.04, 0.04, (x + xn) / 2, (y + yn) / 2, pz, 0, 0, Math.atan2(yn - y, xn - x));
      }
      if (k === 0 || k === N) continue;
      addLantern(k % 3 === 0 ? whites : lanterns, 0.32, 0.8, x, y - 0.55, pz);
      addCylinderToGeoList(caps, 0.2, 0.2, 0.08, 8, x, y - 0.13, pz);
    }
    addRoadLight(alley, 0, 6.6, pz, 0xff5a30, { strength: 0.55 });
  }
  // 沿道の電柱どうしをつなぐ電線
  for (let k = 0; k < ROAD_LANTERN_Z.length - 1; k++) {
    const za = ROAD_LANTERN_Z[k], zb = ROAD_LANTERN_Z[k + 1];
    addBoxToGeoList(steel, 0.05, 0.05, zb - za, FRONT_X + 2.6, 8.9, (za + zb) / 2);
  }

  merged(alley, walls, woodMat);
  merged(alley, backWalls, backMat);
  merged(alley, roofs, roofMat);
  merged(alley, steel, sharedMat.steel);
  merged(alley, interiors, interiorMat);
  merged(alley, windows, ctx.mats.warm);
  merged(alley, lanterns, lanternMat);
  merged(alley, whites, whiteLanternMat);
  merged(alley, caps, curtainMat);
  merged(alley, bulbs, bulbMat);
  merged(alley, crates, sharedMat.hvacBox);
  merged(alley, text, new THREE.MeshBasicMaterial({ map: atlas.finish(), side: THREE.DoubleSide, toneMapped: false }));

  // ---- 5. 焼き鳥の煙（Points 1つ。粒ごとに上昇・拡散・薄れる） ----
  const PER = 14;
  const count = smokeSources.length * PER;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  smokeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage));
  const sc = document.createElement('canvas');
  sc.width = sc.height = 64;
  const sctx = sc.getContext('2d');
  const sg = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  sg.addColorStop(0, 'rgba(255,255,255,0.9)');
  sg.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({
    size: 2.6, map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, vertexColors: true
  }));
  smoke.frustumCulled = false;
  alley.add(smoke);

  // 提灯の灯りを濡れた路面に映す（路肩から）
  for (let k = 0; k < lightSpots.length; k += 2) {
    const [x, y, z] = lightSpots[k];
    addRoadLight(alley, x, y, z, 0xff6a30, { edge: true, strength: 0.6 });
  }
  addRoadLight(alley, FRONT_X + 0.6, gateY, 0, 0xffd166, { edge: true, strength: 1.0 });

  fixture(ctx, alley, SHINJUKU_STREET_LANDMARKS.omoide.distance, 100);
  return { alley, smoke, smokeSources, per: PER };
}

// 煙の粒を動かす（横丁が見えている間だけ）
export function updateOmoide(omoide, elapsed) {
  if (!omoide.alley.visible) return;
  const pos = omoide.smoke.geometry.attributes.position;
  const col = omoide.smoke.geometry.attributes.color;
  const { smokeSources, per } = omoide;
  for (let s = 0; s < smokeSources.length; s++) {
    const src = smokeSources[s];
    for (let k = 0; k < per; k++) {
      const i = s * per + k;
      const life = (elapsed * 0.28 + k / per + s * 0.37) % 1;
      const sway = Math.sin(elapsed * 0.9 + k * 1.7 + s) * 0.5 * life;
      pos.setXYZ(i, src.x + life * 1.6 + sway, src.y + life * 5.5, src.z + Math.sin(k * 2.3 + s) * 0.6 * life);
      const a = Math.sin(life * Math.PI) * 0.45;
      col.setXYZW(i, 0.78, 0.74, 0.86, a);
    }
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
}
