// 新宿超遠景：東京都庁ツインタワー＆コクーン風タワー（奥の夜空に抜ける）
import * as THREE from 'three';
import { sharedMat, officeTowerMats, aviationBeaconMat, mergeGeos, addBoxToGeoList } from '../../../materials.js';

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
  return { tocho, cocoon, docomo };
}
