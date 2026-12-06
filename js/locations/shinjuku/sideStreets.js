// =========================================================================
// 交差点の横道（新宿）：交差道路の両側に、奥（x方向）へ続く雑居ビルの谷間を作る。
//   運転席から交差点に近づくと、横道の奥へ袖看板が何枚も重なって遠ざかり、頭上の電球の列と
//   突き当たりの大看板が奥行きを見せる。道路沿いのビルの「壁」だけだった横方向に厚みを出す。
//   交差点と同じ streetZ でループする（wrapStreetZ）。看板の文字は1枚のアトラスにまとめ、
//   横道1本（片側）あたり8描画コール前後に抑える。
// =========================================================================
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { state } from '../../state.js';
import { sharedMat, shinjukuShopMats, makeHDRNeonMat, mergeGeos,
  addBoxToGeoList, addCylinderToGeoList } from '../../materials.js';
import { shinjukuSectionAt, wrapShinjuku, shinjukuLandmarkOccupies } from '../../shinjukuSections.js';
import { addRoadLight } from '../../roadGlow.js';
import { wrapStreetZ } from './streets.js';
import { createSignAtlas, addAtlasQuad } from './landmarks/signAtlas.js';
import { MOBILE_LOD, MOBILE_SIDE_STREET_DIST } from './mobileLod.js';

const BANK = 13.2;        // 交差道路の端（車道10m＋歩道3m）。ここから外がビルの面
const DEPTH = 8;          // 横道のビルの奥行き（z）
const START_X = 17.4;     // 本線沿いのビルと面をそろえる
const END_X = 90;         // 横道の突き当たり
const OFFICE_GAP = [30.5, 47.5]; // 手前側の岸は本線のオフィスビルの側面が来るので空ける
const WIDTHS = [7, 9, 6, 8, 10, 7, 8, 6.5];
const HEIGHTS = [9, 16, 12, 22, 8, 14, 19, 11, 25, 10];

// 袖看板（縦）と店先の看板（横）。色の組で1セルなので、種類は少なめに固定する
const VERTICAL = [
  ['スナック蘭', '#2a0a26', '#ffe6f6', '#ff4fc6'], ['居酒屋一番', '#3a1208', '#fff1d0', '#ff8a3d'],
  ['雀荘東風', '#0a2a1a', '#eafff2', '#05ffa1'], ['喫茶白樺', '#2a1c08', '#fff6dc', '#ffb830'],
  ['カラオケ', '#08162e', '#e6f6ff', '#00d9ff'], ['焼肉牛角', '#360a10', '#fff0f0', '#ff2855'],
  ['中華龍門', '#2c0606', '#ffeedd', '#ff5a3c'], ['BAR月光', '#140a30', '#efe6ff', '#a98bff'],
  ['ホテル', '#1a0a2a', '#fbe8ff', '#d38bff'], ['ラーメン', '#2e1c02', '#fff4cc', '#ffd166'],
  ['サウナ', '#04222a', '#e8fdff', '#5ce1ff'], ['金券質', '#2a2402', '#fffbe0', '#ffe14d']
];
const BOARDS = [
  ['やきとり', '#3a1208', '#fff1d0', '#ff8a3d'], ['純喫茶', '#2a1c08', '#fff6dc', '#ffb830'],
  ['GAME', '#04122a', '#e6ffff', '#00e5ff'], ['酒の店', '#2a0606', '#ffffff', '#ff4060'],
  ['古着', '#10261a', '#f0fff4', '#7dff9a'], ['レコード', '#1a0a2a', '#fbe8ff', '#d38bff'],
  ['薬局', '#04202a', '#ffffff', '#5ce1ff'], ['定食', '#2e2002', '#fff6cc', '#ffd166']
];
const VISTA = [
  ['SHINJUKU 89', '#0a0420', '#ffe9ff', '#ff4fc6'], ['CITY FM 89.1', '#020e22', '#e8fbff', '#00d9ff'],
  ['HOTEL VENUS', '#1c0624', '#fff0ff', '#d38bff'], ['TOKYO NIGHT', '#1c1002', '#fff6cc', '#ffb300']
];

