// =========================================================================
// 他車トラフィック（6車種＋バス・トラック＋HDR発光＋自律車線変更・追越AI）
// =========================================================================

import * as THREE from 'three';
import { CONFIG, MOODS } from './config.js';
import { sharedMat, makeHDRNeonMat, mergeGeos } from './materials.js';
import { scene } from './graphics.js';
import { addRoadLight } from './roadGlow.js';
import { state } from './state.js';
import { wheelArchBody, slopedCabin, cabinFrame } from './vehicleGeometry.js';
import { roundedBox, modelMats, createVehiclePaint, addVehicleCoachwork, batchStaticModelParts } from './modelDetails.js';
import { PLAYER_Z, canChangeLane, canReturnToCruising, needsToPass,
  updateFollowingSpeed, followingSpeed, leaderInLane, hasClearedPass } from './driving.js';

// -------------------------------------------------------------
// 路面ライトプール（全車共有テクスチャ＆マテリアル）
// 均一な半透明の板ではなく、ライトから遠ざかるほど減衰する柔らかい光だまりにする。
// -------------------------------------------------------------
function createLightPoolTexture(kind) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  // alphaMap は G チャンネルを参照するため、黒地にグレースケールで強度を描く
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'lighter';
  if (kind === 'beam') {
    // 上端 = 車両側。左右2灯のロービームが前方へ広がりながら減衰する
    for (const lx of [40, 88]) {
      ctx.save();
      ctx.translate(lx, 0);
      ctx.scale(1, 3.4);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 75);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      g.addColorStop(0.35, 'rgba(255, 255, 255, 0.42)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-75, 0, 150, 76);
      ctx.restore();
    }
  } else if (kind === 'playerBeam') {
    // 自車の近くから見下ろすので、縁が見えないよう全周を減衰させる。
    // 上端 = 車両側。直近は暗く、数m先から左右2灯が重なって伸びる。
    for (const lx of [44, 84]) {
      ctx.save();
      ctx.translate(lx, 30);
      ctx.scale(1, 3.1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
      g.addColorStop(0.45, 'rgba(255, 255, 255, 0.3)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-44, -10, 88, 82);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'destination-out';
    const fade = ctx.createLinearGradient(0, 0, 0, 34);
    fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 34);
  } else {
    ctx.save();
    ctx.translate(64, 128);
    ctx.scale(1, 2);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.4, 'rgba(255, 255, 255, 0.45)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-64, -64, 128, 128);
    ctx.restore();
  }
  return new THREE.CanvasTexture(c);
}
const headBeamMat = new THREE.MeshBasicMaterial({
  color: 0xdff6ff, alphaMap: createLightPoolTexture('beam'), transparent: true, opacity: 0.32,
  depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
});
const playerBeamMat = new THREE.MeshBasicMaterial({
  color: 0xeaf6ff, alphaMap: createLightPoolTexture('playerBeam'), transparent: true, opacity: 0.38,
  depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
});
const tailPoolMat = new THREE.MeshBasicMaterial({
  color: 0xff2255, alphaMap: createLightPoolTexture('tail'), transparent: true, opacity: 0.4,
  depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
});

// 自車のテールは追従視点のすぐ前に来るので、他車より控えめにする。
const playerTailPoolMat = tailPoolMat.clone();
playerTailPoolMat.opacity = 0.2;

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

// 車両共有マテリアル
const wheelTireMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.92, metalness: 0.08 });
const wheelRimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 });
const wheelDiscMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.8 });
const blackTrimMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.68, metalness: 0.15 });
const chromeTrimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.96 });
const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.92 });
const grilleMat = new THREE.MeshStandardMaterial({ map: createGrilleTexture(), roughness: 0.45, metalness: 0.5 });
const numberPlateMat = new THREE.MeshBasicMaterial({ map: createNumberPlateTexture() });
const tailRibMat = new THREE.MeshBasicMaterial({ map: createTailRibTexture() });
// ナンバー（発光扱い）とメッキ（反射で光る）は遠くでも白い点として見えるので残す。
const DETAIL_MATS = new Set([wheelRimMat, wheelDiscMat, exhaustMat, grilleMat, tailRibMat]);
const speedMarkerMat = makeHDRNeonMat(0x05ffa1, 2.5); // 80年代特有の3連グリーン速度表示灯
const busRollsignMat = makeHDRNeonMat(0xffd166, 1.85); // バス方向幕（アンバー発光）
const containerMat = modelMats.cargo;
const busUpperMat = modelMats.coachPaint;
const busLowerMat = new THREE.MeshStandardMaterial({ color: 0x164670, roughness: 0.28, metalness: 0.52 });
const taxiLanternMat = makeHDRNeonMat(0x01cdfe, 2.2); // 東京タクシーの青色行灯

