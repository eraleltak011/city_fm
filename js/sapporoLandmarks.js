// =========================================================================
// 札幌：区間専用ランドマーク（周回位置固定）
//   札幌駅前通: 時計台（白い木造の演武場＋赤い屋根の時計塔）
//   大通公園 : テレビ塔（オレンジに光る鉄骨タワー＋現在時刻のデジタル時計）、
//              雪まつりの大雪像（雪の城・巨大だるま・雪の滑り台）＋プロジェクション照明
//   すすきの : 交差点角のウイスキー紳士の巨大ネオン＋気温・時刻表示板
//   豊平川   : 豊平橋（3連アーチ）・凍てつく川面と流氷・藻岩山のスキー場とアンテナ群
//   北3条通  : 赤れんが庁舎（八角塔ドーム・前庭）
//   北大通   : 赤れんがの煙突
// =========================================================================

import * as THREE from 'three';
import {
  sharedMat,
  createSignTexture,
  makeHDRNeonMat,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { sapporoCourse, SAPPORO_LANDMARK_POS, SAPPORO_SECTIONS } from './sapporoSections.js';

export const sapporoLandmarkGroup = new THREE.Group();
const P = SAPPORO_LANDMARK_POS;

function addMerged(parent, geos, mat) {
  const g = mergeGeos(geos);
  if (!g) return null;
  const m = new THREE.Mesh(g, mat);
  parent.add(m);
  return m;
}

// 2点を結ぶ円柱（鉄骨部材・アーチ部材）
const _up = new THREE.Vector3(0, 1, 0);
function addBeam(list, ax, ay, az, bx, by, bz, r, seg = 5) {
  const a = new THREE.Vector3(ax, ay, az);
  const b = new THREE.Vector3(bx, by, bz);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, dir.normalize()));
  geo.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  list.push(geo);
}

function makeCanvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// -------------------------------------------------------------------------
// 共有マテリアル
// -------------------------------------------------------------------------
export const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6eef8, roughness: 0.85, metalness: 0.0, emissive: 0x3a4a66, emissiveIntensity: 0.6 });
// 雪像のプロジェクション照明（毎フレーム色相を変える）
const sculptMat = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.8, metalness: 0.0, emissive: 0x6a7cff, emissiveIntensity: 0.6 });
const towerOrangeMat = makeHDRNeonMat(0xff8a2a, 1.35);
const towerWhiteMat = makeHDRNeonMat(0xfff1d6, 2.2);
const woodWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f2f6, roughness: 0.6, metalness: 0.02, emissive: 0x8090b0, emissiveIntensity: 0.42 });
const redRoofMat = new THREE.MeshStandardMaterial({ color: 0x8a2a2a, roughness: 0.55, metalness: 0.2, emissive: 0x3a0a0a, emissiveIntensity: 0.5 });
const brickMat = new THREE.MeshStandardMaterial({ color: 0x8a3a2a, roughness: 0.85, metalness: 0.02, emissive: 0x401408, emissiveIntensity: 0.55 });
const slateMat = new THREE.MeshStandardMaterial({ color: 0x2a3a40, roughness: 0.5, metalness: 0.35, emissive: 0x0a1418, emissiveIntensity: 0.4 });
const concMat = new THREE.MeshStandardMaterial({ color: 0x2a2c38, roughness: 0.85, metalness: 0.1 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x14151f, roughness: 0.85, metalness: 0.1 });
const warmWinMat = makeHDRNeonMat(0xffcf8a, 1.7);
const uplightMat = makeHDRNeonMat(0xffd9a0, 2.4);
const arcLampMat = makeHDRNeonMat(0xbfe4ff, 2.6);
const slopeLightMat = makeHDRNeonMat(0xf2f6ff, 2.2);
const waterMat = new THREE.MeshStandardMaterial({ color: 0x0a1428, roughness: 0.12, metalness: 0.7, envMapIntensity: 1.6 });

function uplight(parent, x, z, r = 0.5) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 10), uplightMat);
  m.position.set(x, 0.06, z);
  parent.add(m);
}

// -------------------------------------------------------------------------
// テレビ塔（大通公園の東端：オレンジにライトアップされた鉄骨タワー＋デジタル時計）
// -------------------------------------------------------------------------
const clockCanvas = document.createElement('canvas');
clockCanvas.width = 512; clockCanvas.height = 192;
const clockTex = new THREE.CanvasTexture(clockCanvas);
clockTex.colorSpace = THREE.SRGBColorSpace;
clockTex.anisotropy = 8;
let lastClockText = '';
function drawClock(text) {
  const ctx = clockCanvas.getContext('2d');
  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#3a3f55';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 182);
  ctx.font = '900 132px "Orbitron", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#f4fbff';
  ctx.fillText(text, 256, 102);
  clockTex.needsUpdate = true;
}

