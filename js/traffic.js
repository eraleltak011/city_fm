// =========================================================================
// 他車トラフィック（6車種＋バス・トラック＋HDR発光＋自律車線変更・追越AI）
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { sharedMat, makeHDRNeonMat } from './materials.js';
import { scene } from './graphics.js';
import { state } from './state.js';

export const trafficCars = [];
export const carBodyColors = [
  0xf0f3fa, // クリスタルホワイト
  0x1a2138, // ミッドナイトダークブルー
  0xd32f48, // 80s クリムゾンレッド
  0x1e6bb8, // メタリックブルー
  0xf5c226, // イエローゴールド
  0x7d3ca8, // バブルパープル
  0x228b58, // ブリティッシュグリーン
  0x343a40  // チャコールメタリック
];

// 車両プロシージャルテクスチャ生成器（Canvas 2D）
function createNumberPlateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = '#15803d';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('品川 33', 64, 20);
  ctx.font = 'bold 24px monospace';
  ctx.fillText('89-01', 64, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function createGrilleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#080a0e';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  for (let y = 8; y < 56; y += 8) {
    ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(216, y); ctx.stroke();
  }
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(128, 32, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(4, 8, 32, 48);
  ctx.fillRect(220, 8, 32, 48);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  for (let x = 8; x < 32; x += 6) {
    ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x, 56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(220 + (x - 4), 8); ctx.lineTo(220 + (x - 4), 56); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function createTailRibTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 36, 64);
  ctx.fillRect(220, 0, 36, 64);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(108, 16, 40, 32);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 3;
  for (let y = 6; y < 64; y += 8) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function createWheelFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#11161c';
  ctx.fillRect(0, 0, 256, 256);

  const face = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  face.addColorStop(0, '#1b222a');
  face.addColorStop(0.72, '#333d46');
  face.addColorStop(0.9, '#7d8991');
  face.addColorStop(1, '#252b31');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate((Math.PI * 2 * i) / 5);
    ctx.beginPath();
    ctx.moveTo(-12, -15);
    ctx.lineTo(12, -15);
    ctx.lineTo(15, -89);
    ctx.lineTo(8, -108);
    ctx.lineTo(-7, -108);
    ctx.lineTo(-14, -89);
    ctx.closePath();
    const spoke = ctx.createLinearGradient(-12, 0, 12, 0);
    spoke.addColorStop(0, '#727f88');
    spoke.addColorStop(0.38, '#d7dfe2');
    spoke.addColorStop(0.62, '#f1f4f2');
    spoke.addColorStop(1, '#56616a');
    ctx.fillStyle = spoke;
    ctx.fill();
    ctx.strokeStyle = 'rgba(14, 19, 24, 0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = '#bac4c9';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 115, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#89959d';
  ctx.beginPath();
  ctx.arc(128, 128, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#30383f';
  ctx.beginPath();
  ctx.arc(128, 128, 20, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    ctx.fillStyle = '#c8d0d4';
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 26, 128 + Math.sin(a) * 26, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// 車両共有マテリアル
const wheelTireMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.94, metalness: 0.03 });
const wheelTreadMat = new THREE.MeshStandardMaterial({ color: 0x202327, roughness: 0.98, metalness: 0 });
const wheelRimMat = new THREE.MeshStandardMaterial({ map: createWheelFaceTexture(), color: 0xf1f5f6, roughness: 0.26, metalness: 0.82 });
const wheelDiscMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.8 });
const blackTrimMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.68, metalness: 0.15 });
const chromeTrimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.96 });
const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.92 });
const grilleMat = new THREE.MeshStandardMaterial({ map: createGrilleTexture(), roughness: 0.45, metalness: 0.5 });
const numberPlateMat = new THREE.MeshBasicMaterial({ map: createNumberPlateTexture() });
const tailRibMat = new THREE.MeshBasicMaterial({ map: createTailRibTexture() });
const speedMarkerMat = makeHDRNeonMat(0x05ffa1, 2.5); // 80年代特有の3連グリーン速度表示灯
const busRollsignMat = makeHDRNeonMat(0xffd166, 1.85); // バス方向幕（アンバー発光）
const containerMat = new THREE.MeshStandardMaterial({ color: 0xc8d2de, roughness: 0.38, metalness: 0.68 });
const busUpperMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fc, roughness: 0.24, metalness: 0.2 });
const busLowerMat = new THREE.MeshStandardMaterial({ color: 0x164670, roughness: 0.28, metalness: 0.52 });
const taxiLanternMat = makeHDRNeonMat(0x01cdfe, 2.2); // 東京タクシーの青色行灯