// ホイール：タイヤ・リム・ディスク・ハブは回転対称なので車体と一緒に結合し（回しても見た目が同じ）、
// 回転が見えるスポークだけを全車共通の InstancedMesh（半径ごとに1つ）で描く。
// テール（赤）と左右ウインカー（橙）。部位ごとの頂点範囲の色を、明るさが変わったときだけ書き換える。
const TAIL_COLOR = new THREE.Color(0xff2244);
const BLINK_COLOR = new THREE.Color(0xffa500);
function buildRearLamps(tailParts, blinkL, blinkR) {
  const parts = [...tailParts.map(m => [m, 0]), [blinkL, 1], [blinkR, 2]];
  const geos = [];
  const ranges = [[], [], []];
  let offset = 0;
  for (const [m, role] of parts) {
    m.updateMatrix();
    const geo = m.geometry.toNonIndexed().applyMatrix4(m.matrix);
    m.geometry.dispose();
    ranges[role].push(offset, geo.attributes.position.count);
    offset += geo.attributes.position.count;
    geos.push(geo);
  }
  const geometry = mergeGeos(geos);
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(offset * 3), 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  mesh.userData.modelArticulated = true; // 色を書き換えるので車体とは結合しない
  const lamps = { mesh, ranges, levels: [-1, -1, -1] };
  setRearLamps(lamps, 1.85, 0.08, 0.08);
  return lamps;
}
function setRearLamps(lamps, tail, left, right) {
  const levels = [tail, left, right];
  const color = lamps.mesh.geometry.attributes.color;
  let changed = false;
  for (let role = 0; role < 3; role++) {
    if (lamps.levels[role] === levels[role]) continue;
    lamps.levels[role] = levels[role];
    changed = true;
    const base = role === 0 ? TAIL_COLOR : BLINK_COLOR;
    const r = base.r * levels[role], g = base.g * levels[role], b = base.b * levels[role];
    const range = lamps.ranges[role];
    for (let k = 0; k < range.length; k += 2) {
      for (let v = range[k]; v < range[k] + range[k + 1]; v++) color.setXYZ(v, r, g, b);
    }
  }
  if (changed) color.needsUpdate = true;
}

const spokeWheels = new Map(); // radius -> [{ car, pivot }]
// 遠い車では小さな部品（リム・ディスク・マフラー・グリル・スポーク）を描かない。
// 120m先の車は画面上で数十ピクセルなので、これらは1ピクセル未満になる。
const DETAIL_DISTANCE = 120;
function addWheel(group, x, y, z, r = 0.35, w = 0.24) {
  const side = Math.sign(x);
  const tireGeometry = new THREE.TorusGeometry(r * 0.78, r * 0.22, 8, 20);
  tireGeometry.scale(1, 1, w / (r * 0.44));
  tireGeometry.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeometry, wheelTireMat);
  tire.position.set(x, y, z);
  const rimGeometry = new THREE.TorusGeometry(r * 0.59, r * 0.055, 6, 20);
  rimGeometry.rotateY(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeometry, wheelRimMat);
  rim.position.set(x + side * w * 0.52, y, z);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.025, 16), wheelDiscMat);
  disc.rotation.z = Math.PI / 2; disc.position.set(x + side * w * 0.25, y, z);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.14, r * 0.14, 0.06, 10), chromeTrimMat);
  hub.rotation.z = Math.PI / 2; hub.position.set(x + side * w * 0.55, y, z);
  group.add(tire, rim, disc, hub);

  // スポークの回転軸（シーンには入れず、行列だけ InstancedMesh へ書き込む）
  const pivot = new THREE.Object3D();
  pivot.position.set(x + side * w * 0.52, y, z);
  pivot.userData.radius = r;
  (group.userData.wheels || (group.userData.wheels = [])).push(pivot);
  if (!spokeWheels.has(r)) spokeWheels.set(r, []);
  spokeWheels.get(r).push({ car: group, pivot });
}

function createSpokeGeometry(r) {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const spoke = new THREE.BoxGeometry(0.035, r * 0.47, r * 0.09);
    spoke.rotateX(angle);
    spoke.translate(0, Math.cos(angle) * r * 0.33, Math.sin(angle) * r * 0.33);
    parts.push(spoke.toNonIndexed());
  }
  return mergeGeos(parts);
}

