// 新宿・中景のオフィスビル（基壇＋ステップバック＋垂直マリオン＋屋上設備＋航空障害灯）
import * as THREE from 'three';
import {
  sharedMat,
  officeTowerMats,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList
} from '../../../materials.js';
import { mergeStaticGroup, addRooftopSilhouette } from '../../../modelDetails.js';

// スロット (b, s, side) のオフィスビルを1棟作る。i = b * 4 + s、z はスロットの位置。
export function buildOfficeBuilding(ctx, { i, side, z }) {
  const bg = new THREE.Group();
  const bw = 15, bh = 26 + (i % 4) * 4.5, bd = 16;
  const oMat = officeTowerMats[i % officeTowerMats.length];
  const officeConcGeos = [];
  const officeFrameGeos = [];

  // 1. 基壇部ポディウム
  const bPodH = 6.0;
  const bPodW = bw * 1.14;
  const bPodD = bd * 1.12;
  addBoxToGeoList(officeConcGeos, bPodW, bPodH, bPodD, 0, bPodH / 2, 0);

  // 2. メインタワー
  const bMidH = (bh - bPodH) * 0.68;
  const bMidMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bMidH, bd), oMat);
  bMidMesh.position.y = bPodH + bMidH / 2;
  const bMidTrim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 0.4, bd + 0.35), sharedMat.neonCyan);
  bMidTrim.position.y = bPodH + bMidH;
  bg.add(bMidMesh, bMidTrim);

  // 3. 上層ステップバック
  const bTopH = (bh - bPodH) * 0.32;
  const bTopW = bw * 0.82;
  const bTopD = bd * 0.82;
  const bTopMesh = new THREE.Mesh(new THREE.BoxGeometry(bTopW, bTopH, bTopD), oMat);
  bTopMesh.position.y = bPodH + bMidH + bTopH / 2;
  const bTopTrim = new THREE.Mesh(new THREE.BoxGeometry(bTopW + 0.35, 0.4, bTopD + 0.35), sharedMat.neonPink);
  bTopTrim.position.y = bPodH + bMidH + bTopH;
  bg.add(bTopMesh, bTopTrim);

  // 4. 道路側窓面の垂直マリオン柱（縦リブフィン・80s高層ビルの陰影）
  const finSpacing = 1.8;
  const finCount = Math.floor(bd / finSpacing);
  const finX = -side * (bw / 2 + 0.14);
  for (let f = 0; f < finCount; f++) {
    const fz = -bd / 2 + 1.0 + f * finSpacing;
    addBoxToGeoList(officeFrameGeos, 0.18, bMidH + bTopH, 0.12, finX, bPodH + (bMidH + bTopH) / 2, fz);
  }
  const floorCount = Math.floor((bMidH + bTopH) / 3.4);
  for (let floor = 1; floor < floorCount; floor++) {
    const y = bPodH + ((bMidH + bTopH) / floorCount) * floor;
    addBoxToGeoList(officeFrameGeos, bw * 0.94, 0.075, 0.10, -side * (bw / 2 + 0.06), y, 0, 0, Math.PI / 2, 0);
  }

  // 5. 屋上設備（機械室・パラペット）をジオメトリリストに追加
  const bRoofY = bPodH + bMidH + bTopH;
  addBoxToGeoList(officeConcGeos, bTopW - 0.2, 0.25, bTopD - 0.2, 0, bRoofY + 0.12, 0);
  const parH = 0.9, parThick = 0.35;
  addBoxToGeoList(officeConcGeos, bTopW, parH, parThick, 0, bRoofY + parH / 2, bTopD / 2 - parThick / 2);
  addBoxToGeoList(officeConcGeos, bTopW, parH, parThick, 0, bRoofY + parH / 2, -bTopD / 2 + parThick / 2);
  addBoxToGeoList(officeConcGeos, parThick, parH, bTopD - parThick * 2, -bTopW / 2 + parThick / 2, bRoofY + parH / 2, 0);
  addBoxToGeoList(officeConcGeos, parThick, parH, bTopD - parThick * 2, bTopW / 2 - parThick / 2, bRoofY + parH / 2, 0);
  addBoxToGeoList(officeConcGeos, bTopW + 0.15, 0.12, bTopD + 0.15, 0, bRoofY + parH + 0.06, 0);
  const phW = bTopW * 0.42, phD = bTopD * 0.42, phH = 2.8;
  addBoxToGeoList(officeConcGeos, phW, phH, phD, bTopW * 0.12, bRoofY + phH / 2, 0);

  // マージしてコンクリートメッシュ追加！
  const mergedOfficeConc = mergeGeos(officeConcGeos);
  if (mergedOfficeConc) bg.add(new THREE.Mesh(mergedOfficeConc, sharedMat.concrete));
  const mergedOfficeFrame = mergeGeos(officeFrameGeos);
  if (mergedOfficeFrame) bg.add(new THREE.Mesh(mergedOfficeFrame, sharedMat.silverMetal));

  // クーリングタワー ＆ アンテナ＋航空障害灯
  const cooling = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.0, 12), sharedMat.hvacBox);
  cooling.position.set(-bTopW * 0.24, bRoofY + 1.0, -bTopD * 0.18);
  const mastH = 5.8;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, mastH, 8), sharedMat.silverMetal);
  mast.position.set(bTopW * 0.12, bRoofY + phH + mastH / 2, 0);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aviationBeaconMat);
  beacon.position.set(bTopW * 0.12, bRoofY + phH + mastH + 0.22, 0);
  bg.add(cooling, mast, beacon);
  // 室外機・アンテナで屋上の輪郭を崩す（材質ごとの結合で既存メッシュにまとまる）
  const roofKit = [];
  addRooftopSilhouette(roofKit, bTopW - 1.2, bTopD - 1.2, bRoofY + 0.25, i * 2 + (side > 0 ? 1 : 0));
  bg.add(new THREE.Mesh(mergeGeos(roofKit), sharedMat.hvacBox));

  mergeStaticGroup(bg);
  bg.position.set(side * 38, 0, z - 3);
  ctx.group.add(bg);
  ctx.buildings.push(bg);
}