// 横道1本（片側 sx）。i は交差点番号、変化をつけるための通し番号
function buildCanyon(atlas, mats, i, sx) {
  const g = new THREE.Group();
  const facing = sx < 0 ? 'road' : 'roadR'; // 本線（中央）を向く
  const bodies = shinjukuShopMats.map(() => []);
  const shopfronts = [], steel = [], trims = [[], [], []], bulbsA = [], bulbsB = [], text = [], road = [], walks = [];
  let n = i * 5 + (sx > 0 ? 3 : 0);

  for (const bank of [-1, 1]) {
    const zIn = bank * BANK;                 // 横道に面した外壁
    const zc = bank * (BANK + DEPTH / 2);
    const front = bank < 0 ? 'ahead' : 'back'; // 横道を向く面
    let x = START_X;
    while (x < END_X - 6) {
      const w = WIDTHS[n % WIDTHS.length];
      const x0 = x, x1 = x + w;
      x += w + 0.4;
      n++;
      if (bank > 0 && x1 > OFFICE_GAP[0] && x0 < OFFICE_GAP[1]) continue;
      // 奥ほど少し背を高くして、谷間の先が持ち上がって見えるようにする
      const h = HEIGHTS[n % HEIGHTS.length] + (x0 - START_X) * 0.08;
      const cx = sx * (x0 + x1) / 2;
      addBoxToGeoList(bodies[n % bodies.length], w, h, DEPTH, cx, h / 2, zc);
      // 1Fの明るい店先と、その上の横長看板
      addBoxToGeoList(shopfronts, w - 1.2, 2.5, 0.12, cx, 1.45, zIn + bank * 0.02);
      addBoxToGeoList(steel, w, 0.12, 1.1, cx, 3.0, zIn - bank * 0.5);
      const [bt, bbg, bfg, bbd] = BOARDS[n % BOARDS.length];
      addAtlasQuad(text, atlas.board(bt, bbg, bfg, bbd), Math.min(w - 1.4, 5.2), 1.3, cx, 3.85, zIn - bank * 0.06, front);
      // 屋上の縁のネオン
      addBoxToGeoList(trims[n % 3], w + 0.2, 0.22, DEPTH + 0.2, cx, h + 0.1, zc);
      // 本線を向いて横道へ張り出す袖看板（奥へ重なって遠ざかる）
      const [vt, vbg, vfg, vbd] = VERTICAL[(n * 7 + i) % VERTICAL.length];
      const vh = Math.min(7.5, Math.max(3.6, h * 0.5));
      const vy = 4.6 + vh / 2;
      const vx = sx * (x0 + 1.4);
      const vz = zIn - bank * 1.15;
      addAtlasQuad(text, atlas.vertical(vt, vbg, vfg, vbd), 1.15, vh, vx, vy, vz, facing);
      addBoxToGeoList(steel, 0.08, 0.08, 1.1, vx, vy + vh / 2 - 0.3, zIn - bank * 0.55);
      addBoxToGeoList(steel, 0.08, 0.08, 1.1, vx, vy - vh / 2 + 0.3, zIn - bank * 0.55);
      // 背の高いビルは屋上看板も本線へ向ける（沿道のビル越しに見える）
      if (h > 17) {
        const [rt, rbg, rfg, rbd] = BOARDS[(n + 3) % BOARDS.length];
        const rw = Math.min(DEPTH - 1, 6.5);
        addAtlasQuad(text, atlas.board(rt, rbg, rfg, rbd), rw, rw * 0.38, sx * (x0 + 0.3), h + 1.6, zc, facing);
        addBoxToGeoList(steel, 0.12, 1.8, 0.12, sx * (x0 + 0.5), h + 0.9, zc - rw * 0.35);
        addBoxToGeoList(steel, 0.12, 1.8, 0.12, sx * (x0 + 0.5), h + 0.9, zc + rw * 0.35);
      }
    }
  }

  // 突き当たり：横道をふさぐ高いビルと大看板（消失点の目印）
  const vistaX = sx * (END_X + 6);
  addBoxToGeoList(bodies[(i + 1) % bodies.length], 12, 34, 32, vistaX, 17, 0);
  const [vt, vbg, vfg, vbd] = VISTA[(i * 2 + (sx > 0 ? 1 : 0)) % VISTA.length];
  addAtlasQuad(text, atlas.board(vt, vbg, vfg, vbd), 22, 6.2, vistaX - sx * 6.1, 27, 0, facing);
  addBoxToGeoList(trims[i % 3], 12.3, 0.3, 32.3, vistaX, 34.1, 0);

  // 横道を渡る電球の列（たるんだ電線）。奥へ何本も重なる
  for (const lx of [24, 41, 58, 75]) {
    const xx = sx * lx;
    addBoxToGeoList(steel, 0.04, 0.04, BANK * 2, xx, 7.0, 0);
    for (let k = 0; k <= 18; k++) {
      const t = k / 18;
      const zz = -BANK + t * BANK * 2;
      const sag = Math.sin(t * Math.PI) * 0.7;
      addBoxToGeoList(k % 2 ? bulbsA : bulbsB, 0.2, 0.2, 0.2, xx, 6.8 - sag, zz);
    }
  }
  // 交差道路の延長（既存の交差点は ±48m まで）と歩道、奥の街灯
  addBoxToGeoList(road, END_X - 48, 0.02, 20, sx * (48 + END_X) / 2, 0.012, 0);
  for (const wz of [-11.5, 11.5]) addBoxToGeoList(walks, END_X - 48, 0.34, 3, sx * (48 + END_X) / 2, 0.14, wz);
  for (const lx of [56, 74]) {
    addCylinderToGeoList(steel, 0.1, 0.14, 5.8, 6, sx * lx, 2.9, -9);
    addBoxToGeoList(trims[1], 0.85, 0.2, 0.35, sx * lx, 5.7, -9);
  }

  bodies.forEach((list, k) => { if (list.length) g.add(new THREE.Mesh(mergeGeos(list), shinjukuShopMats[k])); });
  const add = (list, mat) => { if (list.length) g.add(new THREE.Mesh(mergeGeos(list), mat)); };
  add(shopfronts, mats.shopfront);
  add(steel, sharedMat.steel);
  trims.forEach((list, k) => add(list, mats.trims[k]));
  add(bulbsA, mats.bulbA);
  add(bulbsB, mats.bulbB);
  add(road, mats.road);
  add(walks, mats.walk);
  g.userData.text = text; // 文字はアトラス完成後に結合する
  // 店先の灯りと突き当たりの大看板を濡れた路面に（交差点の路面にも映る）
  addRoadLight(g, sx * 20, 3.5, -BANK, 0xffb070, { edge: true, strength: 0.5 });
  addRoadLight(g, vistaX, 27, 0, new THREE.Color(vbd), { edge: true, strength: 0.4 });
  return g;
}