export function createTrafficCar(index, opts = {}) {
  // 0: セダン, 1: クーペ, 2: タクシー, 3: ボックスバン, 4: 高速バス, 5: 大型トラック
  const isPlayer = !!opts.isPlayer;
  const type = opts.type ?? index % 6;
  let laneIdx = isPlayer ? 0 : (index % 4 >= 2 ? 3 : 0);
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

  const bodyColor = opts.bodyColor ?? (type === 2 ? 0xf5c828 : carBodyColors[index % carBodyColors.length]);
  const paintMat = createVehiclePaint(bodyColor);

  // -------------------------------------------------------------
  // 車種別モデリング
  // -------------------------------------------------------------
  if (type === 4) {
    // ==================== 4. 80s 高速・観光バス ====================
    // 下部スカート（濃色ツートン）
    const lowerSkirt = new THREE.Mesh(roundedBox(bW, 0.72, bL, 0.12), busLowerMat);
    lowerSkirt.position.y = 0.58;
    // 上部メインボディ（パールホワイト）
    const upperBody = new THREE.Mesh(roundedBox(bW - 0.04, 1.85, bL - 0.08, 0.12), busUpperMat);
    upperBody.position.y = 1.84;
    // 側面パノラマ大型ガラス帯
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.04, 0.92, bL * 0.76), modelMats.glass);
    sideGlass.position.set(0, 2.22, dirSign * -0.35);
    // 前面2層ウインドシールド
    const busWindshield = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.12, 1.3, 0.14), modelMats.glass);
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
    const ac1 = new THREE.Mesh(roundedBox(1.5, 0.32, 1.9, 0.06), sharedMat.hvacBox);
    ac1.position.set(0, 3.16, -1.6);
    const ac2 = new THREE.Mesh(roundedBox(1.5, 0.32, 1.9, 0.06), sharedMat.hvacBox);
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
    const cabLower = new THREE.Mesh(roundedBox(2.32, 0.95, 2.1, 0.08), paintMat);
    cabLower.position.set(0, 0.98, frontZ - dirSign * 1.05);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.72, 1.8), modelMats.glass);
    cabGlass.position.set(0, 1.76, frontZ - dirSign * 0.98);
    // キャブ上部・エアロデフレクター（風防）
    const deflector = new THREE.Mesh(roundedBox(1.92, 0.55, 1.45, 0.07), paintMat);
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
    const cargoBox = new THREE.Mesh(roundedBox(2.38, 2.36, 5.8, 0.07), containerMat);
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
    const mainBody = new THREE.Mesh(wheelArchBody(bW, bH * 0.46, bL), paintMat);
    mainBody.position.y = 0.52;
    g.add(mainBody);

    // サイドプロテクトモール（黒帯×クロームライン）
    const sideMouldL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, bL * 0.92), blackTrimMat);
    sideMouldL.position.set(-bW / 2 - 0.01, 0.75, 0);
    const sideMouldR = sideMouldL.clone(); sideMouldR.position.x = bW / 2 + 0.01;
    const sideChromeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, bL * 0.9), chromeTrimMat);
    sideChromeL.position.set(-bW / 2 - 0.012, 0.77, 0);
    const sideChromeR = sideChromeL.clone(); sideChromeR.position.x = bW / 2 + 0.012;
    g.add(sideMouldL, sideMouldR, sideChromeL, sideChromeR);

    // 3. ボンネット＆フロントノーズ
    const hoodL = type === 3 ? bL * 0.18 : (type === 1 ? bL * 0.36 : bL * 0.32);
    const hoodZ = frontZ - dirSign * (hoodL / 2 + 0.08);
    const hood = new THREE.Mesh(roundedBox(bW * 0.94, 0.12, hoodL, 0.035), paintMat);
    hood.position.set(0, 0.68, hoodZ);
    // フロント大型ウレタンバンパー＆リップスポイラー
    const isChromeBumper = (type === 0 || type === 2);
    const fBump = new THREE.Mesh(roundedBox(bW + 0.04, 0.24, 0.28, 0.04), isChromeBumper ? chromeTrimMat : blackTrimMat);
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
      const trunk = new THREE.Mesh(roundedBox(bW * 0.92, 0.12, trunkL, 0.035), paintMat);
      trunk.position.set(0, 0.68, trunkZ);
      g.add(trunk);
    }
    const rBump = new THREE.Mesh(roundedBox(bW + 0.04, 0.24, 0.26, 0.04), isChromeBumper ? chromeTrimMat : blackTrimMat);
    rBump.position.set(0, 0.44, rearZ - dirSign * 0.08);
    g.add(rBump);

    // 5. キャビン（窓ガラス＋ピラー＋ルーフ）
    const cabinL = type === 3 ? bL * 0.78 : (type === 1 ? bL * 0.52 : bL * 0.56);
    const cabinZ = type === 3 ? -dirSign * 0.15 : (type === 1 ? dirSign * 0.12 : 0);
    const cabinH = bH * 0.54;

    const cabinGlass = new THREE.Mesh(slopedCabin(bW * 0.88, cabinH, cabinL, dirSign, type === 3), modelMats.glass);
    cabinGlass.position.set(0, 0.66, cabinZ);
    const roofLength = cabinL * (type === 3 ? 0.87 : 0.62);
    const roof = new THREE.Mesh(roundedBox(bW * 0.8, 0.065, roofLength, 0.025), paintMat);
    roof.position.set(0, 0.66 + cabinH + 0.02, cabinZ - dirSign * cabinL * (type === 3 ? 0.01 : 0.03));
    const pillars = new THREE.Mesh(cabinFrame(bW * 0.88, cabinH, cabinL, dirSign, type === 3), paintMat);
    pillars.position.set(0, 0.66, cabinZ);
    g.add(cabinGlass, roof, pillars);
    // Bピラーは窓の平面に沿って内側に傾ける。
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.045, cabinH, 0.09), blackTrimMat);
      pillar.position.set(side * bW * 0.418, 0.66 + cabinH / 2, cabinZ);
      pillar.rotation.z = side * 0.09;
      g.add(pillar);
      for (const axle of [frontZ - dirSign * 1.1, rearZ + dirSign * 1.1]) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.024, 4, 20, Math.PI * 1.15), paintMat);
        arch.rotation.z = -Math.PI * 0.075;
        arch.rotation.y = Math.PI / 2;
        arch.position.set(side * (bW / 2 - 0.01), 0.34, axle);
        g.add(arch);
      }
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

  if (isPlayer) {
    // 自車の前方を照らすロービーム（車両側を手前に向ける）
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(bW * 2.1, 20), playerBeamMat);
    beam.rotation.set(-Math.PI / 2, 0, Math.PI);
    beam.position.set(0, 0.05, frontZ - 10);
    g.add(beam);
  } else if (isOncoming) {
    // 対向車の路面ヘッドライト光束
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(bW * 1.6, 13),
      headBeamMat
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.05, frontZ + 6.5);
    g.add(beam);
  }

  // -------------------------------------------------------------
  // テールライト＆ウインカー＆路面グロー
  // -------------------------------------------------------------
  const tailParts = [];
  const tailW = (type === 4 || type === 5) ? (bW * 0.72) : (bW * 0.86);
  const tailH = (type === 4 || type === 5) ? 0.26 : 0.22;
  const tailY = (type === 4 || type === 5) ? 0.62 : 0.62;

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(tailW, tailH, 0.08));
  tailBar.position.set(0, tailY, rearZ);
  tailParts.push(tailBar);

  // クーペ専用：スカイライン/Z風の丸目4灯赤色リングテール
  if (type === 1) {
    for (let side = -1; side <= 1; side += 2) {
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const roundTail = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 12));
        roundTail.rotation.x = Math.PI / 2;
        roundTail.position.set(side * (0.34 + rIdx * 0.25), tailY, rearZ - dirSign * 0.03);
        tailParts.push(roundTail);
      }
    }
  }

  // リアナンバープレート（日本規格テクスチャ付き）
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.06), numberPlateMat);
  plate.position.set(0, 0.36, rearZ);

  // 路面の赤いテール反射グロー
  const tailGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(bW * (isPlayer ? 1.2 : 1.5), isPlayer ? 3.6 : 5.8),
    isPlayer ? playerTailPoolMat : tailPoolMat
  );
  tailGlow.rotation.x = -Math.PI / 2;
  tailGlow.position.set(0, 0.04, rearZ + (isOncoming ? -2.8 : (isPlayer ? 1.7 : 2.8)));

  // 左右ウインカー
  const blinkW = 0.24;
  const blinkSpread = bW / 2 - 0.16;

  const blinkL = new THREE.Mesh(new THREE.BoxGeometry(blinkW, 0.18, 0.1));
  blinkL.position.set(-blinkSpread, tailY, rearZ);
  const blinkR = new THREE.Mesh(new THREE.BoxGeometry(blinkW, 0.18, 0.1));
  blinkR.position.set(blinkSpread, tailY, rearZ);

  // テール・左右ウインカーは頂点カラーで光らせる1メッシュ（描画1回）にまとめる
  const lamps = buildRearLamps(tailParts, blinkL, blinkR);
  g.add(plate, tailGlow, lamps.mesh);

  // 濡れた路面への映り込み：前を走る車はテール（ブレーキで明るく）、対向車はヘッドライト
  if (!isPlayer) {
    if (isOncoming) {
      for (const s of [-1, 1]) addRoadLight(g, s * hlSpread, hlY, frontZ, 0xdff8ff, { strength: 0.85 });
    } else {
      const tailLevel = (out) => { out.copy(TAIL_COLOR); return lamps.levels[0] / 1.75; };
      for (const s of [-1, 1]) addRoadLight(g, s * tailW * 0.38, tailY, rearZ, 0xff2244, { colorFn: tailLevel, strength: 0.7 });
    }
  }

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

  addVehicleCoachwork(g, bW, bL, type, dirSign, chromeTrimMat, blackTrimMat);
  batchStaticModelParts(g);
  const detailMeshes = g.children.filter(m => m.isMesh && DETAIL_MATS.has(m.material));
  g.position.set(CONFIG.LANE_X[laneIdx], 0.02, -index * 35 - 45);
  g.userData = {
    index,
    wheels: g.userData.wheels,
    type,
    length: bL,
    width: bW,
    laneIdx,
    targetLaneIdx: laneIdx,
    steerX: CONFIG.LANE_X[laneIdx],
    vx: 0,
    isOncoming,
    baseSpeed,
    speed: baseSpeed,
    desiredSpeed: baseSpeed,
    plannedSpeed: baseSpeed,
    spawnId: 0,
    passTarget: null,
    passTargetSpawnId: 0,
    passElapsed: 0,
    lamps,
    signalTimer: 0,
    signalDirection: 0,
    signalLead: 0,
    laneChangeTimer: 6 + Math.random() * 14,
    isBraking: false,
    detailMeshes,
    detailVisible: true
  };

  scene.add(g);
  return g;
}