// ホイール追加ヘルパー（丸いタイヤ断面＋立体トレッド＋5本スポーク）
function addWheel(group, x, y, z, r = 0.35, w = 0.24) {
  const wg = new THREE.Group();
  const tireProfile = [
    new THREE.Vector2(r * 0.58, -w * 0.50),
    new THREE.Vector2(r * 0.78, -w * 0.49),
    new THREE.Vector2(r * 0.91, -w * 0.42),
    new THREE.Vector2(r * 0.98, -w * 0.25),
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r * 0.98, w * 0.25),
    new THREE.Vector2(r * 0.91, w * 0.42),
    new THREE.Vector2(r * 0.78, w * 0.49),
    new THREE.Vector2(r * 0.58, w * 0.50)
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 32);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, wheelTireMat);

  const treadGeo = new THREE.BoxGeometry(w * 0.46, r * 0.045, r * 0.18);
  const tread = new THREE.InstancedMesh(treadGeo, wheelTreadMat, 28);
  const treadPose = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const angle = (Math.PI * 2 * i) / 28;
    treadPose.position.set(0, Math.cos(angle) * r * 0.985, Math.sin(angle) * r * 0.985);
    treadPose.rotation.set(angle, 0, 0);
    treadPose.updateMatrix();
    tread.setMatrixAt(i, treadPose.matrix);
  }
  tread.instanceMatrix.needsUpdate = true;

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.64, r * 0.64, w * 0.76, 32, 1),
    [wheelTireMat, wheelRimMat, wheelRimMat]
  );
  rim.rotation.z = Math.PI / 2;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.48, r * 0.48, w * 0.80, 24), wheelDiscMat);
  disc.rotation.z = Math.PI / 2;
  const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, w * 0.90, 16), chromeTrimMat);
  centerCap.rotation.z = Math.PI / 2;

  wg.add(tire, tread, disc, rim, centerCap);
  wg.position.set(x, y, z);
  if (!group.userData.wheels) group.userData.wheels = [];
  wg.userData.radius = r;
  group.userData.wheels.push(wg);
  group.add(wg);
}