export const tvTower = new THREE.Group();
(() => {
  const g = tvTower;
  const H = 92;            // 展望台の高さ
  const steelGeos = [];
  const legHalf = (y) => 9 - (y / H) * 5.6;  // 根元18m角 → 展望台下 6.8m角
  // 4本の主脚
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  corners.forEach(([sx, sz]) => {
    addBeam(steelGeos, sx * legHalf(0), 0, sz * legHalf(0), sx * legHalf(H), H, sz * legHalf(H), 0.42, 6);
  });
  // 水平材＋X字ブレース（パネルごと）
  const panels = 9;
  for (let p = 0; p < panels; p++) {
    const y0 = (p / panels) * H;
    const y1 = ((p + 1) / panels) * H;
    const h0 = legHalf(y0);
    const h1 = legHalf(y1);
    // 水平リング
    addBeam(steelGeos, -h1, y1, h1, h1, y1, h1, 0.18);
    addBeam(steelGeos, -h1, y1, -h1, h1, y1, -h1, 0.18);
    addBeam(steelGeos, h1, y1, -h1, h1, y1, h1, 0.18);
    addBeam(steelGeos, -h1, y1, -h1, -h1, y1, h1, 0.18);
    // 4面のX字
    addBeam(steelGeos, -h0, y0, h0, h1, y1, h1, 0.12);
    addBeam(steelGeos, h0, y0, h0, -h1, y1, h1, 0.12);
    addBeam(steelGeos, -h0, y0, -h0, h1, y1, -h1, 0.12);
    addBeam(steelGeos, h0, y0, -h0, -h1, y1, -h1, 0.12);
    addBeam(steelGeos, h0, y0, -h0, h1, y1, h1, 0.12);
    addBeam(steelGeos, h0, y0, h0, h1, y1, -h1, 0.12);
    addBeam(steelGeos, -h0, y0, -h0, -h1, y1, h1, 0.12);
    addBeam(steelGeos, -h0, y0, h0, -h1, y1, -h1, 0.12);
  }
  // 根元のアーチ状の脚の開き（足元の門型）
  addMerged(g, steelGeos, towerOrangeMat);

  // 展望台（ガラス張り）＋屋根
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 10), warmWinMat);
  deck.position.y = H + 2.6;
  g.add(deck);
  const deckGeos = [];
  addBoxToGeoList(deckGeos, 11, 0.6, 11, 0, H + 0.1, 0);
  addBoxToGeoList(deckGeos, 11, 0.8, 11, 0, H + 5.4, 0);
  for (let k = -4; k <= 4; k += 2) {
    addBoxToGeoList(deckGeos, 0.2, 5, 10.1, k, H + 2.6, 0);
    addBoxToGeoList(deckGeos, 10.1, 5, 0.2, 0, H + 2.6, k);
  }
  addMerged(g, deckGeos, darkMat);
  const deckSnow = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 10.6), snowMat);
  deckSnow.position.y = H + 5.95;
  g.add(deckSnow);

  // アンテナ（段々に細くなる）＋航空障害灯
  const antGeos = [];
  addBoxToGeoList(antGeos, 3.2, 8, 3.2, 0, H + 9.8, 0);
  addCylinderToGeoList(antGeos, 0.5, 0.9, 12, 8, 0, H + 19.8, 0);
  addCylinderToGeoList(antGeos, 0.18, 0.4, 10, 6, 0, H + 30.8, 0);
  addMerged(g, antGeos, towerOrangeMat);
  [H + 14, H + 25, H + 36].forEach(y => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
    b.position.set(0, y, 0);
    g.add(b);
  });
  // 白い電飾のライン（主脚に沿って）
  const lineGeos = [];
  corners.forEach(([sx, sz]) => {
    for (let k = 0; k < 24; k++) {
      const y = (k / 24) * H;
      addBoxToGeoList(lineGeos, 0.3, 0.3, 0.3, sx * (legHalf(y) + 0.45), y, sz * (legHalf(y) + 0.45));
    }
  });
  addMerged(g, lineGeos, towerWhiteMat);

  // デジタル時計（道路側と進行方向側の2面）
  drawClock('21:00');
  const clockMat = new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false });
  const cy = H * 0.66;
  const cw = 13;
  const clockPanelGeos = [];
  addBoxToGeoList(clockPanelGeos, cw + 1, cw * 0.375 + 1, 0.6, 0, cy, legHalf(cy) + 0.9);
  addBoxToGeoList(clockPanelGeos, 0.6, cw * 0.375 + 1, cw + 1, legHalf(cy) + 0.9, cy, 0);
  addMerged(g, clockPanelGeos, darkMat);
  const clockFront = new THREE.Mesh(new THREE.PlaneGeometry(cw, cw * 0.375), clockMat);
  clockFront.position.set(0, cy, legHalf(cy) + 1.25);
  const clockSide = new THREE.Mesh(new THREE.PlaneGeometry(cw, cw * 0.375), clockMat);
  clockSide.position.set(legHalf(cy) + 1.25, cy, 0);
  clockSide.rotation.y = Math.PI / 2;
  g.add(clockFront, clockSide);

  // 足元の雪とライトアップ
  [[7, 7], [7, -7], [-7, 7], [-7, -7], [10, 0], [0, 10]].forEach(([x, z]) => uplight(g, x, z, 0.7));
  g.position.set(-46, 0, 0);
  sapporoLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// 時計台（白い下見板張りの2階建て＋赤い屋根＋時計塔）
