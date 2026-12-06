// 大ガードの先：思い出横丁。高層街の中で、ここだけ背の低い木造の飲み屋が軒を連ねる。
//   沿道に2階建ての店が並び、屋根上の看板・軒先の赤提灯・暖簾・袖看板（進行方向へ向く）で
//   遠くからでも賑わいが分かるようにする。中央の光るゲートの奥へ提灯の連なる路地が続き、
//   焼き鳥の煙が立ちのぼる。文字は1枚のアトラスにまとめ、材質ごとに結合して描画コールを抑える。
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { addRoadLight } from '../../../roadGlow.js';
import { merged, fixture } from './helpers.js';

const FRONT_X = -17.2;  // 店先の面（道路は +x 側）
const GATE_HALF = 4.4;  // ゲートの半幅
const ALLEY_END = -60;  // 路地の奥

// ---- 文字アトラス：横長セル（看板・暖簾）と縦長セル（袖看板） ----
const ATLAS_W = 1024, ATLAS_H = 2048;
const H_CELL = { w: 256, h: 96, cols: 4, rows: 12 };
const V_CELL = { w: 102, h: 440, y: 1160, cols: 10 };

function createAtlas() {
  const c = document.createElement('canvas');
  c.width = ATLAS_W; c.height = ATLAS_H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);
  let nextH = 0, nextV = 0;
  const cache = new Map(); // 同じ文字・配色のセルは使い回す
  const uvRect = (x, y, w, h) => ({ u0: x / ATLAS_W, u1: (x + w) / ATLAS_W, v0: 1 - (y + h) / ATLAS_H, v1: 1 - y / ATLAS_H });
  const atlas = {
    texture: null,
    // 看板（地色・文字色・縁の色）。noren=true は布の暖簾（切れ込み入り）
    board(text, bg, fg, border, noren = false) {
      const key = ['b', text, bg, fg, border, noren].join('|');
      if (cache.has(key)) return cache.get(key);
      if (nextH >= H_CELL.cols * H_CELL.rows) throw new Error('omoide atlas: 横長セルが足りない');
      const col = nextH % H_CELL.cols, row = Math.floor(nextH / H_CELL.cols);
      nextH++;
      const x = col * H_CELL.w + 2, y = row * H_CELL.h + 2, w = H_CELL.w - 4, h = H_CELL.h - 4;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      if (noren) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        for (let k = 1; k < 4; k++) ctx.fillRect(x + (w * k) / 4 - 2, y + h * 0.3, 4, h * 0.7);
      } else {
        ctx.strokeStyle = border;
        ctx.lineWidth = 6;
        ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      }
      ctx.fillStyle = fg;
      ctx.shadowColor = border;
      ctx.shadowBlur = noren ? 0 : 14;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.min(58, Math.floor((w - 24) / Math.max(1, text.length) * 1.05))}px sans-serif`;
      ctx.fillText(text, x + w / 2, y + h / 2 + (noren ? -6 : 2));
      ctx.shadowBlur = 0;
      const rect = uvRect(x, y, w, h);
      cache.set(key, rect);
      return rect;
    },
    // 縦書きの袖看板
    vertical(text, bg, fg, border) {
      const key = ['v', text, bg, fg, border].join('|');
      if (cache.has(key)) return cache.get(key);
      if (nextV >= V_CELL.cols * 2) throw new Error('omoide atlas: 縦長セルが足りない');
      const x = (nextV % V_CELL.cols) * V_CELL.w + 2, y = V_CELL.y + Math.floor(nextV / V_CELL.cols) * V_CELL.h + 2;
      const w = V_CELL.w - 4, h = V_CELL.h - 4;
      nextV++;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = border;
      ctx.lineWidth = 6;
      ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      ctx.fillStyle = fg;
      ctx.shadowColor = border;
      ctx.shadowBlur = 12;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const chars = Array.from(text);
      const step = (h - 40) / chars.length;
      ctx.font = `900 ${Math.min(76, Math.floor(step * 0.86))}px sans-serif`;
      chars.forEach((ch, k) => ctx.fillText(ch, x + w / 2, y + 20 + step * (k + 0.5)));
      ctx.shadowBlur = 0;
      const rect = uvRect(x, y, w, h);
      cache.set(key, rect);
      return rect;
    },
    finish() {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      atlas.texture = tex;
      return tex;
    }
  };
  return atlas;
}

// アトラスの一部を貼った板。facing: 'road'（+x を向く）/ 'ahead'（+z）/ 'alleyL' / 'alleyR'
function addQuad(list, rect, width, height, x, y, z, facing) {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) ? rect.u1 : rect.u0, uv.getY(i) ? rect.v1 : rect.v0);
  }
  if (facing === 'road') geo.rotateY(Math.PI / 2);
  else if (facing === 'alleyL') geo.rotateY(0);
  else if (facing === 'alleyR') geo.rotateY(Math.PI);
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
  const atlas = createAtlas();

  const alley = new THREE.Group();
  alley.name = 'omoide';
  const walls = [], roofs = [], steel = [], interiors = [], windows = [], lanterns = [], whites = [],
    caps = [], text = [], bulbs = [], crates = [];
  const smokeSources = [];
  const lightSpots = [];

  // 歩道より一段低い、濡れた路地の地面
  addBoxToGeoList(steel, -ALLEY_END + FRONT_X + 2, 0.12, GATE_HALF * 2, (ALLEY_END + FRONT_X) / 2, 0.06, 0);

  // ---- 1. 沿道の店（ゲートの左右に軒を連ねる） ----
  const widths = [6, 5.2, 6.8, 5.6, 6.2, 5.0, 6.6, 5.8];
  let shopIndex = 0;
  for (const side of [-1, 1]) {
    let z = side * (GATE_HALF + 0.6);
    for (let k = 0; k < 7; k++) {
      const w = widths[(k * 3 + (side > 0 ? 1 : 0)) % widths.length];
      const cz = z + side * w / 2;
      z += side * (w + 0.25);
      const [boardText, norenText, sideText, bg, fg, border] = SHOPS[shopIndex % SHOPS.length];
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
      addQuad(text, atlas.board(norenText, NOREN_COLORS[shopIndex % NOREN_COLORS.length], '#ffffff', '#ffffff', true),
        w * 0.72, 0.95, FRONT_X + 0.08, groundH - 0.55, cz, 'road');
      // 進行方向（手前から来る車）へ向いた袖看板
      addQuad(text, atlas.vertical(sideText, bg, fg, border), 0.95, 3.4, FRONT_X + 1.6, groundH + 1.5,
        cz + side * (w / 2 - 0.4), 'ahead');
      addBoxToGeoList(steel, 1.6, 0.08, 0.08, FRONT_X + 0.8, groundH + 2.9, cz + side * (w / 2 - 0.4));
      addBoxToGeoList(steel, 1.6, 0.08, 0.08, FRONT_X + 0.8, groundH + 0.1, cz + side * (w / 2 - 0.4));
      // 軒先の提灯（赤2つ＋ときどき白の大提灯）
      for (const off of [-0.32, 0.32]) {
        const lz = cz + off * w;
        const big = shopIndex % 3 === 2 && off > 0;
        addCylinderToGeoList(big ? whites : lanterns, big ? 0.48 : 0.34, big ? 0.48 : 0.34, big ? 1.2 : 0.85, 10,
          FRONT_X + 1.55, groundH - 0.75, lz);
        for (const y of [-1, 1]) {
          addCylinderToGeoList(caps, 0.24, 0.24, 0.1, 8, FRONT_X + 1.55, groundH - 0.75 + y * (big ? 0.62 : 0.46), lz);
        }
      }
      // 店先のビールケース
      if (k % 2 === 0) addBoxToGeoList(crates, 0.6, 0.9, 0.9, FRONT_X + 0.9, 0.45, cz + side * (w / 2 - 0.9));
      if (k % 3 === 0) smokeSources.push(new THREE.Vector3(FRONT_X + 1.0, 2.4, cz));
      lightSpots.push([FRONT_X + 1.55, groundH - 0.75, cz]);
      shopIndex++;
    }
  }

  // ---- 2. 入口ゲート：電球で縁取った大看板＋進行方向へ向く縦看板 ----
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

  // ---- 3. ゲート奥の路地：両側の小さな店と、頭上に連なる提灯 ----
  for (let x = FRONT_X - 2; x > ALLEY_END + 2; x -= 4.6) {
    for (const s of [-1, 1]) {
      const zf = s * (GATE_HALF - 2.2); // 路地の幅は約4.4m
      addBoxToGeoList(walls, 4.4, 5.2, 3, x - 2.3, 2.6, zf + s * 1.5);
      addBoxToGeoList(interiors, 3.4, 2.4, 0.1, x - 2.3, 1.4, zf + s * 0.02);
      addBoxToGeoList(roofs, 4.6, 0.1, 1.2, x - 2.3, 3.0, zf - s * 0.45, s * 0.25, 0, 0);
      addQuad(text, atlas.board(SHOPS[(Math.round(-x) + (s > 0 ? 3 : 0)) % SHOPS.length][1],
        NOREN_COLORS[Math.round(-x / 4.6 + s) & 3], '#ffffff', '#ffffff', true),
      3.0, 0.8, x - 2.3, 2.35, zf - s * 0.06, s < 0 ? 'alleyL' : 'alleyR');
    }
    // 路地を横切る提灯の列（たるんだ電線に吊る）
    for (let k = 0; k < 4; k++) {
      const t = (k + 0.5) / 4;
      const zz = -GATE_HALF + 2.4 + t * (GATE_HALF * 2 - 4.8);
      const sag = Math.sin(t * Math.PI) * 0.45;
      addCylinderToGeoList(k % 2 ? whites : lanterns, 0.22, 0.22, 0.55, 8, x - 1.2, 4.4 - sag, zz);
    }
    addBoxToGeoList(steel, 0.04, 0.04, GATE_HALF * 2 - 4.4, x - 1.2, 4.85, 0);
  }
  // 路地の突き当たりの灯り
  addBoxToGeoList(interiors, 0.1, 3.4, GATE_HALF * 2 - 4.6, ALLEY_END + 0.2, 2.0, 0);

  // ---- 4. 歩道の電柱と、店先へ垂れる電線 ----
  for (const pz of [-36, -14, 14, 36]) {
    addCylinderToGeoList(steel, 0.16, 0.2, 10, 8, FRONT_X + 2.6, 5, pz);
    addBoxToGeoList(steel, 0.1, 0.1, 2.2, FRONT_X + 2.6, 9.2, pz);
    addBoxToGeoList(steel, 0.05, 0.05, 22, FRONT_X + 2.6, 8.9, pz > 0 ? pz - 11 : pz + 11);
    addBoxToGeoList(crates, 0.4, 0.5, 0.4, FRONT_X + 2.6, 7.2, pz); // 柱上トランス
  }

  merged(alley, walls, woodMat);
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