export function createTrafficCar(index) {
  // 0: セダン, 1: クーペ, 2: タクシー, 3: ボックスバン, 4: 高速バス, 5: 大型トラック
  const type = index % 6;
  let laneIdx = index % 4;
  let isOncoming = laneIdx >= 2;

  // 日本仕様（左側通行）：
  // レーン0: -6.9 (左側走行車線), レーン1: -2.3 (追越ファストレーン)
  // レーン2: +2.3 (対向ファストレーン), レーン3: +6.9 (対向走行車線)
  // 大型車（バス・トラック）は走行車線（同方向：0、対向：3）を基本初期位置とする
  if (type === 4 || type === 5) {
    laneIdx = isOncoming ? 3 : 0;
  }

  const g = new THREE.Group();
  const dirSign = isOncoming ? 1 : -1;

  // 車体基本寸法
  let bW = 2.0;
  let bH = 1.1;
  let bL = 4.75;

  if (type === 1) { // クーペ
    bW = 1.96; bH = 0.92; bL = 4.58;
  } else if (type === 2) { // タクシー
    bW = 2.0; bH = 1.1; bL = 4.8;
  } else if (type === 3) { // 1BOXバン
    bW = 2.04; bH = 1.78; bL = 4.88;
  } else if (type === 4) { // バス
    bW = 2.45; bH = 3.25; bL = 10.4;
  } else if (type === 5) { // トラック
    bW = 2.38; bH = 3.2; bL = 8.5;
  }

  const frontZ = isOncoming ? bL / 2 + 0.03 : -bL / 2 - 0.03;
  const rearZ = -frontZ;

  const bodyColor = type === 2 ? 0xf5c828 : carBodyColors[index % carBodyColors.length];
  const paintMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.22, metalness: 0.65, envMapIntensity: 1.4 });

  // -------------------------------------------------------------
  // 車種別モデリング
  // -------------------------------------------------------------
  if (type === 4) {
    // ==================== 4. 80s 高速・観光バス ====================
    // 下部スカート（濃色ツートン）
    const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(bW, 0.72, bL), busLowerMat);
    lowerSkirt.position.y = 0.58;
    // 上部メインボディ（パールホワイト）
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.04, 1.85, bL - 0.08), busUpperMat);
    upperBody.position.y = 1.84;
    // 側面パノラマ大型ガラス帯
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.04, 0.92, bL * 0.76), sharedMat.darkGlass);
    sideGlass.position.set(0, 2.22, dirSign * -0.35);
    // 前面2層ウインドシールド
    const busWindshield = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.12, 1.3, 0.14), sharedMat.darkGlass);
    busWindshield.position.set(0, 2.12, frontZ - dirSign * 0.04);
    // 前部・行灯方向幕（「湾岸線 / TOKYO EXPRESS」）
    const rollSign = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.32, 0.12), busRollsignMat);
    rollSign.position.set(0, 2.92, frontZ + dirSign * 0.02);
    // 前頭部・速度表示灯（80年代高速車の緑色3連ランプ）
    for (let s = -1; s <= 1; s++) {
      const spd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), speedMarkerMat);
      spd.position.set(s * 0.32, 3.22, frontZ + dirSign * 0.02);
      g.add(spd);
    }
    // 屋上エアコンキセ（2基）
    const ac1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 1.9), sharedMat.hvacBox);
    ac1.position.set(0, 3.16, -1.6);
    const ac2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 1.9), sharedMat.hvacBox);
    ac2.position.set(0, 3.16, 2.1);
    // 背面エンジンルーバー
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.56, 0.06), sharedMat.concrete);
    louver.position.set(0, 0.85, rearZ - dirSign * 0.02);
    // 上部リア車幅灯（赤色マーカー）
    const rMarkerL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), sharedMat.neonRed);
    rMarkerL.position.set(-bW / 2 + 0.14, 3.15, rearZ - dirSign * 0.02);
    const rMarkerR = rMarkerL.clone(); rMarkerR.position.x = bW / 2 - 0.14;

    g.add(lowerSkirt, upperBody, sideGlass, busWindshield, rollSign, ac1, ac2, louver, rMarkerL, rMarkerR);

    // バス車輪（前輪1軸、後輪2軸＝計6輪）
    const wR = 0.44; const wW = 0.28;
    addWheel(g, -bW / 2 + 0.05, wR, frontZ - dirSign * 2.1, wR, wW);
    addWheel(g, bW / 2 - 0.05, wR, frontZ - dirSign * 2.1, wR, wW);
    addWheel(g, -bW / 2 + 0.05, wR, rearZ + dirSign * 1.5, wR, wW);
    addWheel(g, bW / 2 - 0.05, wR, rearZ + dirSign * 1.5, wR, wW);
    addWheel(g, -bW / 2 + 0.05, wR, rearZ + dirSign * 2.8, wR, wW);
    addWheel(g, bW / 2 - 0.05, wR, rearZ + dirSign * 2.8, wR, wW);

  } else if (type === 5) {
    // ==================== 5. 80s デコ・大型カーゴトラック ====================
    // シャシーフレーム
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.36, 8.2), sharedMat.steel);
    chassis.position.y = 0.46;
    // 前部キャブ運転台（独立ボディ）
    const cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.95, 2.1), paintMat);
    cabLower.position.set(0, 0.98, frontZ - dirSign * 1.05);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.72, 1.8), sharedMat.darkGlass);
    cabGlass.position.set(0, 1.76, frontZ - dirSign * 0.98);
    // キャブ上部・エアロデフレクター（風防）
    const deflector = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.55, 1.45), paintMat);
    deflector.position.set(0, 2.65, frontZ - dirSign * 0.82);
    // デフレクター上・3連速度表示灯
    for (let s = -1; s <= 1; s++) {
      const spd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), speedMarkerMat);
      spd.position.set(s * 0.3, 2.86, frontZ - dirSign * 0.12);
      g.add(spd);
    }
    // 大型クロームフロントバンパー＆グリル
    const chromeBumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.44, 0.22), sharedMat.silverMetal);
    chromeBumper.position.set(0, 0.55, frontZ + dirSign * 0.02);
    // サイド巻き込み防止ガードパイプ（左右）
    const sideRailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 3.4), sharedMat.silverMetal);
    sideRailL.position.set(-1.18, 0.42, dirSign * -0.4);
    const sideRailR = sideRailL.clone(); sideRailR.position.x = 1.18;
    // 円筒形燃料タンク
    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.4, 10), sharedMat.silverMetal);
    fuelTank.rotation.z = Math.PI / 2;
    fuelTank.position.set(1.02, 0.46, dirSign * -0.6);
    // 後部アルミバンコンテナ荷台
    const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.36, 5.8), containerMat);
    cargoBox.position.set(0, 1.96, rearZ + dirSign * 3.0);
    // 荷台コーナーマーカーランプ（前アンバー、後レッド）
    const clrFL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), sharedMat.neonAmber);
    clrFL.position.set(-1.21, 3.12, frontZ - dirSign * 2.2);
    const clrFR = clrFL.clone(); clrFR.position.x = 1.21;
    const clrRL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), sharedMat.neonRed);
    clrRL.position.set(-1.21, 3.12, rearZ - dirSign * 0.02);
    const clrRR = clrRL.clone(); clrRR.position.x = 1.21;
    // リア観音扉ロックバー（左右2本）
    const lockBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.15, 6), sharedMat.silverMetal);
    lockBarL.position.set(-0.36, 1.95, rearZ - dirSign * 0.04);
    const lockBarR = lockBarL.clone(); lockBarR.position.x = 0.36;
    // リアマッドガード泥除け
    const mudFlapL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.05), sharedMat.concrete);
    mudFlapL.position.set(-0.88, 0.32, rearZ + dirSign * 0.45);
    const mudFlapR = mudFlapL.clone(); mudFlapR.position.x = 0.88;

    g.add(chassis, cabLower, cabGlass, deflector, chromeBumper, sideRailL, sideRailR, fuelTank, cargoBox, clrFL, clrFR, clrRL, clrRR, lockBarL, lockBarR, mudFlapL, mudFlapR);

    // トラック車輪（前輪1軸、後輪2軸＝計6輪）
    const wR = 0.44; const wW = 0.28;
    addWheel(g, -bW / 2 + 0.05, wR, frontZ - dirSign * 1.2, wR, wW);
    addWheel(g, bW / 2 - 0.05, wR, frontZ - dirSign * 1.2, wR, wW);
    addWheel(g, -bW / 2 + 0.05, wR, rearZ + dirSign * 1.45, wR, wW);
    addWheel(g, bW / 2 - 0.05, wR, rearZ + dirSign * 1.45, wR, wW);
    addWheel(g, -bW / 2 + 0.05, wR, rearZ + dirSign * 2.65, wR, wW);
    addWheel(g, bW / 2 - 0.05, wR, rearZ + dirSign * 2.65, wR, wW);

  } else {
    // ==================== 0: セダン / 1: クーペ / 2: タクシー / 3: 1BOX ====================
    // 1. シャシー＆フロアパン
    const floorPan = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.94, 0.16, bL * 0.96), blackTrimMat);
    floorPan.position.y = 0.26;
    g.add(floorPan);

    // 2. メインロワーボディ
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bW, bH * 0.46, bL), paintMat);
    mainBody.position.y = 0.52;
    g.add(mainBody);

    // サイドプロテクトモール（黒帯×クロームライン）
    const sideMouldL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, bL * 0.92), blackTrimMat);
    sideMouldL.position.set(-bW / 2 - 0.01, 0.52, 0);
    const sideMouldR = sideMouldL.clone(); sideMouldR.position.x = bW / 2 + 0.01;
    const sideChromeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, bL * 0.9), chromeTrimMat);
    sideChromeL.position.set(-bW / 2 - 0.012, 0.52, 0);
    const sideChromeR = sideChromeL.clone(); sideChromeR.position.x = bW / 2 + 0.012;
    g.add(sideMouldL, sideMouldR, sideChromeL, sideChromeR);

    // 3. ボンネット＆フロントノーズ
    const hoodL = type === 3 ? bL * 0.18 : (type === 1 ? bL * 0.36 : bL * 0.32);
    const hoodZ = frontZ - dirSign * (hoodL / 2 + 0.08);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.94, 0.12, hoodL), paintMat);
    hood.position.set(0, 0.68, hoodZ);
    // フロント大型ウレタンバンパー＆リップスポイラー
    const isChromeBumper = (type === 0 || type === 2);
    const fBump = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.04, 0.24, 0.28), isChromeBumper ? chromeTrimMat : blackTrimMat);
    fBump.position.set(0, 0.44, frontZ + dirSign * 0.1);
    const fLip = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.02, 0.08, 0.24), blackTrimMat);
    fLip.position.set(0, 0.3, frontZ + dirSign * 0.12);
    // ラジエーターグリル
    const grille = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.54, 0.16, 0.08), grilleMat);
    grille.position.set(0, 0.62, frontZ + dirSign * 0.02);
    g.add(hood, fBump, fLip, grille);

    // 4. トランクデッキ＆リアバンパー
    const trunkL = type === 3 ? 0.08 : (type === 1 ? bL * 0.18 : bL * 0.22);
    const trunkZ = rearZ + dirSign * (trunkL / 2 + 0.06);
    if (type !== 3) {
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.92, 0.12, trunkL), paintMat);
      trunk.position.set(0, 0.68, trunkZ);
      g.add(trunk);
    }
    const rBump = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.04, 0.24, 0.26), isChromeBumper ? chromeTrimMat : blackTrimMat);
    rBump.position.set(0, 0.44, rearZ - dirSign * 0.08);
    g.add(rBump);

    // 5. キャビン（窓ガラス＋ピラー＋ルーフ）
    const cabinL = type === 3 ? bL * 0.78 : (type === 1 ? bL * 0.52 : bL * 0.56);
    const cabinZ = type === 3 ? -dirSign * 0.15 : (type === 1 ? dirSign * 0.12 : 0);
    const cabinH = bH * 0.54;

    if (type === 1) {
      // ==================== クーペ：丸みを帯びた流線型キャノピー ====================
      const archR = bW * 0.44;
      // 丸みを帯びたルーフアーチ
      const archGeom = new THREE.CylinderGeometry(archR, archR, cabinL * 0.94, 16, 1, false, 0, Math.PI);
      const roundRoof = new THREE.Mesh(archGeom, paintMat);
      roundRoof.rotation.z = Math.PI / 2;
      roundRoof.rotation.y = Math.PI / 2;
      roundRoof.position.set(0, 0.76, cabinZ);
      roundRoof.scale.set(1.0, 0.62, 1.0);

      // スモークキャノピーガラス
      const glassArchGeom = new THREE.CylinderGeometry(archR * 0.98, archR * 0.98, cabinL, 16, 1, false, 0, Math.PI);
      const roundGlass = new THREE.Mesh(glassArchGeom, sharedMat.darkGlass);
      roundGlass.rotation.z = Math.PI / 2;
      roundGlass.rotation.y = Math.PI / 2;
      roundGlass.position.set(0, 0.74, cabinZ);
      roundGlass.scale.set(1.02, 0.58, 1.0);

      // 先端が丸く絞られたウェッジスラントノーズ
      const noseCap = new THREE.Mesh(new THREE.CylinderGeometry(bW * 0.44, bW * 0.44, 0.28, 14, 1, false, 0, Math.PI), paintMat);
      noseCap.rotation.z = Math.PI / 2;
      noseCap.rotation.y = Math.PI / 2;
      noseCap.position.set(0, 0.52, frontZ);
      noseCap.scale.set(1.0, 0.46, 0.55);

      g.add(roundRoof, roundGlass, noseCap);
    } else {
      // セダン・タクシー・1BOX：正統派キャビン＆ピラー
      const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.88, cabinH, cabinL), sharedMat.darkGlass);
      cabinGlass.position.set(0, 0.66 + cabinH / 2, cabinZ);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.86, 0.06, cabinL * 0.88), paintMat);
      roof.position.set(0, 0.66 + cabinH + 0.02, cabinZ);
      const bPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.04, cabinH, 0.14), blackTrimMat);
      bPillarL.position.set(-bW * 0.88 / 2 - 0.01, 0.66 + cabinH / 2, cabinZ);
      const bPillarR = bPillarL.clone(); bPillarR.position.x = bW * 0.88 / 2 + 0.01;
      const cPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, cabinH * 0.92, 0.22), paintMat);
      cPillarL.position.set(-bW * 0.86 / 2, 0.66 + cabinH / 2, cabinZ - dirSign * (cabinL * 0.38));
      const cPillarR = cPillarL.clone(); cPillarR.position.x = bW * 0.86 / 2;
      g.add(cabinGlass, roof, bPillarL, bPillarR, cPillarL, cPillarR);
    }

    // 6. サイドミラー
    if (type === 2) {
      // フェンダーミラー（タクシー）
      const fMirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.06), blackTrimMat);
      fMirrorL.position.set(-bW / 2 + 0.12, 0.82, frontZ - dirSign * (hoodL * 0.65));
      const fMirrorR = fMirrorL.clone(); fMirrorR.position.x = bW / 2 - 0.12;
      g.add(fMirrorL, fMirrorR);
    } else {
      // ドアミラー
      const dMirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.16), blackTrimMat);
      dMirrorL.position.set(-bW / 2 - 0.08, 0.8, cabinZ + dirSign * (cabinL / 2 - 0.15));
      const dMirrorR = dMirrorL.clone(); dMirrorR.position.x = bW / 2 + 0.08;
      g.add(dMirrorL, dMirrorR);
    }

    // 7. ステンレス・デュアルエキゾーストマフラー
    if (type !== 3) {
      const exhL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 8), exhaustMat);
      exhL.rotation.x = Math.PI / 2;
      exhL.position.set(-bW * 0.32, 0.3, rearZ - dirSign * 0.16);
      const exhR = exhL.clone(); exhR.position.x = -bW * 0.32 + 0.12;
      g.add(exhL, exhR);
    }

    // 8. 車種別追加パーツ
    if (type === 1) { // クーペのリアスポイラーウイング＆丸目4灯テール
      const wing = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.94, 0.08, 0.28), paintMat);
      wing.position.set(0, 0.8, rearZ + dirSign * 0.04);
      g.add(wing);
    } else if (type === 2) { // タクシーの行灯
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.32), taxiLanternMat);
      lantern.position.set(0, 0.66 + cabinH + 0.14, cabinZ);
      g.add(lantern);
    }

    // 4輪アルミホイール
    const wR = 0.34; const wW = 0.22;
    addWheel(g, -bW / 2 + 0.06, wR, frontZ - dirSign * 1.1, wR, wW);
    addWheel(g, bW / 2 - 0.06, wR, frontZ - dirSign * 1.1, wR, wW);
    addWheel(g, -bW / 2 + 0.06, wR, rearZ + dirSign * 1.1, wR, wW);
    addWheel(g, bW / 2 - 0.06, wR, rearZ + dirSign * 1.1, wR, wW);
  }

  // -------------------------------------------------------------
  // ヘッドライト＆対向路面光束
  // -------------------------------------------------------------
  const hlW = (type === 4 || type === 5) ? 0.38 : 0.48;
  const hlH = (type === 4 || type === 5) ? 0.24 : 0.22;
  const hlY = (type === 4 || type === 5) ? 0.58 : 0.58;
  const hlSpread = (type === 4 || type === 5) ? (bW / 2 - 0.35) : 0.68;

  const hlL = new THREE.Mesh(new THREE.BoxGeometry(hlW, hlH, 0.08), sharedMat.neonWhite);
  hlL.position.set(-hlSpread, hlY, frontZ);
  const hlR = hlL.clone(); hlR.position.x = hlSpread;
  g.add(hlL, hlR);

  // フロントナンバープレート（日本規格）
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.05), numberPlateMat);
  fPlate.position.set(0, 0.36, frontZ + dirSign * 0.14);
  g.add(fPlate);

  // バスの追加デュアルライト
  if (type === 4) {
    const hlL2 = hlL.clone(); hlL2.position.x = -hlSpread + 0.42;
    const hlR2 = hlR.clone(); hlR2.position.x = hlSpread - 0.42;
    g.add(hlL2, hlR2);
  }

  if (isOncoming) {
    // 対向車の路面ヘッドライト光束
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(bW * 1.35, 13),
      new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.05, frontZ + 6.5);
    g.add(beam);
  }

  // -------------------------------------------------------------
  // テールライト＆ウインカー＆路面グロー
  // -------------------------------------------------------------
  const tailMat = makeHDRNeonMat(0xff2244, 1.85);
  const tailW = (type === 4 || type === 5) ? (bW * 0.72) : (bW * 0.86);
  const tailH = (type === 4 || type === 5) ? 0.26 : 0.22;
  const tailY = (type === 4 || type === 5) ? 0.62 : 0.62;

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(tailW, tailH, 0.08), tailMat);
  tailBar.position.set(0, tailY, rearZ);

  // クーペ専用：スカイライン/Z風の丸目4灯赤色リングテール
  if (type === 1) {
    for (let side = -1; side <= 1; side += 2) {
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const roundTail = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 12), tailMat);
        roundTail.rotation.x = Math.PI / 2;
        roundTail.position.set(side * (0.34 + rIdx * 0.25), tailY, rearZ - dirSign * 0.03);
        g.add(roundTail);
      }
    }
  }

  // リアナンバープレート（日本規格テクスチャ付き）
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.06), numberPlateMat);
  plate.position.set(0, 0.36, rearZ);

  // 路面の赤いテール反射グロー
  const tailGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(bW * 1.3, 5.8),
    new THREE.MeshBasicMaterial({ color: 0xff2255, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  tailGlow.rotation.x = -Math.PI / 2;
  tailGlow.position.set(0, 0.04, rearZ + (isOncoming ? -2.8 : 2.8));

  // 左右ウインカー
  const blinkLMat = makeHDRNeonMat(0xffa500, 0.08);
  const blinkRMat = makeHDRNeonMat(0xffa500, 0.08);
  const blinkW = 0.24;
  const blinkSpread = bW / 2 - 0.16;

  const blinkL = new THREE.Mesh(new THREE.BoxGeometry(blinkW, 0.18, 0.1), blinkLMat);
  blinkL.position.set(-blinkSpread, tailY, rearZ);
  const blinkR = new THREE.Mesh(new THREE.BoxGeometry(blinkW, 0.18, 0.1), blinkRMat);
  blinkR.position.set(blinkSpread, tailY, rearZ);

  g.add(tailBar, plate, tailGlow, blinkL, blinkR);

  // 速度設定（車種に応じた速度レンジ：大型車は落ち着いた重低速、クーペは俊足）
  let baseSpeed = 22;
  if (type === 0) { // セダン
    baseSpeed = isOncoming ? (21 + (index % 3) * 3) : (23 + (index % 3) * 3.5);
  } else if (type === 1) { // クーペ
    baseSpeed = isOncoming ? (25 + (index % 3) * 4) : (27 + (index % 3) * 4.5);
  } else if (type === 2) { // タクシー
    baseSpeed = isOncoming ? (19 + (index % 3) * 2) : (21 + (index % 3) * 2.5);
  } else if (type === 3) { // 1BOX
    baseSpeed = isOncoming ? (19 + (index % 3) * 2) : (20 + (index % 3) * 2.5);
  } else if (type === 4) { // バス
    baseSpeed = isOncoming ? (17 + (index % 2) * 2) : (18.5 + (index % 2) * 2);
  } else if (type === 5) { // トラック
    baseSpeed = isOncoming ? (16 + (index % 2) * 2) : (17.5 + (index % 2) * 2);
  }

  g.position.set(CONFIG.LANE_X[laneIdx], 0.02, -index * 26 - 25);
  g.userData = {
    index,
    wheels: g.userData.wheels || [],
    type,
    laneIdx,
    targetLaneIdx: laneIdx,
    isOncoming,
    baseSpeed,
    speed: baseSpeed,
    tailMat,
    blinkLMat,
    blinkRMat,
    signalTimer: 0,
    laneChangeTimer: 6 + Math.random() * 14,
    isBraking: false
  };

  scene.add(g);
  return g;
}

// トラフィック初期生成
for (let i = 0; i < CONFIG.TRAFFIC_COUNT; i++) {
  trafficCars.push(createTrafficCar(i));
}

// =========================================================================
// トラフィック更新ループ（自律車線変更・前方低速車追越・スマート譲り）
// =========================================================================
export function updateTraffic(dt, elapsed, speedMps, playerZ = 5.2) {
  const blinkOn = Math.floor(elapsed * 7.5) % 2 === 0;

  for (let i = 0; i < trafficCars.length; i++) {
    const car = trafficCars[i];
    const ud = car.userData;

    // タイヤの回転を車速と連動させ、ホイールに走行感を出す
    const wheelDirection = ud.isOncoming ? -1 : 1;
    for (let wheelIndex = 0; wheelIndex < ud.wheels.length; wheelIndex++) {
      const wheel = ud.wheels[wheelIndex];
      wheel.rotation.x += wheelDirection * ud.speed * dt / wheel.userData.radius;
    }

    // 1. 縦方向（Z軸）移動とラップ循環
    if (ud.isOncoming) {
      car.position.z += (speedMps + ud.speed) * dt;
      if (car.position.z > 55) {
        car.position.z = -440 - Math.random() * 80;
        // バス・トラックは対向走行車線（レーン3）を優先
        if (ud.type === 4 || ud.type === 5) {
          ud.laneIdx = 3;
        } else {
          ud.laneIdx = 2 + (i % 2); // レーン2または3
        }
        ud.targetLaneIdx = ud.laneIdx;
        car.position.x = CONFIG.LANE_X[ud.laneIdx];
        ud.speed = ud.baseSpeed;
      }
    } else {
      car.position.z += (speedMps - ud.speed) * dt;
      if (car.position.z > 55) {
        car.position.z = -430 - Math.random() * 90;
        // バス・トラックは左側走行車線（レーン0）を優先
        if (ud.type === 4 || ud.type === 5) {
          ud.laneIdx = 0;
        } else {
          ud.laneIdx = (i % 2 === 0 ? 0 : 1); // レーン0または1
        }
        ud.targetLaneIdx = ud.laneIdx;
        car.position.x = CONFIG.LANE_X[ud.laneIdx];
        ud.speed = ud.baseSpeed;
      } else if (car.position.z < -470) {
        car.position.z = 40;
      }
    }

    // 2. 自律車線変更 & 前方低速車（バス・トラック等）の追越AI & 追突貫通防止
    if (!ud.isOncoming) {
      const isCruisingLane = (ud.laneIdx === 0);
      const isPassingLane = (ud.laneIdx === 1);

      // 同一レーン前方の先行車（他車およびプレイヤー自車）を探す
      let leaderDist = 999;
      let leaderSpeed = 999;

      // プレイヤー自車との位置確認（自車が前方または自車レーンにいる場合）
      const playerLane = state.laneIndex;
      const isPlayerInSameLane = (playerLane === ud.laneIdx || playerLane === ud.targetLaneIdx || Math.abs(CONFIG.LANE_X[playerLane] - car.position.x) < 2.8);
      if (isPlayerInSameLane) {
        // 自車（playerZ = 5.2）がトラフィック車の前方にいる場合（car.position.z < playerZ）
        const dzPlayer = playerZ - car.position.z;
        if (dzPlayer > 0 && dzPlayer < leaderDist) {
          leaderDist = dzPlayer;
          leaderSpeed = speedMps;
        }
      }

      // 他のトラフィック車との車間確認
      for (let j = 0; j < trafficCars.length; j++) {
        if (i === j) continue;
        const other = trafficCars[j];
        if (other.userData.isOncoming) continue;
        const isSameLane = (other.userData.targetLaneIdx === ud.laneIdx || other.userData.laneIdx === ud.laneIdx || Math.abs(other.position.x - car.position.x) < 2.6);
        if (isSameLane) {
          const dz = other.position.z - car.position.z; // dz > 0 が前方
          if (dz > 0 && dz < leaderDist) {
            leaderDist = dz;
            leaderSpeed = other.userData.speed;
          }
        }
      }

      // 【衝突・貫通防止ブレーキ】車体が長いトラック・バス（type 4, 5）は22m、一般車は16m以内で強制減速
      const collisionStopDist = (ud.type >= 4) ? 22 : 16;
      if (leaderDist < collisionStopDist) {
        ud.speed = Math.min(ud.speed, Math.max(8, leaderSpeed * 0.95));
        ud.isBraking = true;
      }

      if (ud.laneIdx === ud.targetLaneIdx) {
        // 前方に遅い車（トラック・バス等）がいる場合、追越ファストレーン（レーン1）へ安全に車線変更！
        if (isCruisingLane && leaderDist > 6 && leaderDist < 50 && ud.speed >= leaderSpeed * 0.95) {
          let lane1Safe = true;
          // プレイヤーとの位置確認
          if (state.laneIndex === 1 && Math.abs(playerZ - car.position.z) < 32) {
            lane1Safe = false;
          }
          if (lane1Safe) {
            for (let j = 0; j < trafficCars.length; j++) {
              if (i === j) continue;
              const other = trafficCars[j];
              if (other.userData.isOncoming) continue;
              if (other.userData.targetLaneIdx === 1 || other.userData.laneIdx === 1) {
                // トラック等の大型車がいる場合は32m、一般車は26mの安全マージン
                const safeGap = (other.userData.type >= 4 || ud.type >= 4) ? 32 : 26;
                if (Math.abs(car.position.z - other.position.z) < safeGap) {
                  lane1Safe = false;
                  break;
                }
              }
            }
          }

          if (lane1Safe) {
            ud.targetLaneIdx = 1;
            ud.signalTimer = 2.4;
          }
        }

        // 追越車線（レーン1）にいて前方がクリアな場合、走行車線（レーン0）へ安全復帰
        if (isPassingLane && ud.type !== 1) { // クーペは高速維持
          ud.laneChangeTimer -= dt;
          if (ud.laneChangeTimer <= 0) {
            let lane0Safe = true;
            if (state.laneIndex === 0 && Math.abs(playerZ - car.position.z) < 28) {
              lane0Safe = false;
            }
            if (lane0Safe) {
              for (let j = 0; j < trafficCars.length; j++) {
                if (i === j) continue;
                const other = trafficCars[j];
                if (other.userData.isOncoming) continue;
                if (other.userData.targetLaneIdx === 0 || other.userData.laneIdx === 0) {
                  const safeGap = (other.userData.type >= 4 || ud.type >= 4) ? 32 : 26;
                  if (Math.abs(car.position.z - other.position.z) < safeGap) {
                    lane0Safe = false;
                    break;
                  }
                }
              }
            }

            if (lane0Safe) {
              ud.targetLaneIdx = 0;
              ud.signalTimer = 2.2;
              ud.laneChangeTimer = 10 + Math.random() * 15;
            } else {
              ud.laneChangeTimer = 3.0;
            }
          }
        } else if (isCruisingLane && ud.type <= 1) {
          // 普通乗用車・クーペの時折の自律追越レーンチェンジ（安全確認を徹底）
          ud.laneChangeTimer -= dt;
          if (ud.laneChangeTimer <= 0) {
            let safeToPass = true;
            if (state.laneIndex === 1 && Math.abs(playerZ - car.position.z) < 30) safeToPass = false;
            if (safeToPass) {
              for (let j = 0; j < trafficCars.length; j++) {
                if (i === j) continue;
                const other = trafficCars[j];
                if (other.userData.isOncoming) continue;
                if (other.userData.targetLaneIdx === 1 || other.userData.laneIdx === 1) {
                  if (Math.abs(car.position.z - other.position.z) < 28) {
                    safeToPass = false; break;
                  }
                }
              }
            }
            if (safeToPass) {
              ud.targetLaneIdx = 1;
              ud.signalTimer = 2.4;
              ud.laneChangeTimer = 14 + Math.random() * 18;
            } else {
              ud.laneChangeTimer = 4.0;
            }
          }
        }
      }

      // 減速後の自然な速度復帰
      if (!ud.isBraking && ud.speed < ud.baseSpeed) {
        ud.speed = Math.min(ud.baseSpeed, ud.speed + dt * 4.5);
      }
      ud.isBraking = false;
    } else {
      // 対向車の前走車車間維持＆衝突防止
      let oncomingLeaderDist = 999;
      let oncomingLeaderSpeed = 999;
      for (let j = 0; j < trafficCars.length; j++) {
        if (i === j) continue;
        const other = trafficCars[j];
        if (!other.userData.isOncoming) continue;
        if (other.userData.targetLaneIdx === ud.laneIdx || other.userData.laneIdx === ud.laneIdx) {
          const dz = other.position.z - car.position.z;
          if (dz > 0 && dz < oncomingLeaderDist) {
            oncomingLeaderDist = dz;
            oncomingLeaderSpeed = other.userData.speed;
          }
        }
      }
      if (oncomingLeaderDist < ((ud.type >= 4) ? 22 : 16)) {
        ud.speed = Math.min(ud.speed, Math.max(8, oncomingLeaderSpeed * 0.95));
      }

      // 対向車の自律レーンチェンジ（レーン2↔3の時折の車線変更）
      if (ud.laneIdx === ud.targetLaneIdx && ud.type <= 3) {
        ud.laneChangeTimer -= dt;
        if (ud.laneChangeTimer <= 0) {
          const altLane = (ud.laneIdx === 3 ? 2 : 3);
          let safe = true;
          for (let j = 0; j < trafficCars.length; j++) {
            if (i === j) continue;
            const other = trafficCars[j];
            if (!other.userData.isOncoming) continue;
            if (other.userData.targetLaneIdx === altLane && Math.abs(car.position.z - other.position.z) < 32) {
              safe = false; break;
            }
          }
          if (safe) {
            ud.targetLaneIdx = altLane;
            ud.signalTimer = 2.2;
            ud.laneChangeTimer = 16 + Math.random() * 20;
          } else {
            ud.laneChangeTimer = 5;
          }
        }
      }
    }

    // 3. 横方向（X軸）移動＆車体ロール・ヨー操舵角（Zero-Allocation）
    const tx = CONFIG.LANE_X[ud.targetLaneIdx];
    const moveDx = tx - car.position.x;
    car.position.x += moveDx * Math.min(1, dt * 1.8); // 緩やかでリアルな車線変更

    // 車線変更中のリアルな車体姿勢（操舵ヨー角と車体ロール）
    car.rotation.y = moveDx * (ud.isOncoming ? -0.022 : 0.022);
    car.rotation.z = -moveDx * 0.016;

    if (Math.abs(moveDx) < 0.06) {
      ud.laneIdx = ud.targetLaneIdx;
      car.rotation.y = 0;
      car.rotation.z = 0;
    }

    // 4. ウインカー点滅＆ブレーキランプ強発光
    if (ud.signalTimer > 0 || Math.abs(moveDx) > 0.08) {
      if (ud.signalTimer > 0) ud.signalTimer -= dt;
      const movingRight = moveDx > 0.03;
      const rightBlink = movingRight ? blinkOn : false;
      const leftBlink = !movingRight ? blinkOn : false;

      // 対向車は運転席視点で左右が反転
      const blinkRActive = ud.isOncoming ? leftBlink : rightBlink;
      const blinkLActive = ud.isOncoming ? rightBlink : leftBlink;

      ud.blinkRMat.color.setHex(0xffa500).multiplyScalar(blinkRActive ? 2.8 : 0.08);
      ud.blinkLMat.color.setHex(0xffa500).multiplyScalar(blinkLActive ? 2.8 : 0.08);
      ud.tailMat.color.setHex(0xff2244).multiplyScalar(2.6);
    } else {
      ud.blinkLMat.color.setHex(0xffa500).multiplyScalar(0.08);
      ud.blinkRMat.color.setHex(0xffa500).multiplyScalar(0.08);
      ud.tailMat.color.setHex(0xff2244).multiplyScalar(ud.isBraking ? 2.5 : 1.75);
    }
  }
}