// -------------------------------------------------------------------------
export const clockTower = new THREE.Group();
(() => {
  const g = clockTower;
  const L = 22;   // 道路沿いの長さ
  const D = 11;
  const H = 8.5;
  const wallGeos = [];
  const roofGeos = [];
  const winGeos = [];
  // 本館
  addBoxToGeoList(wallGeos, D, H, L, 0, H / 2, 0);
  // 下見板の水平ライン（陰影）
  for (let y = 0.6; y < H; y += 0.55) addBoxToGeoList(roofGeos, 0.05, 0.05, L + 0.02, -D / 2 - 0.03, y, 0);
  // 切妻屋根（棟は道路と平行）
  const pitch = 0.5;
  const half = D / 2 + 0.6;
  const slabL = half / Math.cos(pitch);
  const rise = half * Math.tan(pitch);
  addBoxToGeoList(roofGeos, slabL, 0.3, L + 1.2, -half / 2, H + rise / 2, 0, 0, 0, pitch);
  addBoxToGeoList(roofGeos, slabL, 0.3, L + 1.2, half / 2, H + rise / 2, 0, 0, 0, -pitch);
  // 縦長の上げ下げ窓（道路側2層）
  for (let k = 0; k < 7; k++) {
    const z = -L / 2 + 2 + k * ((L - 4) / 6);
    addBoxToGeoList(winGeos, 0.08, 1.9, 0.9, -D / 2 - 0.05, 2.2, z);
    addBoxToGeoList(winGeos, 0.08, 1.9, 0.9, -D / 2 - 0.05, 6.0, z);
  }
  // 時計塔（進行方向手前の妻側の屋根から立ち上がる）
  const tz = L / 2 - 3.2;
  addBoxToGeoList(wallGeos, 4.2, 6.5, 4.2, 0, H + 3.25, tz);
  addBoxToGeoList(wallGeos, 3.4, 3.0, 3.4, 0, H + 8.0, tz);
  addCylinderToGeoList(roofGeos, 0.01, 3.0, 3.2, 4, 0, H + 11.1, tz, 0, Math.PI / 4, 0);
  addBoxToGeoList(roofGeos, 4.8, 0.3, 4.8, 0, H + 6.6, tz);
  addCylinderToGeoList(roofGeos, 0.05, 0.05, 2.4, 4, 0, H + 13.6, tz);
  // 玄関ポーチ
  addBoxToGeoList(wallGeos, 2.4, 3.2, 3.6, -D / 2 - 1.2, 1.6, -2);
  addBoxToGeoList(roofGeos, 2.8, 0.25, 4.2, -D / 2 - 1.3, 3.35, -2, 0, 0, 0.25);
  addMerged(g, wallGeos, woodWhiteMat);
  addMerged(g, roofGeos, redRoofMat);
  addMerged(g, winGeos, warmWinMat);
  // 屋根の雪
  const snowGeos = [];
  addBoxToGeoList(snowGeos, slabL * 0.9, 0.18, L + 1.0, -half / 2 + 0.05, H + rise / 2 + 0.22, 0, 0, 0, pitch);
  addBoxToGeoList(snowGeos, slabL * 0.9, 0.18, L + 1.0, half / 2 - 0.05, H + rise / 2 + 0.22, 0, 0, 0, -pitch);
  addMerged(g, snowGeos, snowMat);

  // 時計の文字盤（4面）
  const faceTex = makeCanvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#f8f4e8';
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(128, 128, 116, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(128 + Math.sin(a) * 96 - 4, 128 - Math.cos(a) * 96 - 10, 8, 20);
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 52, 128 - 30); ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 - 10, 128 - 92); ctx.stroke();
  });
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, toneMapped: false });
  faceMat.color.setRGB(1.5, 1.45, 1.3);
  const fy = H + 4.2;
  [[-2.13, 0, -Math.PI / 2], [2.13, 0, Math.PI / 2], [0, 2.13, 0], [0, -2.13, Math.PI]].forEach(([x, z, ry]) => {
    const f = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), faceMat);
    f.position.set(x, fy, tz + z);
    f.rotation.y = ry;
    g.add(f);
  });

  // 前庭の雪・柵・ライトアップ
  const fenceGeos = [];
  for (let z = -L / 2 - 3; z <= L / 2 + 3; z += 1.5) addBoxToGeoList(fenceGeos, 0.12, 1.0, 0.12, -D / 2 - 4.5, 0.5, z);
  addBoxToGeoList(fenceGeos, 0.08, 0.08, L + 6, -D / 2 - 4.5, 0.95, 0);
  addMerged(g, fenceGeos, darkMat);
  [-8, -1, 6].forEach(z => uplight(g, -D / 2 - 2.5, z, 0.45));
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 1.05),
    new THREE.MeshBasicMaterial({ map: createSignTexture('札幌市時計台', '#1b1712', '#ffe6b0', '#ffb35a', false), toneMapped: false })
  );
  plaque.position.set(-D / 2 - 4.6, 1.5, -L / 2 - 1);
  plaque.rotation.y = -Math.PI / 2;
  g.add(plaque);
  g.position.set(22 + D / 2, 0.2, 0);
  sapporoLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// さっぽろ雪まつりの大雪像（雪の城・巨大だるま・雪の滑り台）
// -------------------------------------------------------------------------
export const snowCastle = new THREE.Group();
(() => {
  const g = snowCastle;
  const geos = [];
  addBoxToGeoList(geos, 26, 4, 34, 0, 2, 0);                 // 基壇
  addBoxToGeoList(geos, 16, 12, 20, 0, 10, 0);               // 本丸
  addBoxToGeoList(geos, 10, 6, 12, 0, 19, 0);                // 上層
  // 四隅の円塔＋とんがり屋根
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    addCylinderToGeoList(geos, 2.4, 2.8, 18, 12, sx * 9, 13, sz * 12);
    addCylinderToGeoList(geos, 0.05, 3.2, 6, 12, sx * 9, 25, sz * 12);
  });
  // 中央の尖塔
  addCylinderToGeoList(geos, 2.6, 2.6, 8, 12, 0, 26, 0);
  addCylinderToGeoList(geos, 0.05, 3.4, 9, 12, 0, 34.5, 0);
  // 正面の大階段（道路側）
  for (let s = 0; s < 6; s++) addBoxToGeoList(geos, 1.2, 4 - s * 0.6, 10, 13.6 - s * 1.2, 2 - s * 0.3, 0);
  // 胸壁（クレネル）
  for (let z = -9; z <= 9; z += 2) addBoxToGeoList(geos, 1, 1.2, 1, 8, 16.6, z);
  addMerged(g, geos, sculptMat);
  // 窓穴（暗い影）
  const holeGeos = [];
  for (let z = -6; z <= 6; z += 4) addBoxToGeoList(holeGeos, 0.1, 3, 1.6, 8.06, 9, z);
  addBoxToGeoList(holeGeos, 0.1, 5, 4, 8.06, 6.5, 0);
  addMerged(g, holeGeos, darkMat);
  [[16, -10], [16, 10], [16, 0]].forEach(([x, z]) => uplight(g, x, z, 0.8));
  g.position.set(-40, 0, 0);
  sapporoLandmarkGroup.add(g);
})();

