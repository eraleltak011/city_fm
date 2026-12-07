// 新宿超遠景：東京都庁ツインタワー＆コクーン風タワー（奥の夜空に抜ける）
import * as THREE from 'three';
import { sharedMat, officeTowerMats, aviationBeaconMat, mergeGeos, addBoxToGeoList, createOfficeTowerMaterial } from '../../../materials.js';
import { applyFogScale } from '../../../materials/fogScale.js';

// 遠景として見せる塔：材質を塔ごとの複製に差し替え、霧の効き（uFogScale）を塔ごとに変えられるようにする。
//   窓の実寸貼りの材質は複製では差し替えが引き継がれないので、作り直す。
//   航空障害灯の複製は beaconMats に集め、毎フレーム共有の色を写す。
function makeFarVisible(group, beaconMats) {
  const fogScale = { value: 1 };
  const cache = new Map();
  group.traverse(o => {
    if (!o.material) return;
    let m = cache.get(o.material);
    if (!m) {
      m = o.material === officeTowerMats[0] ? createOfficeTowerMaterial('#01cdfe') : o.material.clone();
      if (o.material === aviationBeaconMat) beaconMats.push(m);
      applyFogScale(m, fogScale);
      cache.set(o.material, m);
    }
    o.material = m;
  });
  group.userData.fogScale = fogScale;
}

// 西新宿の超高層ビル群（都庁の奥・左に並ぶ）。遠くから見たとき「摩天楼の街」に見えるように。
const WEST_CLUSTER = [
  // [x, z, 幅, 奥行き, 高さ, 頂部の形 0=平ら 1=斜め 2=段]
  [-48, -55, 20, 20, 150, 1],
  [-82, -10, 18, 24, 118, 0],
  [-70, -120, 22, 18, 168, 2],
  [-112, -70, 16, 16, 132, 0],
  [-36, -150, 18, 22, 124, 2],
  [-120, -170, 20, 20, 104, 1]
];
function buildWestCluster(tocho) {
  const mat = officeTowerMats[0];
  const caps = [], beacons = [];
  WEST_CLUSTER.forEach(([x, z, w, d, h, top], k) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.set(x, h / 2, z);
    tocho.add(body);
    if (top === 1) {
      // 斜めに切った頂部（損保の塔のような斜めの屋根）
      const wedge = new THREE.Mesh(new THREE.BoxGeometry(w, 10, d * 1.05), mat);
      wedge.rotation.x = 0.45;
      wedge.position.set(x, h + 1, z);
      tocho.add(wedge);
    } else if (top === 2) {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 14, d * 0.7), mat);
      upper.position.set(x, h + 7, z);
      tocho.add(upper);
      addBoxToGeoList(caps, w * 0.7 + 0.4, 0.5, d * 0.7 + 0.4, x, h + 14, z);
    }
    addBoxToGeoList(caps, w + 0.4, 0.5, d + 0.4, x, h, z);
    const by = h + (top === 2 ? 14 : top === 1 ? 6 : 0) + 1.2;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), aviationBeaconMat);
    beacon.position.set(x + w * 0.3, by, z + d * 0.3);
    beacons.push(beacon);
    // 一部の塔だけ頂部に白い灯りの帯
    if (k % 3 === 1) {
      const glow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5), sharedMat.neonWhite);
      glow.position.set(x, h - 2.5, z);
      tocho.add(glow);
    }
  });
  tocho.add(new THREE.Mesh(mergeGeos(caps), sharedMat.parapetCap), ...beacons);
}

