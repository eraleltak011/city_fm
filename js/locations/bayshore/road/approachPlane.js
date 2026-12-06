// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreRoad.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, mergeGeos, addBoxToGeoList } from '../../../materials.js';
import { BAYSHORE_SECTIONS, wrapLap } from '../../../bayshoreSections.js';

const wanganSec = BAYSHORE_SECTIONS.find(s => s.key === 'wangan');

// -------------------------------------------------------------------------
// 湾岸線：羽田へ低空進入する旅客機（着陸灯つき）
// -------------------------------------------------------------------------
export function buildApproachPlane({ group }) {
  const approachPlane = new THREE.Group();
  let approachStrobe = null;
  const p = approachPlane;
  const body = new THREE.MeshStandardMaterial({ color: 0xd9dee8, roughness: 0.4, metalness: 0.5 });
  const geos = [];
  addBoxToGeoList(geos, 3.6, 3.6, 34, 0, 0, 0);
  addBoxToGeoList(geos, 36, 0.5, 6, 0, -0.6, 1);
  addBoxToGeoList(geos, 12, 0.4, 3.4, 0, 0.6, 15);
  addBoxToGeoList(geos, 0.4, 6, 4, 0, 3.6, 15.5);
  const m = mergeGeos(geos);
  if (m) p.add(new THREE.Mesh(m, body));
  const win = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.5, 24), sharedMat.neonAmber);
  win.position.y = 0.6;
  p.add(win);
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), sharedMat.neonRed);
  navL.position.set(-18, -0.6, 2);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), sharedMat.neonMint);
  navR.position.set(18, -0.6, 2);
  approachStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 6), sharedMat.neonWhite);
  approachStrobe.position.set(0, -2, 0);
  // 着陸灯の光芒（前方下向き）
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(9, 70, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff4d6).multiplyScalar(0.6),
      transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    })
  );
  beam.rotation.x = -Math.PI / 2 - 0.25;
  beam.position.set(0, -4, -50);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), sharedMat.neonWhite);
  lamp.position.set(0, -1.6, -17);
  p.add(navL, navR, approachStrobe, beam, lamp);
  // 右手（陸側）から左手（海＝羽田方面）へ横切る
  p.rotation.y = Math.PI / 2;
  p.visible = false;
  group.add(p);

  return { approachPlane, approachStrobe };
}

// 湾岸線の区間内だけ、右手から左手へ横切る
export function updateApproachPlane({ approachPlane, approachStrobe }, elapsed, lapD) {
  const d = wrapLap(lapD);
  const span = wanganSec.end - wanganSec.start;
  const t = (d - wanganSec.start) / span;
  approachPlane.visible = t > 0.05 && t < 0.95;
  if (approachPlane.visible) {
    const u = (t - 0.05) / 0.9;
    approachPlane.position.set(260 - u * 520, 78 - u * 36, -320 + u * 160);
    approachPlane.rotation.z = Math.sin(u * Math.PI) * 0.04;
    if (approachStrobe) approachStrobe.visible = (elapsed % 1.2) < 0.12;
  }
}