export const snowDaruma = new THREE.Group();
(() => {
  const g = snowDaruma;
  const geos = [];
  const body = new THREE.SphereGeometry(7, 20, 14);
  body.scale(1, 0.92, 1);
  body.translate(0, 6.2, 0);
  geos.push(body);
  const head = new THREE.SphereGeometry(4.6, 18, 12);
  head.translate(0, 15.4, 0);
  geos.push(head);
  addBoxToGeoList(geos, 18, 1.4, 18, 0, 0.7, 0);
  addMerged(g, geos, sculptMat);
  // 顔（道路側を向く）
  const faceGeos = [];
  [[-1.6], [1.6]].forEach(([z]) => {
    const eye = new THREE.SphereGeometry(0.6, 10, 8);
    eye.translate(4.1, 16.4, z);
    faceGeos.push(eye);
  });
  addBoxToGeoList(faceGeos, 0.4, 0.35, 2.8, 4.25, 14.0, 0, 0, 0, 0);
  addMerged(g, faceGeos, darkMat);
  // バケツの帽子（赤）＆マフラー
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 3.2, 16), redRoofMat);
  hat.position.set(-0.4, 20.6, 0);
  hat.rotation.z = 0.18;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.7, 8, 24), makeHDRNeonMat(0xff4fc6, 1.4));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 11.6;
  g.add(hat, scarf);
  [[9, -5], [9, 5]].forEach(([x, z]) => uplight(g, x, z, 0.7));
  g.position.set(-34, 0, 0);
  sapporoLandmarkGroup.add(g);
})();

export const snowSlide = new THREE.Group();
(() => {
  const g = snowSlide;
  const geos = [];
  addBoxToGeoList(geos, 8, 9, 8, 0, 4.5, 0);
  // 滑り台のスロープ（進行方向へ下る）
  const slopeLen = 22;
  const ang = Math.atan2(8.5, slopeLen);
  addBoxToGeoList(geos, 4.2, 1.2, Math.hypot(8.5, slopeLen), 0, 4.6, 4 + slopeLen / 2, -ang, 0, 0);
  addBoxToGeoList(geos, 0.6, 1.4, Math.hypot(8.5, slopeLen), 2.2, 5.4, 4 + slopeLen / 2, -ang, 0, 0);
  addBoxToGeoList(geos, 0.6, 1.4, Math.hypot(8.5, slopeLen), -2.2, 5.4, 4 + slopeLen / 2, -ang, 0, 0);
  // 階段
  for (let s = 0; s < 9; s++) addBoxToGeoList(geos, 3, s + 1, 1.1, 0, (s + 1) / 2, -4.5 - (8 - s) * 1.1);
  // 雪の白熊（座った姿）
  const bear = new THREE.SphereGeometry(3.2, 14, 10);
  bear.scale(1, 1.1, 0.9);
  bear.translate(-1, 2.8, -16);
  geos.push(bear);
  const bearHead = new THREE.SphereGeometry(1.8, 12, 10);
  bearHead.translate(-0.4, 6.8, -16);
  geos.push(bearHead);
  [-1, 1].forEach(s => {
    const ear = new THREE.SphereGeometry(0.55, 8, 6);
    ear.translate(-0.6, 8.3, -16 + s * 1.2);
    geos.push(ear);
  });
  addMerged(g, geos, sculptMat);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 2.25),
    new THREE.MeshBasicMaterial({ map: createSignTexture("SNOW FESTIVAL '89", '#0a1430', '#ffffff', '#7ab8ff', false), toneMapped: false, side: THREE.DoubleSide })
  );
  sign.position.set(4.2, 11, 0);
  sign.rotation.y = Math.PI / 2;
  g.add(sign);
  [[7, 6], [7, -10]].forEach(([x, z]) => uplight(g, x, z, 0.7));
  g.position.set(-30, 0, 0);
  sapporoLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// すすきの交差点角：ウイスキー紳士の巨大ネオンビル＋気温・時刻表示板
// -------------------------------------------------------------------------
const whiskyTex = makeCanvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#060a1e';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffcc55';
  ctx.lineWidth = 10;
  ctx.shadowColor = '#ffb030';
  ctx.shadowBlur = 20;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  // ひげの紳士（横顔・グラスを掲げる）
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffe6a8';
  ctx.beginPath(); ctx.arc(250, 190, 70, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();   // 頭
  ctx.beginPath(); ctx.moveTo(318, 205); ctx.lineTo(340, 232); ctx.lineTo(316, 240); ctx.stroke(); // 鼻
  ctx.beginPath(); ctx.arc(282, 175, 7, 0, Math.PI * 2); ctx.stroke();  // 目
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();                                                     // ふさふさの顎ひげ
  ctx.moveTo(316, 248);
  ctx.quadraticCurveTo(330, 330, 250, 350);
  ctx.quadraticCurveTo(180, 340, 182, 230);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(290, 252); ctx.quadraticCurveTo(320, 262, 336, 250); ctx.stroke(); // 口ひげ
  ctx.strokeStyle = '#ff9a3a';
  ctx.beginPath(); ctx.moveTo(180, 150); ctx.quadraticCurveTo(250, 100, 318, 150); ctx.stroke(); // 髪
  // グラス
  ctx.strokeStyle = '#7ae7ff';
  ctx.shadowColor = '#01cdfe';
  ctx.strokeRect(370, 210, 56, 74);
  ctx.fillStyle = 'rgba(255,170,60,0.55)';
  ctx.fillRect(374, 240, 48, 40);
  ctx.shadowColor = '#ffb030';
  ctx.font = '900 64px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('WHISKY', w / 2, 430);
  ctx.font = '700 30px "Orbitron", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SUSUKINO  1989', w / 2, 478);
});
const whiskyMat = new THREE.MeshBasicMaterial({ map: whiskyTex, toneMapped: false });
whiskyMat.color.setRGB(1.25, 1.25, 1.25);

