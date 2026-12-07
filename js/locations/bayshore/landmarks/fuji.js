// =========================================================================
// お台場主役①：球体展望室の放送局ビル（臨海副都心の格子建築をモチーフにしたオリジナル造形）
//   - 2棟のタワーを外付けの格子フレーム（柱と梁の正方形のグリッド）が包む
//   - 2棟のあいだを、高さをずらした空中回廊（ガラス張り）と縦の格子がつなぎ、向こう側の夜空が抜ける
//   - 上層に銀色の球体展望室。緯線・経線のパネル目地と、球を抱える支持リング・斜めの支柱
//   - 道路側に大階段（屋上庭園へ上がる）、屋上のアンテナと航空障害灯
//   静的部品は材質ごとに結合する。外形の寸法は旧モデルとほぼ同じ（周辺の退避範囲は変えない）。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, bayshoreBuildMats, aviationBeaconMat, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

const TOWER_X = 9.5;
const TOWER_W = 8;
const TOWER_D = 17;
const BASE_Y = 2;          // タワー本体の下端（基壇の上）
const TOWER_H = 46;
const SPHERE_Y = 35;
const SPHERE_R = 7.4;

export function buildFujiBuilding({ group }) {
  const fujiBuilding = new THREE.Group();
  const glassMat = makeHDRNeonMat(0x9fd6ff, 0.9);
  const warmGlassMat = makeHDRNeonMat(0xffd8a0, 0.95);
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x5c6474, roughness: 0.4, metalness: 0.85 });
  const geo = { concrete: [], frame: [], glass: [], warm: [], seam: [], cyan: [], beacon: [], steel: [] };
  const box = (k, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => addBoxToGeoList(geo[k], w, h, d, x, y, z, rx, ry, rz);
  const cyl = (k, rt, rb, h, seg, x, y, z, rx = 0, ry = 0, rz = 0) => addCylinderToGeoList(geo[k], rt, rb, h, seg, x, y, z, rx, ry, rz);

  // 1. 護岸の基壇と低層部（エントランスのガラス・庇）
  box('concrete', 34, 6, 28, 0, -1, 0);
  const podium = new THREE.Mesh(new THREE.BoxGeometry(30, 9, 23), bayshoreBuildMats[1]);
  podium.position.y = 2 + 4.5 - 2.5;
  fujiBuilding.add(podium);
  box('warm', 0.12, 3.2, 16, -15.06, 1.6, 0);
  box('warm', 22, 3.2, 0.12, 0, 1.6, 11.56);
  box('frame', 4, 0.35, 18, -16.8, 3.6, 0);
  box('cyan', 4.1, 0.12, 18.1, -16.8, 3.4, 0);

  // 2. 2棟のタワー：窓のある本体を、外付けの柱・梁のグリッドが包む
  for (const sx of [-1, 1]) {
    const tx = sx * TOWER_X;
    const body = new THREE.Mesh(new THREE.BoxGeometry(TOWER_W - 0.6, TOWER_H, TOWER_D - 0.6), bayshoreBuildMats[0]);
    body.position.set(tx, BASE_Y + TOWER_H / 2, 0);
    fujiBuilding.add(body);
    const hx = TOWER_W / 2, hz = TOWER_D / 2;
    // 縦の柱（面ごとに等間隔）
    for (let k = 0; k <= 4; k++) {
      const z = -hz + (TOWER_D / 4) * k;
      for (const fx of [-hx, hx]) box('frame', 0.55, TOWER_H + 0.6, 0.55, tx + fx, BASE_Y + TOWER_H / 2, z);
    }
    for (let k = 1; k < 2; k++) {
      for (const fz of [-hz, hz]) box('frame', 0.55, TOWER_H + 0.6, 0.55, tx - hx + TOWER_W / 2 * k, BASE_Y + TOWER_H / 2, fz);
    }
    // 水平の梁（約4.6mごと）で正方形の格子にする
    for (let y = BASE_Y; y <= BASE_Y + TOWER_H + 0.1; y += TOWER_H / 10) {
      for (const fx of [-hx, hx]) box('frame', 0.5, 0.5, TOWER_D + 0.5, tx + fx, y, 0);
      for (const fz of [-hz, hz]) box('frame', TOWER_W + 0.5, 0.5, 0.5, tx, y, fz);
    }
    // 屋上：機械室・パラペットの光の縁・アンテナ・航空障害灯
    box('concrete', TOWER_W - 2, 2.6, TOWER_D - 6, tx, BASE_Y + TOWER_H + 1.3, -1);
    box('cyan', TOWER_W + 0.6, 0.18, 0.18, tx, BASE_Y + TOWER_H + 0.35, hz + 0.3);
    box('cyan', TOWER_W + 0.6, 0.18, 0.18, tx, BASE_Y + TOWER_H + 0.35, -hz - 0.3);
    cyl('steel', 0.1, 0.24, 8, 6, tx + sx * 1.5, BASE_Y + TOWER_H + 6.6, 3);
    cyl('steel', 0.08, 0.16, 4.5, 6, tx - sx * 1.2, BASE_Y + TOWER_H + 4.8, -4);
    const bc = new THREE.SphereGeometry(0.42, 8, 6); bc.translate(tx + sx * 1.5, BASE_Y + TOWER_H + 10.8, 3); geo.beacon.push(bc);
    for (const fz of [-hz, hz]) {
      const b2 = new THREE.SphereGeometry(0.3, 8, 6); b2.translate(tx + sx * hx, BASE_Y + TOWER_H + 0.6, fz); geo.beacon.push(b2);
    }
  }

  // 3. 2棟をつなぐ空中回廊：手前（+z）と奥（-z）で高さをずらし、間を縦の格子でつなぐ
  const spanX = TOWER_X * 2 - TOWER_W;   // 2棟のあいだ
  const corridor = (y, z, h) => {
    box('frame', spanX + 0.4, 0.5, 4.6, 0, y - h / 2, z);
    box('frame', spanX + 0.4, 0.5, 4.6, 0, y + h / 2, z);
    box(y > 30 ? 'warm' : 'glass', spanX, h - 0.4, 4.2, 0, y, z);
    box('cyan', spanX + 0.5, 0.14, 0.14, 0, y - h / 2 - 0.3, z + 2.35);
  };
  for (const y of [BASE_Y + 9.2, BASE_Y + 18.4, BASE_Y + 41.4]) corridor(y, 6.2, 3.4);
  for (const y of [BASE_Y + 13.8, BASE_Y + 23]) corridor(y, -6.2, 3.4);
  // 手前の面の縦格子（回廊のあいだの正方形の開口を作る）。球の高さは開けて、正面から球が見えるようにする
  const gridTop = SPHERE_Y - SPHERE_R - 1;
  for (const x of [-spanX / 2 + 0.25, -spanX / 6, spanX / 6, spanX / 2 - 0.25]) {
    box('frame', 0.45, gridTop - BASE_Y, 0.45, x, (gridTop + BASE_Y) / 2, 8.4);
  }
  for (let y = BASE_Y + 4.6; y < gridTop + 0.1; y += 4.6) box('frame', spanX, 0.4, 0.4, 0, y, 8.4);
  // 球の上の門型の梁（両タワーの頂部をつなぐ）
  box('frame', spanX + 0.6, 1.2, 1.2, 0, BASE_Y + TOWER_H - 0.6, 8.4);
  box('frame', spanX + 0.6, 1.2, 1.2, 0, BASE_Y + TOWER_H - 0.6, -8.4);

  // 4. 球体展望室：銀色の球・パネルの目地（緯線・経線）・ガラスの帯・支持リングと支柱
  // チタンの球：夜もライトアップで浮かぶよう、青白い自発光を少し足す
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.28, metalness: 0.8,
    emissive: 0x5a6a88, emissiveIntensity: 0.55 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(SPHERE_R, 40, 28), titaniumMat);
  sphere.position.set(0, SPHERE_Y, 0.5);
  fujiBuilding.add(sphere);
  for (const lat of [-0.62, -0.32, 0.32, 0.62, 0.86]) {
    const r = SPHERE_R * Math.cos(Math.asin(lat)) + 0.04;
    const t = new THREE.TorusGeometry(r, 0.07, 4, 48);
    t.rotateX(Math.PI / 2); t.translate(0, SPHERE_Y + lat * SPHERE_R, 0.5);
    geo.seam.push(t);
  }
  for (let m = 0; m < 6; m++) {
    const t = new THREE.TorusGeometry(SPHERE_R + 0.04, 0.06, 4, 48);
    t.rotateY((m / 6) * Math.PI); t.translate(0, SPHERE_Y, 0.5);
    geo.seam.push(t);
  }
  // 展望室の窓の帯（赤道の少し上）
  {
    const band = new THREE.CylinderGeometry(SPHERE_R * 0.985, SPHERE_R * 0.995, 1.5, 40, 1, true);
    band.translate(0, SPHERE_Y + 0.9, 0.5);
    geo.warm.push(band);
  }
  // 支持リング（赤道の下。両端はタワーに食い込む）と、タワーから球の下側への斜めの支柱
  {
    const ring = new THREE.TorusGeometry(SPHERE_R + 0.5, 0.42, 6, 40);
    ring.rotateX(Math.PI / 2); ring.translate(0, SPHERE_Y - 1.6, 0.5);
    geo.frame.push(ring);
    for (const sx of [-1, 1]) {
      for (const dz of [-4, 3]) {
        // タワーの格子から球の下側へ斜めに支える
        box('frame', 0.5, 7.5, 0.5, sx * 4.8, SPHERE_Y - 6.3, dz, 0, 0, sx * 0.55);
      }
    }
  }
  // 球を巡るネオンの輪（夜の目印）
  const ring = new THREE.Mesh(new THREE.TorusGeometry(SPHERE_R + 0.55, 0.22, 8, 48), sharedMat.neonPink);
  ring.position.set(0, SPHERE_Y, 0.5);
  ring.rotation.x = Math.PI / 2.2;
  fujiBuilding.add(ring);

  // 5. 道路側の大階段：地上から低層部の屋上庭園へ（手すりと段鼻の照明）
  const STEPS = 22;
  for (let s = 0; s < STEPS; s++) {
    const y = 0.2 + s * (6.6 / STEPS);
    const z = 13.5 - s * 0.95;
    box('concrete', 6, 6.6 / STEPS + 0.05, 1.0, -18.5, y, z);
    if (s % 2 === 0) box('cyan', 5.6, 0.05, 0.08, -18.5, y + 0.17, z + 0.48);
  }
  for (const ex of [-21.6, -15.4]) {
    const len = Math.hypot(STEPS * 0.95, 6.6);
    box('steel', 0.1, 0.1, len, ex, 4.4, 13.5 - STEPS * 0.95 / 2, Math.atan2(6.6, STEPS * 0.95), 0, 0);
  }
  box('concrete', 6, 0.5, 8, -18.5, 6.6, -12);
  // 屋上庭園の植え込みと照明柱
  for (const z of [-9, -3, 3]) {
    box('frame', 0.12, 3, 0.12, -14, 8.5, z);
    box('cyan', 0.5, 0.12, 0.5, -14, 10, z);
  }

  const mats = {
    concrete: sharedMat.concrete, frame: sharedMat.silverMetal, glass: glassMat, warm: warmGlassMat,
    seam: seamMat, cyan: sharedMat.neonCyan, beacon: aviationBeaconMat, steel: sharedMat.steel
  };
  for (const [k, list] of Object.entries(geo)) {
    const g = mergeGeos(list);
    if (g) fujiBuilding.add(new THREE.Mesh(g, mats[k]));
  }

  fujiBuilding.position.set(34, -1, -245);
  group.add(fujiBuilding);
  return { fujiBuilding };
}
