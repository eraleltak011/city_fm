// 新宿超遠景：東京都庁ツインタワー＆コクーン風タワー（奥の夜空に抜ける）
import * as THREE from 'three';
import { sharedMat, officeTowerMats, aviationBeaconMat } from '../../../materials.js';

// 生成順: 都庁のGroup → コクーン → 都庁の中身（元のコードの順）
export function buildTowers(ctx) {
  const tocho = new THREE.Group();
  const cocoon = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0x1a284c, wireframe: true, emissive: 0x01cdfe, emissiveIntensity: 0.65 })
  );
  cocoon.scale.set(1.0, 4.2, 1.0);
  cocoon.position.set(52, 54, -330);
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
  return { tocho, cocoon };
}