const tempCanvas = document.createElement('canvas');
tempCanvas.width = 512; tempCanvas.height = 128;
const tempTex = new THREE.CanvasTexture(tempCanvas);
tempTex.colorSpace = THREE.SRGBColorSpace;
function drawTempBoard(text) {
  const ctx = tempCanvas.getContext('2d');
  ctx.fillStyle = '#020308';
  ctx.fillRect(0, 0, 512, 128);
  ctx.font = '900 76px "Orbitron", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff6a2a';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffb35a';
  ctx.fillText(text, 256, 68);
  tempTex.needsUpdate = true;
}

export const whiskyCorner = new THREE.Group();
(() => {
  const g = whiskyCorner;
  const W = 18;   // 道路沿い
  const D = 16;
  const H = 30;
  const body = new THREE.Mesh(new THREE.BoxGeometry(D, H, W), darkMat);
  body.position.y = H / 2;
  g.add(body);
  // 道路側（+x）と進行方向手前側（+z）の大看板
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, W - 1), whiskyMat);
  front.position.set(D / 2 + 0.1, H - W / 2 - 1, 0);
  front.rotation.y = Math.PI / 2;
  const side = new THREE.Mesh(new THREE.PlaneGeometry(D - 1, D - 1), whiskyMat);
  side.position.set(0, H - D / 2 - 1, W / 2 + 0.1);
  g.add(front, side);
  // 下層のテナント窓帯＋気温・時刻表示板
  const bandGeos = [];
  for (let k = 0; k < 2; k++) {
    addBoxToGeoList(bandGeos, 0.08, 1.4, W - 2, D / 2 + 0.06, 2.4 + k * 3.2, 0);
    addBoxToGeoList(bandGeos, D - 2, 1.4, 0.08, 0, 2.4 + k * 3.2, W / 2 + 0.06);
  }
  addMerged(g, bandGeos, warmWinMat);
  drawTempBoard('-8°C  21:00');
  const board = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: tempTex, toneMapped: false }));
  board.position.set(D / 2 + 0.12, 9.0, 0);
  board.rotation.y = Math.PI / 2;
  g.add(board);
  // 外周ネオン管（ゴールド）＋屋上の雪
  const neonGeos = [];
  addBoxToGeoList(neonGeos, 0.2, 0.2, W + 0.4, D / 2 + 0.2, H + 0.1, 0);
  addBoxToGeoList(neonGeos, D + 0.4, 0.2, 0.2, 0, H + 0.1, W / 2 + 0.2);
  addBoxToGeoList(neonGeos, 0.2, H, 0.2, D / 2 + 0.2, H / 2, W / 2 + 0.2);
  addMerged(g, neonGeos, sharedMat.neonAmber);
  const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(D - 0.4, 0.5, W - 0.4), snowMat);
  roofSnow.position.y = H + 0.25;
  g.add(roofSnow);
  g.position.set(-14.4 - D / 2, 0, 0);
  sapporoLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// 豊平川：川岸の斜面・凍てつく川面と流氷・豊平橋（3連アーチ）・遠くの橋の灯り
