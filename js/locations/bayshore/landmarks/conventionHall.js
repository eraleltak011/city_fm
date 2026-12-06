// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreLandmarks.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, createSignTexture, aviationBeaconMat, addBoxToGeoList } from '../../../materials.js';
import { addMerged, signPlane } from './common.js';

// -------------------------------------------------------------------------
// S6 有明：逆ピラミッドのコンベンションホール
// -------------------------------------------------------------------------
export function buildConventionHall({ group }) {
  const conventionHall = new THREE.Group();
  const g = conventionHall;
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x8c96ab, roughness: 0.35, metalness: 0.8, envMapIntensity: 1.5 });
  // 低層の基壇
  const baseGeos = [];
  addBoxToGeoList(baseGeos, 70, 14, 60, 0, 7, 0);
  addMerged(g, baseGeos, sharedMat.concrete);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(70.4, 4, 60.4), sharedMat.neonBlue);
  glass.position.y = 3;
  g.add(glass);

  // 4基の逆ピラミッド（四角錐を反転）＋支柱
  const pyrGeo = new THREE.ConeGeometry(15, 20, 4, 1);
  pyrGeo.rotateY(Math.PI / 4);
  pyrGeo.rotateX(Math.PI);
  const edgeGeo = new THREE.EdgesGeometry(pyrGeo);
  const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0xfff2c8).multiplyScalar(1.8), toneMapped: false });
  const legGeos = [];
  [[-12, -12], [12, -12], [-12, 12], [12, 12]].forEach(([x, z]) => {
    const p = new THREE.Mesh(pyrGeo, panelMat);
    p.position.set(x, 36, z);
    g.add(p);
    const e = new THREE.LineSegments(edgeGeo, edgeMat);
    e.position.copy(p.position);
    g.add(e);
    addBoxToGeoList(legGeos, 2.2, 14, 2.2, x, 21, z);
  });
  addMerged(g, legGeos, sharedMat.concrete);
  // 屋上の名称サイン
  const sign = signPlane(createSignTexture('ARIAKE CONVENTION', '#060b1c', '#fff2c8', '#3894ff', false), 30, 7);
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(-35.3, 10.5, 0);
  g.add(sign);
  // 正面広場の照明塔
  const towerGeos = [];
  const lightGeos = [];
  for (let z = -24; z <= 24; z += 16) {
    addBoxToGeoList(towerGeos, 0.5, 16, 0.5, -42, 8, z);
    addBoxToGeoList(lightGeos, 0.6, 1.2, 2.4, -42.2, 16.4, z);
  }
  addMerged(g, towerGeos, sharedMat.steel);
  addMerged(g, lightGeos, sharedMat.neonWhite);
  [[-12, -12], [12, 12]].forEach(([x, z]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), aviationBeaconMat);
    b.position.set(x, 46.5, z);
    g.add(b);
  });

  g.position.x = 66;
  group.add(g);

  return { conventionHall };
}
