// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreLandmarks.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, aviationBeaconMat, addBoxToGeoList } from '../../../materials.js';
import { addMerged } from './common.js';

export const TERMINAL_LEN = 220;

// -------------------------------------------------------------------------
// S8 湾岸線：コンテナターミナル（ガントリークレーン群＋コンテナ）
// -------------------------------------------------------------------------
export function buildContainerTerminal({ group }) {
  const containerTerminal = new THREE.Group();
  const g = containerTerminal;
  // 岸壁エプロン
  const apron = new THREE.Mesh(new THREE.BoxGeometry(90, 3, TERMINAL_LEN, 1, 1, 24), sharedMat.concrete);
  apron.position.set(62, -2.2, -TERMINAL_LEN / 2);
  g.add(apron);

  // ガントリークレーン（脚・ブーム・機械室）
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.5, metalness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.45, metalness: 0.5 });
  const redGeos = [];
  const whiteGeos = [];
  const lampGeos = [];
  const beacons = [];
  for (let c = 0; c < 4; c++) {
    const z = -30 - c * 50;
    const cx = 62;
    [-9, 9].forEach(lz => {
      addBoxToGeoList(redGeos, 1.4, 38, 1.4, cx - 9, 18, z + lz);
      addBoxToGeoList(redGeos, 1.4, 38, 1.4, cx + 9, 18, z + lz);
    });
    addBoxToGeoList(redGeos, 1.2, 1.2, 19, cx - 9, 24, z);
    addBoxToGeoList(redGeos, 1.2, 1.2, 19, cx + 9, 24, z);
    // 海側（道路側）へ張り出すブーム
    addBoxToGeoList(whiteGeos, 52, 2.2, 3.2, cx - 18, 37, z);
    addBoxToGeoList(whiteGeos, 7, 5, 6, cx - 4, 41, z);
    addBoxToGeoList(whiteGeos, 1.0, 14, 1.0, cx + 4, 44, z, 0, 0, 0.4);
    addBoxToGeoList(lampGeos, 52, 0.25, 0.25, cx - 18, 35.8, z + 1.7);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
    b.position.set(cx - 43, 38.6, z);
    beacons.push(b);
  }
  addMerged(g, redGeos, craneMat);
  addMerged(g, whiteGeos, whiteMat);
  addMerged(g, lampGeos, sharedMat.neonAmber);
  beacons.forEach(b => g.add(b));

  // 積み上げコンテナ（InstancedMesh＋色ばらつき）
  const cols = [0xb8432f, 0x2f6fb8, 0x3b8f4e, 0xd8a12a, 0x8a8f99, 0x6b3fa0];
  const rows = 9, bays = 16, tiers = 3;
  const cont = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.5, 2.6, 12),
    new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.45 }),
    rows * bays * tiers
  );
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let b = 0; b < bays; b++) {
      const h = 1 + ((r * 7 + b * 3) % tiers);
      for (let t = 0; t < tiers; t++) {
        // 積まない段は地中へ退避（インスタンス数は固定）
        dummy.position.set(76 + r * 2.9, t < h ? 0.6 + t * 2.6 : -50, -14 - b * 12.8);
        dummy.updateMatrix();
        cont.setMatrixAt(k, dummy.matrix);
        col.setHex(cols[(r * 5 + b * 3 + t) % cols.length]);
        cont.setColorAt(k, col);
        k++;
      }
    }
  }
  cont.frustumCulled = false;
  g.add(cont);

  group.add(g);

  return { containerTerminal };
}
