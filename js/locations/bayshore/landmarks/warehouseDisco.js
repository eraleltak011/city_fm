// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreLandmarks.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, createSignTexture, makeHDRNeonMat, addBoxToGeoList } from '../../../materials.js';
import { addMerged, signPlane } from './common.js';

// -------------------------------------------------------------------------
// S1 芝浦：倉庫ディスコ「WAREHOUSE 89」
// -------------------------------------------------------------------------
export function buildWarehouseDisco({ group }) {
  const warehouseLasers = [];
  const warehouseDisco = new THREE.Group();
  const g = warehouseDisco;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3a3f4f, roughness: 0.55, metalness: 0.6 });
  const geos = [];
  // 波板の倉庫2棟
  addBoxToGeoList(geos, 26, 13, 46, 0, 6.5, 0);
  addBoxToGeoList(geos, 18, 9, 30, 20, 4.5, -14);
  // 波板リブ（道路側）
  for (let z = -22; z <= 22; z += 2) addBoxToGeoList(geos, 0.3, 12.6, 0.25, -13.1, 6.5, z);
  addMerged(g, geos, wallMat);

  // 切妻屋根
  const roofGeos = [];
  addBoxToGeoList(roofGeos, 14.2, 0.4, 47, -6.4, 14.3, 0, 0, 0, 0.32);
  addBoxToGeoList(roofGeos, 14.2, 0.4, 47, 6.4, 14.3, 0, 0, 0, -0.32);
  addMerged(g, roofGeos, sharedMat.steel);

  // 道路側のネオン看板と入口
  const sign = signPlane(createSignTexture('WAREHOUSE 89', '#14002a', '#ff7ae0', '#00e5ff', false), 22, 5.4);
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(-13.4, 10.0, 4);
  g.add(sign);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 8), makeHDRNeonMat(0xff5ad8, 1.6));
  door.position.set(-13.2, 2.1, -8);
  g.add(door);
  // 入場待ちの列を照らすフットライト
  const footGeos = [];
  for (let z = -16; z <= 18; z += 2.4) addBoxToGeoList(footGeos, 0.4, 0.2, 0.4, -15.4, 0.1, z);
  addMerged(g, footGeos, sharedMat.neonCyan);
  // 屋根の縁のネオン
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 46.5), sharedMat.neonPink);
  edge.position.set(-13.3, 12.9, 0);
  g.add(edge);

  // 屋根から夜空を薙ぐレーザー（加算合成の細い光柱）
  const colors = [0x00ffd5, 0xff3df0, 0x47a0ff, 0x7dff5a, 0xff3df0, 0x00ffd5];
  colors.forEach((hex, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(-6 + (i % 3) * 6, 14.5, -14 + Math.floor(i / 3) * 28);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.9, 150, 6, 1, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex).multiplyScalar(1.6),
        transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      })
    );
    beam.position.y = 75;
    pivot.add(beam);
    pivot.userData.phase = i * 1.3;
    g.add(pivot);
    warehouseLasers.push(pivot);
  });

  g.position.x = 44;
  group.add(g);

  return { warehouseDisco, warehouseLasers };
}

// 夜空を薙ぐレーザー
export function updateWarehouseDisco({ warehouseDisco, warehouseLasers }, elapsed) {
  if (warehouseDisco.visible) {
    for (let i = 0; i < warehouseLasers.length; i++) {
      const p = warehouseLasers[i];
      const ph = elapsed * 0.9 + p.userData.phase;
      p.rotation.z = Math.sin(ph) * 0.75;
      p.rotation.x = Math.cos(ph * 0.7) * 0.45;
    }
  }
}