// トラフィック初期生成
for (let i = 0; i < CONFIG.TRAFFIC_COUNT; i++) {
  trafficCars.push(createTrafficCar(i));
}

// 自車：パールホワイトの80sスポーツクーペ（追従・横・俯瞰の視点で映る。運転席視点では隠す）
export const playerCar = createTrafficCar(1, { isPlayer: true, type: 1, bodyColor: 0xeeece6 });
playerCar.position.set(CONFIG.LANE_X[0], 0.02, PLAYER_Z);

const spokeBatches = [];
for (const [r, wheels] of spokeWheels) {
  const mesh = new THREE.InstancedMesh(createSpokeGeometry(r), wheelRimMat, wheels.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // インスタンスが走行中に動くので、起動時の境界球では判定できない
  scene.add(mesh);
  spokeBatches.push({ mesh, wheels });
}
const _spokeMatrix = new THREE.Matrix4();
function updateSpokes() {
  for (let b = 0; b < spokeBatches.length; b++) {
    const { mesh, wheels } = spokeBatches[b];
    for (let i = 0; i < wheels.length; i++) {
      const { car, pivot } = wheels[i];
      pivot.updateMatrix();
      if (car.userData.detailVisible === false) _spokeMatrix.makeScale(0, 0, 0);
      else _spokeMatrix.multiplyMatrices(car.matrix, pivot.matrix);
      mesh.setMatrixAt(i, _spokeMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
for (let i = 0; i < trafficCars.length; i++) trafficCars[i].updateMatrix();
updateSpokes();

// 自車も他車と同じ安全基準で判断する。毎フレームの一時オブジェクト生成を避ける。
const playerVehicle = {
  position: { x: CONFIG.LANE_X[0], z: PLAYER_Z },
  userData: { laneIdx: 0, targetLaneIdx: 0, speed: 0, baseSpeed: 0,
    length: 4.8, width: 2, isOncoming: false, isBraking: false }
};

function syncPlayer(speed) {
  playerVehicle.position.x = state.carX;
  playerVehicle.userData.laneIdx = state.drivingLaneIndex;
  playerVehicle.userData.targetLaneIdx = state.laneIndex;
  playerVehicle.userData.speed = speed;
  playerVehicle.userData.baseSpeed = state.speedKmh * CONFIG.WORLD_SPEED_PER_KMH;
}

export function updatePlayerDriving(dt) {
  const cruiseSpeed = state.speedKmh * CONFIG.WORLD_SPEED_PER_KMH;
  const speed = state.actualSpeedMps === null ? cruiseSpeed : state.actualSpeedMps;
  if (Math.abs(state.carX - CONFIG.LANE_X[state.laneIndex]) < 0.06) {
    state.drivingLaneIndex = state.laneIndex;
  }
  syncPlayer(speed);
  state.autoEvadeCooldown = Math.max(0, state.autoEvadeCooldown - dt);
  if (state.laneIndex === 1) state.passElapsed += dt;
  // 左を巡航し、追い越す相手を抜き切るまでは復帰しない。
  if (state.drivingLaneIndex === state.laneIndex && state.autoEvadeCooldown === 0) {
    let target = state.laneIndex;
    if (target === 0 && needsToPass(playerVehicle, 0, trafficCars)
      && canChangeLane(playerVehicle, 1, trafficCars)) {
      target = 1;
      state.passTarget = leaderInLane(playerVehicle, 0, trafficCars);
      state.passTargetSpawnId = state.passTarget.userData.spawnId;
      state.passElapsed = 0;
    } else if (target === 1
      && (hasClearedPass(playerVehicle, state.passTarget, state.passTargetSpawnId) || state.passElapsed > 18)
      && canReturnToCruising(playerVehicle, 0, trafficCars)) target = 0;
    if (target !== state.laneIndex) {
      state.laneIndex = target;
      state.laneSignalLead = 0.6;
      state.autoEvadeCooldown = 3;
      playerVehicle.userData.targetLaneIdx = target;
    }
  }
  playerVehicle.userData.desiredSpeed = cruiseSpeed
    + (state.laneIndex === 1 ? CONFIG.PASS_BOOST_KMH * CONFIG.WORLD_SPEED_PER_KMH : 0);
  updateFollowingSpeed(playerVehicle, trafficCars, null, dt);
  state.actualSpeedMps = playerVehicle.userData.speed;
  state.drivingMode = state.actualSpeedMps < cruiseSpeed - 0.5 ? 'following'
    : state.laneIndex === 1 ? 'passing'
    : state.drivingLaneIndex === 1 ? 'returning' : 'cruise';
  if (state.drivingLaneIndex === 0 && state.laneIndex === 0) state.passTarget = null;
  return state.actualSpeedMps;
}

function beginLaneChange(data, target, passTarget = null) {
  data.passTarget = passTarget;
  data.passTargetSpawnId = passTarget ? passTarget.userData.spawnId : 0;
  data.passElapsed = 0;
  data.signalDirection = Math.sign(CONFIG.LANE_X[target] - CONFIG.LANE_X[data.laneIdx]);
  data.targetLaneIdx = target; // 合流先を予約し、他車の同時割り込みを防ぐ。
  data.signalLead = 0.65;
  data.signalTimer = 3.5;
  data.laneChangeTimer = 5;
}

function respawnCar(car, index, behindPlayer) {
  const data = car.userData;
  const lane = data.isOncoming ? 3 : 0;
  let z = behindPlayer ? 45 : -510 - index * 7;
  // 同じ場所への再出現を避ける。移動先も予約車線として確認する。
  for (let attempt = 0; attempt <= trafficCars.length; attempt++) {
    let clear = true;
    for (let i = 0; i < trafficCars.length; i++) {
      const other = trafficCars[i];
      if (other === car || other.userData.isOncoming !== data.isOncoming) continue;
      if ((other.userData.laneIdx === lane || other.userData.targetLaneIdx === lane)
        && Math.abs(z - other.position.z) < (data.length + other.userData.length) / 2 + 18) {
        clear = false;
        break;
      }
    }
    if (clear) break;
    // 後方の再出現地点が塞がっていれば、空くまで前方の描画範囲外で待つ。
    if (behindPlayer) return;
    z -= 25;
  }
  car.position.set(CONFIG.LANE_X[lane], 0.02, z);
  data.steerX = CONFIG.LANE_X[lane];
  data.vx = 0;
  car.rotation.y = 0;
  car.rotation.z = 0;
  data.laneIdx = lane;
  data.targetLaneIdx = lane;
  data.speed = data.baseSpeed;
  data.desiredSpeed = data.baseSpeed;
  data.plannedSpeed = data.baseSpeed;
  data.spawnId++;
  data.passTarget = null;
  data.passElapsed = 0;
  data.signalTimer = 0;
  data.signalLead = 0;
  data.signalDirection = 0;
  data.laneChangeTimer = 3;
  data.isBraking = false;
}

export function updateTraffic(dt, elapsed, speedMps, playerZ = PLAYER_Z) {
  // 昼は乾いた路面。車両の光束も街灯のroadGlowと揃えて消す。
  const daylight = !!MOODS[state.mood].daylight;
  headBeamMat.opacity = daylight ? 0 : 0.32;
  playerBeamMat.opacity = daylight ? 0 : 0.38;
  tailPoolMat.opacity = daylight ? 0 : 0.4;
  playerTailPoolMat.opacity = daylight ? 0 : 0.2;
  syncPlayer(speedMps);
  playerVehicle.position.z = playerZ;
  const blinkOn = Math.floor(elapsed * 2.5) % 2 === 0;

  // 全車の判断と追従速度を、移動前の同じ座標で計算する。
  for (let i = 0; i < trafficCars.length; i++) {
    const car = trafficCars[i];
    const data = car.userData;
    data.laneChangeTimer = Math.max(0, data.laneChangeTimer - dt);
    if (data.passTarget) data.passElapsed += dt;
    if (data.laneIdx === data.targetLaneIdx && data.laneChangeTimer === 0) {
      const cruising = data.isOncoming ? 3 : 0;
      const passing = data.isOncoming ? 2 : 1;
      if (data.laneIdx === cruising && needsToPass(car, cruising, trafficCars, playerVehicle)
        && canChangeLane(car, passing, trafficCars, playerVehicle)) {
        beginLaneChange(data, passing, leaderInLane(car, cruising, trafficCars, playerVehicle));
      } else if (data.laneIdx === passing
        && (hasClearedPass(car, data.passTarget, data.passTargetSpawnId) || data.passElapsed > 18)
        && canReturnToCruising(car, cruising, trafficCars, playerVehicle)) {
        beginLaneChange(data, cruising);
      }
    }
    if (data.signalLead > 0) {
      data.signalLead = Math.max(0, data.signalLead - dt);
      // ウインカー先行点灯後に再確認。まだ横移動していないので安全に中止できる。
      if (data.signalLead === 0 && !canChangeLane(car, data.targetLaneIdx, trafficCars, playerVehicle)) {
        data.targetLaneIdx = data.laneIdx;
        data.signalTimer = 0;
        data.signalDirection = 0;
        data.passTarget = null;
        data.laneChangeTimer = 2;
      }
    }
    // 大型車は巡航速度を維持、乗用車は追い越し中だけ小さく加速する。
    data.desiredSpeed = data.baseSpeed
      + (data.passTarget && data.type < 4 ? 3 : 0);
  }

  // 速度計画を全車で確定してから反映し、配列順による追従判断の偏りを避ける。
  for (let i = 0; i < trafficCars.length; i++) {
    trafficCars[i].userData.plannedSpeed = followingSpeed(trafficCars[i], trafficCars, playerVehicle, dt);
  }
  for (let i = 0; i < trafficCars.length; i++) {
    const data = trafficCars[i].userData;
    data.isBraking = data.plannedSpeed < data.speed - 0.01;
    data.speed = data.plannedSpeed;
  }

  for (let i = 0; i < trafficCars.length; i++) {
    const car = trafficCars[i];
    const data = car.userData;
    car.position.z += (speedMps + (data.isOncoming ? data.speed : -data.speed)) * dt;
    if (car.position.z > 55) respawnCar(car, i, false);
    else if (!data.isOncoming && car.position.z < -700) respawnCar(car, i, true);

    // 自車と同じS字の車線変更（平滑化したハンドル目標に臨界減衰ばねで追従）。
    const targetX = CONFIG.LANE_X[data.targetLaneIdx];
    if (data.signalLead === 0) data.steerX += (targetX - data.steerX) * Math.min(1, dt * 3);
    const ax = 9 * (data.steerX - car.position.x) - 6 * data.vx;
    data.vx += ax * dt;
    car.position.x += data.vx * dt;
    // 車首は横移動の向きへ（進行方向に対する横速度の角度）、車体は横加速度と逆へ傾ける。
    car.rotation.y = (data.isOncoming ? 1 : -1) * Math.atan(data.vx / Math.max(6, data.speed)) * 0.6;
    car.rotation.z = Math.max(-0.05, Math.min(0.05, ax * 0.006));
    if (data.signalLead === 0 && Math.abs(targetX - car.position.x) < 0.06 && Math.abs(data.vx) < 0.2) {
      car.position.x = targetX;
      data.steerX = targetX;
      data.vx = 0;
      data.laneIdx = data.targetLaneIdx;
      car.rotation.y = 0;
      car.rotation.z = 0;
    }

    if (data.wheels) for (let w = 0; w < data.wheels.length; w++) {
      const wheel = data.wheels[w];
      wheel.rotation.x = (wheel.rotation.x + (data.isOncoming ? -1 : 1) * data.speed * dt / wheel.userData.radius) % (Math.PI * 2);
    }
    data.signalTimer = Math.max(0, data.signalTimer - dt);
    const signalling = data.signalTimer > 0 || data.laneIdx !== data.targetLaneIdx;
    // 横移動完了直前でも、保存した方向を使って点滅方向を維持する。
    const right = data.isOncoming ? data.signalDirection < 0 : data.signalDirection > 0;
    setRearLamps(data.lamps, data.isBraking ? 2.5 : 1.75,
      signalling && !right && blinkOn ? 2.8 : 0.08, signalling && right && blinkOn ? 2.8 : 0.08);
    const near = Math.abs(car.position.z - playerZ) < DETAIL_DISTANCE;
    if (near !== data.detailVisible) {
      data.detailVisible = near;
      for (let d = 0; d < data.detailMeshes.length; d++) data.detailMeshes[d].visible = near;
    }
    car.updateMatrix();
  }
  updatePlayerCar(dt, elapsed, playerZ, blinkOn);
  updateSpokes();
}

// 自車の姿勢：加減速でノーズが沈む／浮く、車線変更の横加速度でロール。
// どちらもサスペンションを模した減衰ばねで、わずかに揺り返す。
const suspension = { pitch: 0, pitchVel: 0, roll: 0, rollVel: 0, prevSpeed: -1, accel: 0 };
function updatePlayerCar(dt, elapsed, playerZ, blinkOn) {
  const car = playerCar;
  const data = car.userData;
  const visible = state.cameraMode !== 'cockpit';
  car.visible = visible;
  if (visible !== data.detailVisible) {
    data.detailVisible = visible; // スポーク（InstancedMesh）も一緒に隠す
    for (let d = 0; d < data.detailMeshes.length; d++) data.detailMeshes[d].visible = visible;
  }
  const speed = playerVehicle.userData.speed;
  if (suspension.prevSpeed < 0) suspension.prevSpeed = speed;
  const longAccel = (speed - suspension.prevSpeed) / Math.max(dt, 1e-3);
  suspension.prevSpeed = speed;
  suspension.accel += (longAccel - suspension.accel) * Math.min(1, dt * 6);
  if (!visible) return;

  const pitchTarget = Math.max(-0.028, Math.min(0.018, suspension.accel * 0.004));
  const rollTarget = Math.max(-0.045, Math.min(0.045, state.carAX * 0.005));
  suspension.pitchVel += ((pitchTarget - suspension.pitch) * 70 - suspension.pitchVel * 10) * dt;
  suspension.pitch += suspension.pitchVel * dt;
  suspension.rollVel += ((rollTarget - suspension.roll) * 70 - suspension.rollVel * 10) * dt;
  suspension.roll += suspension.rollVel * dt;

  const roadBuzz = Math.sin(elapsed * 17.3) * Math.sin(elapsed * 5.1) * 0.004 * Math.min(1, speed / 40);
  car.position.set(state.carX, 0.02 + roadBuzz, playerZ);
  car.rotation.set(suspension.pitch, -Math.atan(state.carVX / Math.max(6, speed)) * 0.6, suspension.roll);

  if (data.wheels) for (let w = 0; w < data.wheels.length; w++) {
    const wheel = data.wheels[w];
    wheel.rotation.x = (wheel.rotation.x + speed * dt / wheel.userData.radius) % (Math.PI * 2);
  }
  const signalling = state.laneIndex !== state.drivingLaneIndex;
  const right = CONFIG.LANE_X[state.laneIndex] > state.carX;
  setRearLamps(data.lamps, suspension.accel < -1.2 ? 2.6 : 1.75,
    signalling && !right && blinkOn ? 2.8 : 0.08, signalling && right && blinkOn ? 2.8 : 0.08);
  car.updateMatrix();
}
