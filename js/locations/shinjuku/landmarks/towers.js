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
  const blocks = [], ribs = [];
  addBoxToGeoList(blocks, 30, 74, 23, 0, 37, 0);
  addBoxToGeoList(blocks, 25, 12, 20, 0, 80, 0);
  addBoxToGeoList(blocks, 20, 10, 17, 0, 91, 0);
  addBoxToGeoList(blocks, 14, 8, 13, 0, 100, 0);
  for (const x of [-11, -6, 0, 6, 11])
    addBoxToGeoList(ribs, 0.7, 70, 0.5, x, 36, 11.7);
  for (let y = 9; y < 74; y += 5)
    addBoxToGeoList(ribs, 30.3, 0.28, 0.5, 0, y, 11.7);
  docomo.add(new THREE.Mesh(mergeGeos(blocks), stone), new THREE.Mesh(mergeGeos(ribs), roof));
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 7.5, 16, 4), roof);
  crown.rotation.y = Math.PI / 4;
  crown.position.y = 112;
  docomo.add(crown);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.6, 18, 6), sharedMat.silverMetal);
  spire.position.y = 129;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
  beacon.position.y = 138.3;
  docomo.add(spire, beacon);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(4.3, 24), clockFace);
  dial.position.set(0, 91, 8.62);
  const clockHands = [];
  addBoxToGeoList(clockHands, 0.26, 2.7, 0.12, 0, 92.1, 8.8);
  addBoxToGeoList(clockHands, 2.1, 0.25, 0.12, 0.85, 91, 8.8);
  docomo.add(dial, new THREE.Mesh(mergeGeos(clockHands), roof));
  docomo.position.set(-62, -2, -330);
  ctx.group.add(docomo);
  return { tocho, cocoon, docomo };
}