// 区間の始点（z=0）から -len へ伸びる
// -------------------------------------------------------------------------
const riverSec = SAPPORO_SECTIONS.find(s => s.key === 'toyohira');
const RIVER_LEN = riverSec.end - riverSec.start;
const B0 = P.bridgeStart - riverSec.start;   // 橋の始点（区間内の距離）
const B1 = P.bridgeEnd - riverSec.start;
const WATER_Y = -6.5;
export const toyohiraRiver = new THREE.Group();
(() => {
  const g = toyohiraRiver;
  // 川岸（雪の斜面）と、道路を支える盛土
  const bankGeos = [];
  const fillGeos = [];
  [[0, B0, 1], [B1, RIVER_LEN, -1]].forEach(([z0, z1, dir]) => {
    const len = z1 - z0;
    const drop = -WATER_Y - 0.15;
    const ang = Math.atan2(drop, len);
    const slope = new THREE.BoxGeometry(420, 0.6, Math.hypot(drop, len), 1, 1, 8);
    slope.rotateX(dir > 0 ? ang : -ang);
    slope.translate(0, -0.15 - drop / 2 - 0.3, -(z0 + z1) / 2);
    bankGeos.push(slope);
    const fill = new THREE.BoxGeometry(28, drop + 0.4, len, 1, 1, 8);
    fill.translate(0, -0.35 - drop / 2, -(z0 + z1) / 2);
    fillGeos.push(fill);
  });
  addMerged(g, bankGeos, snowMat);
  addMerged(g, fillGeos, concMat);

  // 川面＋河川敷の雪の中州
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, B1 - B0 + 20, 1, 30), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER_Y, -(B0 + B1) / 2);
  g.add(water);
  const iceGeos = [];
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let k = 0; k < 60; k++) {
    const geo = new THREE.CylinderGeometry(1.2 + r() * 3.5, 1.4 + r() * 3.5, 0.25, 6);
    geo.scale(1.6, 1, 1);
    geo.translate((r() - 0.5) * 380, WATER_Y + 0.1, -B0 - 12 - r() * (B1 - B0 - 24));
    iceGeos.push(geo);
  }
  [-1, 1].forEach(dir => {
    const bar = new THREE.BoxGeometry(420, 0.4, 14, 1, 1, 1);
    bar.translate(0, WATER_Y + 0.15, dir > 0 ? -B0 - 8 : -B1 + 8);
    iceGeos.push(bar);
  });
  addMerged(g, iceGeos, snowMat);

  // 橋の床版・歩道・高欄・橋脚
  const deckGeos = [];
  const blen = B1 - B0;
  const segs = Math.ceil(blen / 8);
  const deck = new THREE.BoxGeometry(30, 1.6, blen + 10, 1, 1, segs);
  deck.translate(0, -0.82, -(B0 + B1) / 2);
  deckGeos.push(deck);
  [-1, 1].forEach(sx => {
    const walk = new THREE.BoxGeometry(3.6, 0.36, RIVER_LEN, 1, 1, Math.ceil(RIVER_LEN / 8));
    walk.translate(sx * 11.8, 0.02, -RIVER_LEN / 2);
    deckGeos.push(walk);
    const parapet = new THREE.BoxGeometry(0.5, 1.1, RIVER_LEN, 1, 1, Math.ceil(RIVER_LEN / 8));
    parapet.translate(sx * 13.9, 0.55, -RIVER_LEN / 2);
    deckGeos.push(parapet);
  });
  for (let z = B0 + 40; z < B1 - 20; z += 40) {
    [-8, 8].forEach(x => {
      const pier = new THREE.CylinderGeometry(1.6, 1.8, -WATER_Y + 1, 10);
      pier.translate(x, WATER_Y / 2 - 0.8, -z);
      deckGeos.push(pier);
    });
  }
  addMerged(g, deckGeos, concMat);
  const parapetSnow = [];
  [-1, 1].forEach(sx => addBoxToGeoList(parapetSnow, 0.6, 0.2, RIVER_LEN, sx * 13.9, 1.2, -RIVER_LEN / 2));
  addMerged(g, parapetSnow, snowMat);

  // 3連の鋼アーチ（両側）＋吊り材＋アーチに沿った灯り
  const archGeos = [];
  const lampGeos = [];
  const spans = 3;
  const spanLen = blen / spans;
  const rise = 10;
  [-1, 1].forEach(sx => {
    const x = sx * 14.6;
    for (let sp = 0; sp < spans; sp++) {
      const za = B0 + sp * spanLen;
      const N = 16;
      for (let k = 0; k < N; k++) {
        const t0 = k / N;
        const t1 = (k + 1) / N;
        const y0 = Math.sin(Math.PI * t0) * rise + 0.8;
        const y1 = Math.sin(Math.PI * t1) * rise + 0.8;
        addBeam(archGeos, x, y0, -(za + t0 * spanLen), x, y1, -(za + t1 * spanLen), 0.45, 6);
        if (k > 0) {
          addBeam(archGeos, x, 0.8, -(za + t0 * spanLen), x, y0, -(za + t0 * spanLen), 0.08, 4);
          addBoxToGeoList(lampGeos, 0.35, 0.35, 0.35, x, y0 + 0.6, -(za + t0 * spanLen));
        }
      }
    }
  });
  addMerged(g, archGeos, sharedMat.silverMetal);
  addMerged(g, lampGeos, arcLampMat);
  const archSnow = [];
  [-1, 1].forEach(sx => {
    for (let sp = 0; sp < spans; sp++) {
      const za = B0 + sp * spanLen;
      for (let k = 4; k < 13; k++) {
        const t = k / 16;
        addBoxToGeoList(archSnow, 0.7, 0.18, spanLen / 16, sx * 14.6, Math.sin(Math.PI * t) * rise + 1.35, -(za + (t + 1 / 32) * spanLen));
      }
    }
  });
  addMerged(g, archSnow, snowMat);

  // 銘板
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 1),
    new THREE.MeshBasicMaterial({ map: createSignTexture('豊平橋', '#1b1712', '#ffe6b0', '#ffb35a', false), toneMapped: false })
  );
  plate.position.set(-14.25, 1.0, -B0 + 2);
  plate.rotation.y = Math.PI / 2;
  g.add(plate);

  // 上流・下流に架かる別の橋の灯り（川を横切る光の列）
  const farGeos = [];
  [-170, 190].forEach(x => {
    for (let z = B0 - 10; z < B1 + 10; z += 6) addBoxToGeoList(farGeos, 0.6, 0.6, 0.6, x, 3.2, -z);
    for (let z = B0 - 10; z < B1 + 10; z += 6) addBoxToGeoList(farGeos, 0.6, 0.6, 0.6, x + 12, 3.2, -z);
  });
  addMerged(g, farGeos, makeHDRNeonMat(0xffc070, 2.4));
  sapporoLandmarkGroup.add(g);
})();

// 藻岩山（右手遠方：ナイターのスキー場・山頂のアンテナ群・ロープウェイの灯り）
export const moiwa = new THREE.Group();
(() => {
  const g = moiwa;
  const mtn = new THREE.SphereGeometry(140, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  mtn.scale(1, 0.62, 0.9);
  const posAttr = mtn.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, posAttr.getY(i) * (1 + 0.12 * Math.sin(x * 0.05) * Math.cos(z * 0.04)));
  }
  mtn.computeVertexNormals();
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x1c2234, roughness: 0.95, metalness: 0.0, emissive: 0x0c1220, emissiveIntensity: 0.8 });
  g.add(new THREE.Mesh(mtn, hillMat));
  // スキー場のゲレンデ（雪の帯）＋ナイター照明の列
  const slopeGeos = [];
  const lightGeos = [];
  for (let k = 0; k < 3; k++) {
    const a = -0.9 + k * 0.32;
    for (let t = 0.15; t < 0.9; t += 0.05) {
      const rr = 140 * t;
      const y = 86.8 * Math.cos(Math.asin(Math.min(1, t))) - 0.5;
      const x = -Math.cos(a) * rr;
      const z = Math.sin(a) * rr * 0.9;
      addBoxToGeoList(slopeGeos, 8, 0.5, 9, x, y + 0.6, z);
      if (Math.round(t * 20) % 2 === 0) addBoxToGeoList(lightGeos, 1.2, 1.2, 1.2, x, y + 4, z + 5);
    }
  }
  addMerged(g, slopeGeos, snowMat);
  addMerged(g, lightGeos, slopeLightMat);
  // 山頂のテレビ・ラジオ塔
  const antGeos = [];
  [[-6, 0, 30], [6, 4, 24], [0, -8, 20]].forEach(([x, z, h]) => addCylinderToGeoList(antGeos, 0.4, 1.4, h, 6, x, 86 + h / 2, z));
  addMerged(g, antGeos, sharedMat.steel);
  [[-6, 0, 30], [6, 4, 24], [0, -8, 20]].forEach(([x, z, h]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), aviationBeaconMat);
    b.position.set(x, 86 + h, z);
    g.add(b);
  });
  g.position.set(250, -10, 0);
  sapporoLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// 赤れんが庁舎（ネオバロック様式・八角塔のドーム・前庭）
