// =========================================================================
// お台場主役②：自由の女神像（台場のレプリカ像をモチーフに作り込んだモデル）
//   台座：基壇の段・角の付柱・各面のくぼんだパネルと小さな列柱（ロッジア）・コーニス・展望バルコニー
//   像：裾の広がる回転体のローブと縦のひだ、斜めに掛かる肩掛け、背中のマント、
//       顔と後ろ髪、王冠の輪と放射状の7本の光条、掲げた右腕と袖のたるみ、
//       左腕に抱えた銘板、金色の火皿と手すりのある松明、揺らめく炎
//   像の正面は +z（近づく車の方）。右手（-x 側）に松明を掲げる。部品は材質ごとに結合する。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { addTaperBeam, placeGeo } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BASE = 10.6; // 像の足元の高さ

export function buildLibertyStatue({ group }) {
  const libertyStatue = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd8cfbc, roughness: 0.8, metalness: 0.05,
    emissive: 0x3a3428, emissiveIntensity: 0.55 });
  const statueMat = new THREE.MeshStandardMaterial({ color: 0x3aa592, roughness: 0.42, metalness: 0.4,
    emissive: 0x0c3b30, emissiveIntensity: 0.6 });
  const goldMat = makeHDRNeonMat(0xffc45a, 1.5);
  const stone = [], steel = [], statue = [], gold = [];

  // 1. 台座
  addBoxToGeoList(stone, 11, 0.6, 11, 0, 0.3, 0);
  addBoxToGeoList(stone, 10, 0.5, 10, 0, 0.85, 0);
  addBoxToGeoList(stone, 8.4, 3.0, 8.4, 0, 2.6, 0);             // 基壇
  addBoxToGeoList(stone, 8.8, 0.35, 8.8, 0, 4.2, 0);            // 基壇の笠石
  addBoxToGeoList(stone, 6.2, 4.6, 6.2, 0, 6.6, 0);             // 主塔（くぼんだ面）
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBoxToGeoList(stone, 0.9, 4.6, 0.9, sx * 3.05, 6.6, sz * 3.05); // 角の付柱
  }
  for (let f = 0; f < 4; f++) {
    const ang = (f * Math.PI) / 2;
    const nx = Math.sin(ang), nz = Math.cos(ang);
    // 面の中央の浮き彫りパネル（額縁）と、上部の小さな列柱
    addBoxToGeoList(stone, 3.2, 2.0, 0.18, nx * 3.12, 5.6, nz * 3.12, 0, ang, 0);
    addBoxToGeoList(stone, 3.6, 0.22, 0.32, nx * 3.15, 7.2, nz * 3.15, 0, ang, 0);
    for (let c = -1.5; c <= 1.5; c += 1) {
      const tx = -nz * c, tz = nx * c;
      addCylinderToGeoList(stone, 0.16, 0.18, 1.2, 8, nx * 3.3 + tx, 7.95, nz * 3.3 + tz);
    }
    addBoxToGeoList(stone, 3.8, 0.2, 0.5, nx * 3.3, 8.62, nz * 3.3, 0, ang, 0);
  }
  addBoxToGeoList(stone, 7.4, 0.55, 7.4, 0, 9.0, 0);             // コーニス
  addBoxToGeoList(stone, 6.0, 0.9, 6.0, 0, 9.7, 0);              // 屋階
  addCylinderToGeoList(stone, 2.3, 2.5, 0.5, 16, 0, BASE - 0.25, 0); // 像の足元の円台
  // 展望バルコニーの手すりと支柱
  for (let f = 0; f < 4; f++) {
    const ang = (f * Math.PI) / 2;
    const nx = Math.sin(ang), nz = Math.cos(ang);
    addBoxToGeoList(steel, 7.2, 0.08, 0.08, nx * 3.6, 9.95, nz * 3.6, 0, ang, 0);
    for (let c = -3.4; c <= 3.4; c += 0.85) addBoxToGeoList(steel, 0.05, 0.62, 0.05, nx * 3.6 - nz * c, 9.62, nz * 3.6 + nx * c);
  }

  // 2. ローブ（裾の広がる回転体。前後に少し薄い楕円）と縦のひだ
  {
    const prof = [[2.45, 0], [2.4, 0.4], [2.15, 1.6], [1.9, 3.0], [1.68, 4.6], [1.55, 6.0], [1.52, 6.9]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    placeGeo(statue, new THREE.LatheGeometry(prof, 20), 0, BASE, 0, 0, 0, 0, 1, 1, 0.8);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      addTaperBeam(statue, V(c * 2.38, BASE + 0.15, s * 2.38 * 0.8), V(c * 1.58, BASE + 5.8, s * 1.58 * 0.8),
        0.17, 0.07, 6);
    }
    // 前へ踏み出した左足のつま先とサンダル
    placeGeo(statue, new THREE.SphereGeometry(0.42, 10, 8), 0.7, BASE + 0.25, 2.05, 0, 0, 0, 1, 0.6, 1.5);
  }

  // 3. 上半身・肩掛け・マント
  placeGeo(statue, new THREE.SphereGeometry(1, 16, 12), 0, BASE + 7.6, 0, 0, 0, 0, 1.6, 2.1, 1.15);
  addBoxToGeoList(statue, 0.7, 4.2, 0.35, 0.15, BASE + 7.5, 0.95, 0, 0, -0.62);  // 胸を斜めに横切る肩掛け
  addBoxToGeoList(statue, 2.6, 4.6, 0.4, 0.4, BASE + 6.6, -1.05, -0.12, 0, 0.12); // 背中のマント
  addTaperBeam(statue, V(1.2, BASE + 9.0, -0.6), V(1.9, BASE + 3.2, -0.9), 0.7, 1.2, 8); // 左肩から垂れる布

  // 4. 首・顔・髪・王冠
  const HEAD = BASE + 11.1;
  addCylinderToGeoList(statue, 0.48, 0.62, 1.1, 10, 0, BASE + 9.9, 0);
  placeGeo(statue, new THREE.SphereGeometry(0.85, 16, 12), 0, HEAD, 0.05, 0, 0, 0, 0.88, 1.08, 0.95);
  addBoxToGeoList(statue, 0.16, 0.4, 0.25, 0, HEAD - 0.05, 0.85, -0.25, 0, 0);       // 鼻筋
  addBoxToGeoList(statue, 0.5, 0.18, 0.3, 0, HEAD - 0.55, 0.7);                       // あご
  placeGeo(statue, new THREE.SphereGeometry(0.55, 10, 8), 0, HEAD - 0.1, -0.75, 0, 0, 0, 1.2, 1, 0.9); // 後ろ髪のまげ
  {
    const diadem = new THREE.TorusGeometry(0.86, 0.14, 6, 20);
    placeGeo(statue, diadem, 0, HEAD + 0.55, 0.02, Math.PI / 2 - 0.12, 0, 0, 1, 1, 1);
    // 7本の光条：額の上から前半分に扇状に広がり、少し上を向く
    for (let k = -3; k <= 3; k++) {
      const yaw = k * 0.42;
      const dir = V(Math.sin(yaw), 0.42, Math.cos(yaw)).normalize();
      const start = V(dir.x * 0.85, HEAD + 0.6, dir.z * 0.85);
      const end = start.clone().addScaledVector(dir, 1.9);
      addTaperBeam(statue, start, end, 0.16, 0.02, 4);
    }
  }

  // 5. 掲げた右腕（-x）と袖のたるみ・松明
  const shoulderR = V(-1.35, BASE + 9.0, 0.05), elbowR = V(-2.05, BASE + 11.6, 0.25), wristR = V(-2.7, BASE + 13.9, 0.45);
  addTaperBeam(statue, shoulderR, elbowR, 0.62, 0.48, 10);
  addTaperBeam(statue, elbowR, wristR, 0.46, 0.34, 10);
  placeGeo(statue, new THREE.SphereGeometry(0.5, 10, 8), elbowR.x, elbowR.y, elbowR.z);
  addTaperBeam(statue, V(-1.6, BASE + 9.4, 0.1), V(-1.95, BASE + 7.2, 0.15), 0.8, 0.25, 8); // 袖の垂れ
  placeGeo(statue, new THREE.SphereGeometry(0.42, 10, 8), wristR.x - 0.05, wristR.y + 0.25, wristR.z, 0, 0, 0, 1, 1.2, 1); // 拳
  const torchTop = V(-3.15, BASE + 15.3, 0.6);
  addTaperBeam(statue, V(-2.68, BASE + 13.7, 0.45), torchTop, 0.22, 0.28, 8);  // 松明の柄
  {
    // 金色の火皿（回転体）と、そのまわりの手すり付きバルコニー
    const cup = [[0.25, 0], [0.55, 0.25], [0.9, 0.7], [1.0, 0.85], [0.92, 0.95]].map(([r, y]) => new THREE.Vector2(r, y));
    placeGeo(gold, new THREE.LatheGeometry(cup, 16), torchTop.x, torchTop.y, torchTop.z, 0, 0, 0.25);
    placeGeo(gold, new THREE.TorusGeometry(1.15, 0.06, 4, 20), torchTop.x - 0.18, torchTop.y + 0.75, torchTop.z, Math.PI / 2, 0.25, 0);
  }

  // 6. 左腕と銘板（+x 側、胸元に抱える）
  const shoulderL = V(1.35, BASE + 8.9, 0), elbowL = V(1.95, BASE + 7.0, 0.55), handL = V(1.45, BASE + 6.4, 1.35);
  addTaperBeam(statue, shoulderL, elbowL, 0.58, 0.45, 10);
  addTaperBeam(statue, elbowL, handL, 0.44, 0.34, 10);
  addBoxToGeoList(statue, 1.15, 2.3, 0.32, 1.75, BASE + 7.3, 1.25, 0.18, -0.35, -0.22);
  addBoxToGeoList(statue, 1.25, 0.14, 0.4, 1.68, BASE + 8.45, 1.12, 0.18, -0.35, -0.22); // 銘板の上の縁

  for (const [list, mat] of [[stone, stoneMat], [steel, sharedMat.silverMetal], [statue, statueMat], [gold, goldMat]]) {
    const g = mergeGeos(list);
    if (g) libertyStatue.add(new THREE.Mesh(g, mat));
  }

  // 7. 松明の炎（しずく形の回転体。毎フレーム揺らめく）
  const flameProf = [[0, 0], [0.55, 0.25], [0.75, 0.7], [0.6, 1.3], [0.3, 1.9], [0, 2.4]].map(([r, y]) => new THREE.Vector2(r, y));
  const libertyFlame = new THREE.Mesh(new THREE.LatheGeometry(flameProf, 14), sharedMat.neonAmber);
  libertyFlame.position.set(torchTop.x - 0.25, torchTop.y + 0.8, torchTop.z);
  libertyFlame.rotation.z = 0.2;

  // 8. 台座の角の投光器（光柱の円錐は像を覆い隠すので置かず、器具の光で照らし上げを表す）
  const floodMat = makeHDRNeonMat(0xb8ffe6, 2.2);
  const flood = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addCylinderToGeoList(flood, 0.28, 0.34, 0.5, 10, sx * 3.25, 10.2, sz * 3.25, sz * 0.5, 0, -sx * 0.5);
  }
  libertyStatue.add(new THREE.Mesh(mergeGeos(flood), floodMat), libertyFlame);
  libertyStatue.position.set(24, -1, -96);
  group.add(libertyStatue);
  return { libertyStatue, libertyFlame };
}

// トーチの炎の揺らめき（縦に伸び縮みし、横に少し揺れる）
export function updateLibertyStatue({ libertyFlame }, elapsed) {
  if (!libertyFlame) return;
  const s = 0.92 + Math.sin(elapsed * 9) * 0.1;
  libertyFlame.scale.set(s, 0.9 + Math.sin(elapsed * 7.3 + 1) * 0.16, s);
  libertyFlame.rotation.z = 0.2 + Math.sin(elapsed * 5.1) * 0.08;
}
