// =========================================================================
// お台場超遠景：東京タワー（レトロサン右脇の夜空に抜ける）
//   実物の比率（全高333m → 約148m）をもとに、トラスの格子で組み直したモデル。
//   - 4本の脚は下で大きく開き、各面の足元に二重のアーチ（間を短い束材でつなぐ）
//   - 面ごとのX形の斜材と水平材。下部の広いパネルは2分割して格子を細かくする
//   - インターナショナルオレンジと白の塗り分け（高さで帯に分ける）
//   - 八角形の2層のメインデッキ（窓の帯と方立）・トップデッキ・段々に細くなるアンテナ
//   - 脚のあいだに収まる足元のビル、デッキの角とアンテナの航空障害灯
//   部材は材質ごとに1メッシュへ結合する（描画コールは約9）。
// =========================================================================
import * as THREE from 'three';
import { makeHDRNeonMat, aviationBeaconMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { BAYSHORE_LAP, LANDMARK_COURSE_POS, wrapLap } from '../../../bayshoreSections.js';
import { addBeam } from './common.js';

const TRUSS_TOP = 115;     // 格子の頂部（ここから上はアンテナ）
const MAIN_DECK_Y = 67;    // メインデッキ（実物150m）
const TOP_DECK_Y = 111;    // トップデッキ（実物250m）
const ARCH_H = 20;         // 足元のアーチの頂点
// 塗り分けの帯の境界（下からオレンジ・白・オレンジ…）
const BANDS = [0, 26, 34, 44, 52, 61, 70, 79, 87, 96, 103, 109, TRUSS_TOP];

// 高さ y での塔の半幅（脚の中心）
function halfWidth(y) {
  const t = 1 - Math.min(y, TRUSS_TOP) / 125;
  return 1.2 + 16.6 * t * t;
}

function bandIsOrange(y) {
  for (let i = 0; i < BANDS.length - 1; i++) if (y < BANDS[i + 1]) return i % 2 === 0;
  return true;
}

// 面（side: 0..3）の上で、面に沿った座標 u（-1..1）と高さ y の点
const FACES = [[1, 0], [0, 1], [-1, 0], [0, -1]];  // 面の外向き法線（x, z）
function facePoint(face, u, y, out = new THREE.Vector3()) {
  const [nx, nz] = FACES[face];
  const w = halfWidth(y);
  // 法線方向に w、接線方向（法線を90°回した向き）に u*w
  return out.set(nx * w - nz * u * w, y, nz * w + nx * u * w);
}

export function buildTokyoTower({ group }) {
  const tokyoTower = new THREE.Group();
  const orangeMat = makeHDRNeonMat(0xff4a22, 1.45);
  const whiteMat = makeHDRNeonMat(0xfff0e2, 1.3);
  const deckGlassMat = makeHDRNeonMat(0xffcf8a, 1.35);
  const topGlassMat = makeHDRNeonMat(0xd8f2ff, 1.5);
  const solidMat = makeHDRNeonMat(0xd9d2cc, 0.85);
  const footMat = new THREE.MeshStandardMaterial({ color: 0x2a2d3a, roughness: 0.7, metalness: 0.2 });
  const footWinMat = makeHDRNeonMat(0xffe0b0, 1.1);

  const orange = [], white = [], deckGlass = [], topGlass = [], solid = [], foot = [], footWin = [], beacons = [];
  const member = (a, b, r) => (bandIsOrange((a.y + b.y) / 2) ? orange : white).push(...beamList(a, b, r));

  // 1. 高さの刻み：下は粗く、上ほど細かく（パネルが正方形に近くなるよう半幅に比例させる）
  const levels = [ARCH_H];
  while (levels[levels.length - 1] < TRUSS_TOP - 0.5) {
    const y = levels[levels.length - 1];
    levels.push(Math.min(TRUSS_TOP, y + Math.max(2.6, halfWidth(y) * 0.9)));
  }

  // 2. 4本の脚（地面から頂部まで。下ほど太い）
  for (let c = 0; c < 4; c++) {
    const sx = c < 2 ? 1 : -1, sz = c % 2 ? 1 : -1;
    const ys = [0, 6, 12, ...levels];
    for (let i = 0; i < ys.length - 1; i++) {
      const a = new THREE.Vector3(sx * halfWidth(ys[i]), ys[i], sz * halfWidth(ys[i]));
      const b = new THREE.Vector3(sx * halfWidth(ys[i + 1]), ys[i + 1], sz * halfWidth(ys[i + 1]));
      const r = 0.62 - 0.4 * (ys[i] / TRUSS_TOP);
      member(a, b, r);
    }
  }

  // 3. 各面の格子：X形の斜材と水平材。広いパネル（半幅6m以上）は横に2分割
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let f = 0; f < 4; f++) {
    for (let i = 0; i < levels.length - 1; i++) {
      const y0 = levels[i], y1 = levels[i + 1];
      const div = halfWidth(y0) > 6 ? 2 : 1;
      const r = 0.2 - 0.09 * (y0 / TRUSS_TOP);
      for (let k = 0; k < div; k++) {
        const u0 = -1 + (2 * k) / div, u1 = -1 + (2 * (k + 1)) / div;
        facePoint(f, u0, y0, p[0]); facePoint(f, u1, y0, p[1]);
        facePoint(f, u0, y1, p[2]); facePoint(f, u1, y1, p[3]);
        member(p[0], p[3], r);
        member(p[1], p[2], r);
        if (k > 0) member(p[0], p[2], r * 0.9); // 分割の中央の縦材
      }
      facePoint(f, -1, y1, p[0]); facePoint(f, 1, y1, p[1]);
      member(p[0], p[1], r * 1.15);
    }
  }

  // 4. 足元の二重アーチ（外アーチと内アーチ、その間の束材）と、アーチから最初の水平材への吊り材
  const ARCH_N = 22;
  for (let f = 0; f < 4; f++) {
    let prevO = null, prevI = null;
    for (let s = 0; s <= ARCH_N; s++) {
      const t = s / ARCH_N;
      const yO = ARCH_H * Math.pow(Math.sin(Math.PI * t), 0.62);
      const yI = (ARCH_H - 2.6) * Math.pow(Math.sin(Math.PI * t), 0.66);
      const o = facePoint(f, (1 - 2 * t), yO);
      const inn = facePoint(f, (1 - 2 * t) * 0.93, yI);
      if (prevO) { member(prevO, o, 0.34); member(prevI, inn, 0.24); }
      if (s % 2 === 1) member(o, inn, 0.14);
      if (s % 3 === 0 && s > 0 && s < ARCH_N) member(o, facePoint(f, 1 - 2 * t, ARCH_H), 0.12);
      prevO = o; prevI = inn;
    }
    // 脚のあいだの低い位置のつなぎ梁（地上約6m）
    member(facePoint(f, -1, 6), facePoint(f, -0.78, 9.5), 0.18);
    member(facePoint(f, 1, 6), facePoint(f, 0.78, 9.5), 0.18);
  }
  // 塔の内側の水平の床組（デッキの高さ）：対角の梁
  for (const y of [MAIN_DECK_Y - 3.6, TOP_DECK_Y - 2]) {
    const w = halfWidth(y);
    member(new THREE.Vector3(-w, y, -w), new THREE.Vector3(w, y, w), 0.16);
    member(new THREE.Vector3(-w, y, w), new THREE.Vector3(w, y, -w), 0.16);
  }

  // 5. メインデッキ：八角形の2層（窓の帯2段・床と屋根のスラブ・方立・下のオレンジの鼻隠し）
  const oct = (list, rTop, rBot, h, y, open = false) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 8, 1, open);
    g.rotateY(Math.PI / 8);
    g.translate(0, y, 0);
    list.push(g);
  };
  const MD_R = 7.6;
  oct(orange, MD_R - 0.6, MD_R - 2.2, 2.2, MAIN_DECK_Y - 3.9);        // 下すぼまりの床下
  oct(solid, MD_R + 0.25, MD_R + 0.25, 0.45, MAIN_DECK_Y - 2.6);
  oct(deckGlass, MD_R, MD_R, 2.1, MAIN_DECK_Y - 1.3, true);           // 1階の窓
  oct(solid, MD_R + 0.2, MD_R + 0.2, 0.4, MAIN_DECK_Y);
  oct(deckGlass, MD_R - 0.4, MD_R - 0.1, 2.0, MAIN_DECK_Y + 1.2, true); // 2階の窓（少し内傾）
  oct(solid, MD_R + 0.05, MD_R - 0.2, 0.55, MAIN_DECK_Y + 2.45);
  oct(orange, MD_R - 1.6, MD_R - 0.4, 1.0, MAIN_DECK_Y + 3.2);         // 屋根
  for (let k = 0; k < 16; k++) {
    // 方立：八角形の辺ごとに2本
    const ang = (k / 16) * Math.PI * 2 + Math.PI / 16;
    const rr = MD_R + 0.05;
    addBoxToGeoList(solid, 0.16, 4.6, 0.16, Math.cos(ang) * rr, MAIN_DECK_Y - 0.1, Math.sin(ang) * rr, 0, -ang, 0);
  }

  // 6. トップデッキ（細長い八角形の展望室）と上下のリング
  const TD_R = 3.2;
  oct(white, TD_R - 0.4, TD_R - 1.2, 1.2, TOP_DECK_Y - 2.1);
  oct(solid, TD_R + 0.2, TD_R + 0.2, 0.3, TOP_DECK_Y - 1.4);
  oct(topGlass, TD_R, TD_R, 2.4, TOP_DECK_Y, true);
  oct(solid, TD_R + 0.15, TD_R + 0.15, 0.35, TOP_DECK_Y + 1.35);
  oct(white, TD_R - 0.8, TD_R, 0.8, TOP_DECK_Y + 1.9);
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
    addBoxToGeoList(solid, 0.12, 2.5, 0.12, Math.cos(ang) * (TD_R + 0.05), TOP_DECK_Y, Math.sin(ang) * (TD_R + 0.05), 0, -ang, 0);
  }

  // 7. アンテナ：段々に細くなる筒（オレンジと白の塗り分け）と点検用の踊り場
  const mast = [
    [TRUSS_TOP, 122, 1.25, 1.05, orange],
    [122, 129, 0.85, 0.7, white],
    [129, 136, 0.6, 0.48, orange],
    [136, 142, 0.4, 0.3, white],
    [142, 146.5, 0.24, 0.16, orange],
    [146.5, 148.2, 0.12, 0.08, white]
  ];
  for (const [y0, y1, rb, rt, list] of mast) {
    addCylinderToGeoList(list, rt, rb, y1 - y0, list === orange && y0 === TRUSS_TOP ? 4 : 8, 0, (y0 + y1) / 2, 0, 0, Math.PI / 4, 0);
  }
  for (const [y, r] of [[122, 1.9], [129, 1.35], [136, 1.0]]) {
    oct(solid, r, r, 0.22, y);
    oct(white, r * 0.98, r * 0.98, 0.5, y + 0.4, true); // 手すり
  }

  // 8. 足元のビル（脚のあいだに収まる5階建て）と屋上の設備
  addBoxToGeoList(foot, 28, 11, 24, 0, 5.5, 0);
  addBoxToGeoList(foot, 18, 2.4, 14, 0, 12.2, 0);
  for (let fl = 0; fl < 4; fl++) {
    const y = 2.2 + fl * 2.3;
    addBoxToGeoList(footWin, 26.5, 1.0, 0.1, 0, y, 12.06);
    addBoxToGeoList(footWin, 26.5, 1.0, 0.1, 0, y, -12.06);
    addBoxToGeoList(footWin, 0.1, 1.0, 22.5, 14.06, y, 0);
    addBoxToGeoList(footWin, 0.1, 1.0, 22.5, -14.06, y, 0);
  }

  // 9. 航空障害灯：メインデッキ・トップデッキの角、アンテナの途中と頂部
  const beacon = (x, y, z, r) => { const g = new THREE.SphereGeometry(r, 8, 6); g.translate(x, y, z); beacons.push(g); };
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
    beacon(Math.cos(ang) * (MD_R + 0.4), MAIN_DECK_Y + 3.0, Math.sin(ang) * (MD_R + 0.4), 0.38);
    beacon(Math.cos(ang) * (TD_R + 0.35), TOP_DECK_Y + 1.9, Math.sin(ang) * (TD_R + 0.35), 0.3);
    beacon(Math.cos(ang) * halfWidth(TRUSS_TOP), TRUSS_TOP, Math.sin(ang) * halfWidth(TRUSS_TOP), 0.3);
  }
  beacon(0, 129.4, 0, 0.4);
  beacon(0, 148.6, 0, 0.7);

  const parts = [
    [orange, orangeMat], [white, whiteMat], [deckGlass, deckGlassMat], [topGlass, topGlassMat],
    [solid, solidMat], [foot, footMat], [footWin, footWinMat], [beacons, aviationBeaconMat]
  ];
  for (const [list, mat] of parts) {
    const geo = mergeGeos(list);
    if (geo) tokyoTower.add(new THREE.Mesh(geo, mat));
  }

  tokyoTower.position.set(90, -4, -365);
  group.add(tokyoTower);
  return { tokyoTower };
}

// addBeam をリストに直接足さず、帯の振り分け用に一旦受け取る
function beamList(a, b, r) {
  const tmp = [];
  addBeam(tmp, a, b, r, 4);
  return tmp;
}

// 東京タワー：芝浦〜レインボーブリッジでは遠景としてゆっくり近づき（視差1/4）、
// 台場に降りると右手後方へ流れ去る
const TOWER_PARALLAX_FROM = -300;
export function placeTokyoTower(tokyoTower, lapD) {
  let d = wrapLap(lapD);
  if (d > BAYSHORE_LAP + TOWER_PARALLAX_FROM) d -= BAYSHORE_LAP;
  const pass = LANDMARK_COURSE_POS.tokyoTowerPass;
  let z;
  if (d < TOWER_PARALLAX_FROM) z = -1000;
  else if (d < pass) z = -700 + (d - TOWER_PARALLAX_FROM) * 0.25;
  else z = -700 + (pass - TOWER_PARALLAX_FROM) * 0.25 + (d - pass);
  tokyoTower.visible = z > -900 && z < 120;
  tokyoTower.position.z = z;
}
