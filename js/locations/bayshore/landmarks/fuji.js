// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, bayshoreBuildMats, aviationBeaconMat } from '../../../materials.js';

// お台場主役①：フジテレビ球体展望室メガビル（専用広場ごとスクロール接近！）
export function buildFujiBuilding({ group }) {
  const fujiBuilding = new THREE.Group();
  const seaWall = new THREE.Mesh(new THREE.BoxGeometry(32, 6, 26), sharedMat.concrete);
  seaWall.position.y = -1;
  const base = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 22), bayshoreBuildMats[1]);
  base.position.y = 4;
  const tL = new THREE.Mesh(new THREE.BoxGeometry(7.5, 42, 16), bayshoreBuildMats[0]);
  tL.position.set(-9.5, 29, 0);
  const tR = new THREE.Mesh(new THREE.BoxGeometry(7.5, 42, 16), bayshoreBuildMats[0]);
  tR.position.set(9.5, 29, 0);
  // 空中渡り廊下×3本
  [18, 28, 38].forEach(y => {
    const corridor = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 4.2), sharedMat.silverMetal);
    corridor.position.set(0, y, 4);
    const cNeon = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.35, 4.4), sharedMat.neonCyan);
    cNeon.position.set(0, y, 4);
    fujiBuilding.add(corridor, cNeon);
  });
  // 銀色の巨大球体展望室
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(7.6, 24, 18), sharedMat.silverMetal);
  sphere.position.set(0, 32, -2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.1, 0.25, 10, 36), sharedMat.neonPink);
  ring.position.set(0, 32, -2);
  ring.rotation.x = Math.PI / 2.2;
  // 左右タワー頂部アンテナマスト＆赤色航空障害灯
  [-9.5, 9.5].forEach(tx => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 6.0, 8), sharedMat.silverMetal);
    mast.position.set(tx, 53, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aviationBeaconMat);
    beacon.position.set(tx, 56.2, 0);
    fujiBuilding.add(mast, beacon);
  });
  fujiBuilding.add(seaWall, base, tL, tR, sphere, ring);
  fujiBuilding.position.set(34, -1, -245);
  group.add(fujiBuilding);

  return { fujiBuilding };
}
