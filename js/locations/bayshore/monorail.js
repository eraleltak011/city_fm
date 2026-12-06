// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { roundedBox, modelMats } from '../../modelDetails.js';
import { sharedMat, mergeGeos, addBoxToGeoList } from '../../materials.js';

// 高架ネオン・モノレール（右側上空を疾走）
export function buildMonorail({ group }) {
  const monorailTrain = new THREE.Group();
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 560, 1, 1, 64), sharedMat.concrete);
  rail.position.set(16.4, 13.8, -240);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.2, 560, 1, 1, 64), sharedMat.neonCyan);
  glow.position.set(16.4, 14.7, -240);
  group.add(rail, glow);

  for (let c = 0; c < 4; c++) {
    const car = new THREE.Group();
    const body = new THREE.Mesh(roundedBox(2.4, 2.5, 9.5, 0.15), modelMats.coachPaint);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 8.2), modelMats.glass);
    win.position.y = 0.25;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.22, 9.4), sharedMat.neonPink);
    stripe.position.y = -0.55;
    const dividers = [];
    for (let z = -3.6; z <= 3.7; z += 1.2) addBoxToGeoList(dividers, 2.55, 0.9, 0.08, 0, 0.25, z);
    car.add(body, win, stripe, new THREE.Mesh(mergeGeos(dividers), sharedMat.silverMetal));
    car.position.z = -c * 10.2;
    monorailTrain.add(car);
  }
  monorailTrain.position.set(16.4, 16.0, -180);
  group.add(monorailTrain);

  return { monorailTrain };
}

export function updateMonorail({ monorailTrain }, dt, dz) {
  monorailTrain.position.z += (dz + 22 * dt);
  if (monorailTrain.position.z > 85) monorailTrain.position.z = -460;
}