// 生成順: 都庁のGroup → コクーン → 都庁の中身（元のコードの順）
export function buildTowers(ctx) {
  const tocho = new THREE.Group();
  // ガラスの繭と、斜めに交差する白いフレーム。
  const cocoon = new THREE.Group();
  const cocoonBody = new THREE.Mesh(
    new THREE.SphereGeometry(14, 24, 20),
    new THREE.MeshStandardMaterial({ color: 0x263d56, roughness: 0.38, metalness: 0.4, emissive: 0x102337, emissiveIntensity: 0.5 })
  );
  cocoonBody.scale.set(1, 4.2, 1);
  cocoonBody.position.y = 59;
  cocoon.add(cocoonBody);
  const lattice = [];
  const bands = 12, steps = 36;
  for (const direction of [-1, 1]) {
    for (let band = 0; band < bands; band++) {
      for (let k = 0; k < steps; k++) {
        for (const t of [k / steps, (k + 1) / steps]) {
          const phi = 0.06 + t * (Math.PI - 0.12);
          const theta = band * Math.PI * 2 / bands + direction * (t - 0.5) * 3.8;
          const radius = 14.16 * Math.sin(phi);
          lattice.push(radius * Math.cos(theta), 59 + 58.9 * Math.cos(phi), radius * Math.sin(theta));
        }
      }
    }
  }
  const latticeGeo = new THREE.BufferGeometry();
  latticeGeo.setAttribute('position', new THREE.Float32BufferAttribute(lattice, 3));
  cocoon.add(new THREE.LineSegments(latticeGeo, new THREE.LineBasicMaterial({ color: 0xd0e2e8 })));
  cocoon.position.set(52, -2, -330);
  ctx.group.add(cocoon);

  const base = new THREE.Mesh(new THREE.BoxGeometry(36, 70, 22), officeTowerMats[0]); base.position.y = 35;
  const leftT = new THREE.Mesh(new THREE.BoxGeometry(13, 52, 18), officeTowerMats[0]); leftT.position.set(-10.5, 96, 0);
  const rightT = new THREE.Mesh(new THREE.BoxGeometry(13, 52, 18), officeTowerMats[0]); rightT.position.set(10.5, 96, 0);
  const neonL = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.8, 18.4), sharedMat.neonCyan); neonL.position.set(-10.5, 122, 0);
  const neonR = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.8, 18.4), sharedMat.neonCyan); neonR.position.set(10.5, 122, 0);
  // 左右タワー頂部アンテナトラス＆赤色航空障害灯
  [-10.5, 10.5].forEach(tx => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 8.0, 8), sharedMat.silverMetal);
    mast.position.set(tx, 132.6, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), aviationBeaconMat);
    beacon.position.set(tx, 137, 0);
    tocho.add(mast, beacon);
  });
  tocho.add(base, leftT, rightT, neonL, neonR);
  // 頂部は45°ずらした塔屋を重ね、ゴシック風に細くなる輪郭にする
  [-10.5, 10.5].forEach(tx => {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(9, 6, 9), officeTowerMats[0]);
    crown.rotation.y = Math.PI / 4;
    crown.position.set(tx, 125.5, 0);
    const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.5, 9.4), sharedMat.neonWhite);
    crownTrim.rotation.y = Math.PI / 4;
    crownTrim.position.set(tx, 128.6, 0);
    tocho.add(crown, crownTrim);
  });
  // 基壇の中層にも帯を回して、巨大な箱の単調さを崩す
  const band = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.6, 22.4), sharedMat.neonCyan);
  band.position.y = 70.3;
  tocho.add(band);
  buildWestCluster(tocho);
  tocho.position.set(-46, -2, -330);
  ctx.group.add(tocho);
  // 代々木の通信塔：段状の屋根、大時計、細い尖塔を低い車窓から識別できる形にする。
  const docomo = new THREE.Group();
  docomo.name = 'docomo-tower';
  const stone = new THREE.MeshStandardMaterial({ color: 0x9a938e, roughness: 0.8 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x454c59, roughness: 0.65, metalness: 0.25 });
  const clockFace = new THREE.MeshBasicMaterial({ color: 0xffe9c3 });
  const blocks = [], ribs = [], windows = [], litWindows = [], trim = [];
  const glass = new THREE.MeshStandardMaterial({ color: 0x303b48, roughness: 0.42, metalness: 0.35 });
  const lit = new THREE.MeshStandardMaterial({ color: 0xc0a88a, emissive: 0x8b694e, emissiveIntensity: 0.55, roughness: 0.7 });
  addBoxToGeoList(blocks, 30, 74, 23, 0, 37, 0);
  addBoxToGeoList(blocks, 25, 12, 20, 0, 80, 0);
  addBoxToGeoList(blocks, 20, 10, 17, 0, 91, 0);
  addBoxToGeoList(blocks, 14, 8, 13, 0, 100, 0);
  // 四面の窓と縦方向の石の柱。点灯窓は固定し、遠景でも階層が読めるようにする。
  for (let y = 5; y < 73; y += 4) {
    for (let x = -12; x <= 12; x += 3) for (const side of [-1, 1])
      addBoxToGeoList((Math.round(y + x * 2 + side) % 7 === 0) ? litWindows : windows, 1.9, 2.5, 0.12, x, y, side * 11.56);
    for (let z = -9; z <= 9; z += 3) for (const side of [-1, 1])
      addBoxToGeoList((Math.round(y + z * 2 + side) % 7 === 0) ? litWindows : windows, 0.12, 2.5, 1.9, side * 15.06, y, z);
    addBoxToGeoList(trim, 30.4, 0.22, 23.4, 0, y - 1.6, 0);
  }
  for (const x of [-14.5, -7.5, 0, 7.5, 14.5]) for (const side of [-1, 1])
    addBoxToGeoList(ribs, 0.55, 73, 0.35, x, 37, side * 11.65);
  for (const z of [-10.5, -5.2, 0, 5.2, 10.5]) for (const side of [-1, 1])
    addBoxToGeoList(ribs, 0.35, 73, 0.55, side * 15.15, 37, z);
  for (const [y, w, d] of [[74, 30.8, 23.8], [86, 25.8, 20.8], [96, 20.8, 17.8], [104, 14.8, 13.8]])
    addBoxToGeoList(trim, w, 0.65, d, 0, y, 0);
  docomo.add(new THREE.Mesh(mergeGeos(blocks), stone), new THREE.Mesh(mergeGeos(ribs), stone),
    new THREE.Mesh(mergeGeos(trim), roof), new THREE.Mesh(mergeGeos(windows), glass), new THREE.Mesh(mergeGeos(litWindows), lit));
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 7.5, 16, 4), roof);
  crown.rotation.y = Math.PI / 4;
  crown.position.y = 112;
  docomo.add(crown);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.6, 18, 6), sharedMat.silverMetal);
  spire.position.y = 129;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
  beacon.position.y = 138.3;
  docomo.add(spire, beacon);
  // 時計は道路から見える両側に設け、縁と目盛りにも厚みを持たせる。
  for (const side of [-1, 1]) {
    const clock = new THREE.Group();
    clock.position.set(0, 91, side * 8.57);
    if (side < 0) clock.rotation.y = Math.PI;
    const rim = new THREE.Mesh(new THREE.RingGeometry(4.15, 4.6, 32), roof);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(4.15, 32), clockFace);
    dial.position.z = 0.02;
    const marks = [];
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      addBoxToGeoList(marks, 0.22, 0.42, 0.1, Math.sin(angle) * 3.55, Math.cos(angle) * 3.55, 0.1);
    }
    addBoxToGeoList(marks, 0.22, 2.5, 0.12, 0, 1.1, 0.12);
    addBoxToGeoList(marks, 2.0, 0.22, 0.12, 0.85, 0, 0.12);
    clock.add(rim, dial, new THREE.Mesh(mergeGeos(marks), roof));
    docomo.add(clock);
  }
  docomo.position.set(-62, -2, -330);
  ctx.group.add(docomo);
  // 3塔とも遠くから見えるようにする（置き方と霧の効きは index.js の placeSkylineTower）
  const beaconMats = [];
  [tocho, cocoon, docomo].forEach(g => makeFarVisible(g, beaconMats));
  return { tocho, cocoon, docomo, beaconMats };
}