export function buildSideStreets(ctx) {
  const atlas = createSignAtlas();
  const mats = {
    shopfront: makeHDRNeonMat(0xffb070, 1.15),
    trims: [sharedMat.neonPink, sharedMat.neonCyan, sharedMat.neonAmber],
    bulbA: makeHDRNeonMat(0xffe7a0, 2.4),
    bulbB: makeHDRNeonMat(0xff6ab8, 2.2),
    road: new THREE.MeshStandardMaterial({ color: 0x1a1a26, roughness: 0.6, metalness: 0.2 }),
    walk: new THREE.MeshStandardMaterial({ color: 0x2a2b3e, roughness: 0.6, metalness: 0.15 })
  };
  const canyons = [];
  for (let i = 0; i < 4; i++) {
    for (const sx of [-1, 1]) {
      const g = buildCanyon(atlas, mats, i, sx);
      g.position.z = -i * 120 - 30; // 交差点と同じ位置
      g.userData.side = sx;
      ctx.group.add(g);
      canyons.push(g);
    }
  }
  const textMat = new THREE.MeshBasicMaterial({ map: atlas.finish(), side: THREE.DoubleSide, toneMapped: false });
  for (const g of canyons) {
    g.add(new THREE.Mesh(mergeGeos(g.userData.text), textMat));
    delete g.userData.text;
  }
  return canyons;
}

// 交差点と同期してループし、区間・ランドマークに応じて片側ずつ出し分ける
export function updateSideStreets(canyons, dz, wrapLimit) {
  for (let i = 0; i < canyons.length; i++) {
    const g = canyons[i];
    wrapStreetZ(g, dz, CONFIG.LOOP_DEPTH, wrapLimit);
    const d = wrapShinjuku(state.lapDistance - g.position.z);
    const sx = g.userData.side;
    const key = shinjukuSectionAt(d).key;
    let visible = key !== 'west' && !(key === 'park' && sx < 0);
    // 駅舎・シネマ・大ガードの付近と、沿道ランドマークの前は空ける
    if (sx > 0 && d > 2060 && d < 2260) visible = false;
    if (sx < 0 && d > 3860 && d < 4070) visible = false;
    if (d > 4470 && d < 4590) visible = false;
    if (shinjukuLandmarkOccupies(d - 20, sx) || shinjukuLandmarkOccupies(d + 20, sx)) visible = false;
    // スマホでは遠い横道を省く（横道の奥が見えるのは交差点に近づいてから）
    if (MOBILE_LOD && -g.position.z > MOBILE_SIDE_STREET_DIST) visible = false;
    g.visible = visible;
  }
}