// -------------------------------------------------------------------------
const brickFacadeTex = makeCanvasTex(512, 256, (ctx, w, h) => {
  ctx.fillStyle = '#7a2e22';
  ctx.fillRect(0, 0, w, h);
  // れんが目地
  ctx.fillStyle = 'rgba(40, 10, 6, 0.45)';
  for (let y = 0; y < h; y += 8) {
    ctx.fillRect(0, y, w, 1);
    for (let x = ((y / 8) % 2) * 8; x < w; x += 16) ctx.fillRect(x, y, 1, 8);
  }
  // 2層の縦長アーチ窓（白い枠＋暖色の灯り）
  for (let floor = 0; floor < 2; floor++) {
    const y0 = 40 + floor * 110;
    for (let x = 18; x < w; x += 64) {
      ctx.fillStyle = '#e8e2d6';
      ctx.fillRect(x - 4, y0 - 4, 36, 70);
      ctx.beginPath(); ctx.arc(x + 14, y0, 18, Math.PI, 0); ctx.fill();
      const lit = (x + floor * 64) % 192 !== 82;
      ctx.fillStyle = lit ? '#ffd38a' : '#1a1820';
      ctx.fillRect(x, y0, 28, 62);
      ctx.beginPath(); ctx.arc(x + 14, y0, 14, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(80, 40, 20, 0.6)';
      ctx.fillRect(x + 13, y0 - 10, 2, 72);
      ctx.fillRect(x, y0 + 28, 28, 2);
    }
  }
  // 白い胴蛇腹
  ctx.fillStyle = '#d8d0c0';
  ctx.fillRect(0, 128, w, 6);
  ctx.fillRect(0, h - 6, w, 6);
});
brickFacadeTex.wrapS = THREE.RepeatWrapping;
const brickFacadeMat = new THREE.MeshStandardMaterial({
  map: brickFacadeTex, emissive: 0xffffff, emissiveMap: brickFacadeTex, emissiveIntensity: 0.55, roughness: 0.85, metalness: 0.02
});

export const akarenga = new THREE.Group();
(() => {
  const g = akarenga;
  const L = 76;
  const D = 22;
  const H = 15;
  const body = new THREE.Mesh(new THREE.BoxGeometry(D, H, L), brickMat);
  body.position.y = H / 2;
  g.add(body);
  // 道路側の正面ファサード（左右の翼＋中央の張り出し）
  const faceTex = brickFacadeTex.clone();
  faceTex.repeat.set(6, 1);
  faceTex.needsUpdate = true;
  const faceMat = brickFacadeMat.clone();
  faceMat.map = faceTex;
  faceMat.emissiveMap = faceTex;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(L, H), faceMat);
  face.position.set(-D / 2 - 0.05, H / 2, 0);
  face.rotation.y = -Math.PI / 2;
  g.add(face);
  const wingTex = brickFacadeTex.clone();
  wingTex.repeat.set(1, 1);
  wingTex.needsUpdate = true;
  const wingMat = brickFacadeMat.clone();
  wingMat.map = wingTex;
  wingMat.emissiveMap = wingTex;
  [-1, 1].forEach(s => {
    // 両端の張り出し翼
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3, H + 1.5, 10), brickMat);
    wing.position.set(-D / 2 - 1.5, (H + 1.5) / 2, s * (L / 2 - 5));
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(10, H + 1.5), wingMat);
    wf.position.set(-D / 2 - 3.05, (H + 1.5) / 2, s * (L / 2 - 5));
    wf.rotation.y = -Math.PI / 2;
    g.add(wing, wf);
  });
  // 中央玄関の張り出し＋ペディメント
  const center = new THREE.Mesh(new THREE.BoxGeometry(5, H + 2.5, 14), brickMat);
  center.position.set(-D / 2 - 2.5, (H + 2.5) / 2, 0);
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(14, H + 2.5), wingMat);
  cf.position.set(-D / 2 - 5.05, (H + 2.5) / 2, 0);
  cf.rotation.y = -Math.PI / 2;
  g.add(center, cf);
  // マンサード屋根（スレート）＋雪
  const roofGeos = [];
  const snowGeos = [];
  addBoxToGeoList(roofGeos, D + 1, 3.2, L + 1, 0, H + 1.6, 0);
  addBoxToGeoList(roofGeos, D - 6, 1.6, L - 6, 0, H + 4.0, 0);
  addCylinderToGeoList(roofGeos, 0.01, 6.5, 4.5, 4, -D / 2 - 2.5, H + 4.6, 0, 0, Math.PI / 4, 0);
  addBoxToGeoList(snowGeos, D - 5.6, 0.4, L - 5.6, 0, H + 5.0, 0);
  addBoxToGeoList(snowGeos, D + 1.2, 0.3, L + 1.2, 0, H + 3.3, 0);
  // 屋根窓（ドーマー）
  for (let z = -L / 2 + 6; z <= L / 2 - 6; z += 6) {
    addBoxToGeoList(roofGeos, 1.6, 2.2, 1.8, -D / 2 - 0.2, H + 1.8, z);
    addBoxToGeoList(snowGeos, 1.8, 0.25, 2.0, -D / 2 - 0.2, H + 3.0, z);
  }
  // 八角塔＋ドーム（中央奥）
  addCylinderToGeoList(roofGeos, 3.6, 3.6, 7, 8, 0, H + 7.5, 0);
  addMerged(g, roofGeos, slateMat);
  const dome = new THREE.SphereGeometry(3.8, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.translate(0, H + 11, 0);
  const domeMesh = new THREE.Mesh(dome, slateMat);
  g.add(domeMesh);
  const domeSnow = new THREE.SphereGeometry(3.9, 8, 4, 0, Math.PI * 2, 0, Math.PI / 5);
  domeSnow.translate(0, H + 11.05, 0);
  snowGeos.push(domeSnow);
  addMerged(g, snowGeos, snowMat);
  const towerWin = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    addBoxToGeoList(towerWin, 0.1, 2.6, 1.2, Math.cos(a) * 3.55, H + 7.6, Math.sin(a) * 3.55, 0, -a, 0);
  }
  addMerged(g, towerWin, warmWinMat);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 4, 6), sharedMat.neonAmber);
  spire.position.set(0, H + 16.6, 0);
  g.add(spire);
  // 星（開拓使の赤い五稜星）
  const star = new THREE.Mesh(new THREE.CircleGeometry(1.1, 5), makeHDRNeonMat(0xff2a3a, 2.4));
  star.position.set(-D / 2 - 5.1, H + 1.4, 0);
  star.rotation.y = -Math.PI / 2;
  g.add(star);

  // 前庭：雪の庭・門柱・並ぶ街灯・ライトアップ
  const yardGeos = [];
  const lampGeos = [];
  [-7, 7].forEach(z => addBoxToGeoList(yardGeos, 1.4, 3, 1.4, -D / 2 - 26, 1.5, z));
  for (let z = -L / 2; z <= L / 2; z += 12) {
    addCylinderToGeoList(yardGeos, 0.08, 0.12, 4, 6, -D / 2 - 18, 2, z);
    addBoxToGeoList(lampGeos, 0.5, 0.6, 0.5, -D / 2 - 18, 4.2, z);
  }
  addMerged(g, yardGeos, darkMat);
  addMerged(g, lampGeos, warmWinMat);
  [-30, -15, 0, 15, 30].forEach(z => uplight(g, -D / 2 - 7, z, 0.7));
  g.position.set(40 + D / 2, 0.2, 0);
  sapporoLandmarkGroup.add(g);
})();

// 赤れんがの煙突（工場跡の高い煙突と低いれんが棟）
export const brickChimney = new THREE.Group();
(() => {
  const g = brickChimney;
  const geos = [];
  addCylinderToGeoList(geos, 1.6, 2.8, 42, 12, 0, 21, 0);
  addCylinderToGeoList(geos, 2.0, 2.0, 1.2, 12, 0, 41.4, 0);
  addBoxToGeoList(geos, 16, 9, 30, 10, 4.5, 0);
  addMerged(g, geos, brickMat);
  const snowGeos = [];
  addBoxToGeoList(snowGeos, 16.4, 0.4, 30.4, 10, 9.2, 0);
  addMerged(g, snowGeos, snowMat);
  const winGeos = [];
  for (let z = -12; z <= 12; z += 4) addBoxToGeoList(winGeos, 0.1, 3, 1.8, 1.95, 4, z);
  addMerged(g, winGeos, warmWinMat);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
  bl.position.y = 42.6;
  g.add(bl);
  uplight(g, 3.5, 3, 0.8);
  g.position.set(-52, 0, 0);
  sapporoLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// 毎フレーム更新
// -------------------------------------------------------------------------
let clockTimer = 0;
export function updateSapporoLandmarks(dt, elapsed, lapD) {
  const C = sapporoCourse;
  C.placeOnCourse(tvTower, P.tvTower, lapD, 90);
  C.placeOnCourse(clockTower, P.clockTower, lapD, 60);
  C.placeOnCourse(snowCastle, P.snowCastle, lapD, 60);
  C.placeOnCourse(snowDaruma, P.snowDaruma, lapD, 50);
  C.placeOnCourse(snowSlide, P.snowSlide, lapD, 50);
  C.placeOnCourse(whiskyCorner, P.whiskyCorner, lapD, 60);
  C.placeOnCourse(toyohiraRiver, riverSec.start, lapD, RIVER_LEN + 60);
  C.placeOnCourse(moiwa, P.moiwa, lapD, 300);
  C.placeOnCourse(akarenga, P.akarenga, lapD, 90);
  C.placeOnCourse(brickChimney, P.chimney, lapD, 60);

  // 雪像のプロジェクション照明（青→紫→ピンク→シアンとゆっくり移ろう）
  if (snowCastle.visible || snowDaruma.visible || snowSlide.visible) {
    const hue = (elapsed * 0.03) % 1;
    sculptMat.emissive.setHSL(0.55 + 0.35 * Math.sin(hue * Math.PI * 2) * 0.5 + 0.1, 0.7, 0.42);
  }

  // テレビ塔のデジタル時計＆すすきのの気温表示板（1秒ごとに確認・分が変わった時だけ再描画）
  clockTimer -= dt;
  if (clockTimer <= 0) {
    clockTimer = 1;
    if (tvTower.visible || whiskyCorner.visible) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const text = `${hh}:${mm}`;
      if (text !== lastClockText) {
        lastClockText = text;
        drawClock(text);
        drawTempBoard(`-8°C  ${text}`);
      }
    }
  }
}
