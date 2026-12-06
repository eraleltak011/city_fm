// =========================================================================
// 80s レトロフューチャー・ハイエンドコックピット（運転席視点）モジュール
// スマホ完全対応・風景視界最大化・超高精細VFDデジパネ・3連追加メーター・CRTマルチビジョン・フロアシフト
// =========================================================================

import * as THREE from 'three';
import { state } from './state.js';
import { CONFIG, BAND_CONFIG } from './config.js';
import { radioState } from './radio.js';

// コックピット全体をまとめるグループ（カメラの直接の子要素として常時追従）
export const cockpitGroup = new THREE.Group();
cockpitGroup.name = 'playerCockpit';
cockpitGroup.visible = false;

// ドラッグ時のヘッドルック（首振り）＆サスペンション路面振動用内部グループ
const cockpitInner = new THREE.Group();
cockpitGroup.add(cockpitInner);

// 後方ミラー用レンダーターゲットとリアカメラ
let mirrorRenderTarget = null;
let rearCamera = null;

// ミラー用共有マテリアル
let rearMirrorMaterial = null;

// デジタルVFDメーター用キャンバス＆テクスチャ
let meterCanvas = null;
let meterCtx = null;
let meterTexture = null;
let lastMeterUpdate = 0;

// 80s ブラウン管 CRTマルチビジョン用キャンバス＆テクスチャ
let crtCanvas = null;
let crtCtx = null;
let crtTexture = null;
let lastCrtUpdate = 0;

// 3連追加メーターの針（BOOST / OIL PRESS / OIL TEMP）
let needleBoost = null;
let needleOilPress = null;
let needleOilTemp = null;
let tripleMeterGroup = null;

// 動的アニメーションパーツ
let steeringWheel = null;
let wiperArmDriver = null;
let wiperBladeDriver = null;
let wiperArmPass = null;
let wiperBladePass = null;
let cassetteGearL = null;
let cassetteGearR = null;

// レイアウト補正用パーツ参照
let dashGroup = null;
let clusterGroup = null;
let centerConsoleGroup = null;
let floorConsoleGroup = null;
let leftMirrorGroup = null;
let rightMirrorGroup = null;
let rearviewMirrorGroup = null;
let leftPillarMesh = null;
let rightPillarMesh = null;
let leftDoorTrim = null;
let rightDoorTrim = null;
let headerMesh = null;
let wsMesh = null;

// マテリアル定義
const cockpitMats = {
  dashDark: new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.88,
    metalness: 0.12
  }),
  dashTrim: new THREE.MeshStandardMaterial({
    color: 0x222636,
    roughness: 0.52,
    metalness: 0.65
  }),
  chromeBezel: new THREE.MeshStandardMaterial({
    color: 0xd8e4f0,
    roughness: 0.18,
    metalness: 0.92
  }),
  pillarMat: new THREE.MeshStandardMaterial({
    color: 0x0e1016,
    roughness: 0.85,
    metalness: 0.15
  }),
  doorFabric: new THREE.MeshStandardMaterial({
    color: 0x161924,
    roughness: 0.92,
    metalness: 0.08
  }),
  steeringLeather: new THREE.MeshStandardMaterial({
    color: 0x14161f,
    roughness: 0.70,
    metalness: 0.28
  }),
  hornPad: new THREE.MeshStandardMaterial({
    color: 0x0c0d12,
    roughness: 0.6,
    metalness: 0.5
  }),
  emblemGold: new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.28,
    metalness: 0.92,
    emissive: 0x3a2c00
  }),
  mirrorCase: new THREE.MeshStandardMaterial({
    color: 0x0a0c12,
    roughness: 0.42,
    metalness: 0.75
  }),
  windshieldTint: new THREE.MeshBasicMaterial({
    color: 0x081324,
    transparent: true,
    opacity: 0.035,
    depthWrite: false
  }),
  wiperSteel: new THREE.MeshStandardMaterial({
    color: 0x181a20,
    roughness: 0.35,
    metalness: 0.82
  }),
  cassetteBody: new THREE.MeshStandardMaterial({
    color: 0x1d212f,
    roughness: 0.65,
    metalness: 0.35
  }),
  needleOrange: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff4400).multiplyScalar(1.8),
    toneMapped: false
  }),
  accentGlowAmber: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff8811).multiplyScalar(1.6),
    toneMapped: false
  }),
  accentGlowCyan: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x00e5ff).multiplyScalar(1.5),
    toneMapped: false
  }),
  accentGlowRed: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff1844).multiplyScalar(1.8),
    toneMapped: false
  }),
  accentGlowGreen: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x05ffa1).multiplyScalar(1.6),
    toneMapped: false
  })
};

// =========================================================================
// UVマッピング調整ヘルパー（鏡像反転＆レンダーターゲットからの部分サンプリング）
// =========================================================================
function setMirrorUVs(geo, uMin, uMax, vMin, vMax) {
  const uvs = new Float32Array([
    uMax, vMax,  // 頂点0 (左上)
    uMin, vMax,  // 頂点1 (右上)
    uMax, vMin,  // 頂点2 (左下)
    uMin, vMin   // 頂点3 (右下)
  ]);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

// =========================================================================
// 3連追加メーター文字盤テクスチャ生成器（BOOST / OIL PRESS / OIL TEMP）
// =========================================================================
function createGaugeDialTexture(title, minVal, maxVal, unit, options = {}) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // 黒地ベゼル
  ctx.fillStyle = '#060810';
  ctx.fillRect(0, 0, 256, 256);

  // 外枠リング
  ctx.strokeStyle = '#222838';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.stroke();

  // 目盛り弧（240度スケール: -210度 〜 +30度）
  const startAng = Math.PI * 0.75;
  const endAng = Math.PI * 2.25;

  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 100, startAng, endAng);
  ctx.stroke();

  // 目盛り線
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const ang = startAng + (endAng - startAng) * (i / steps);
    const isMajor = i % 2 === 0;
    const rIn = isMajor ? 82 : 88;
    const rOut = 98;
    const x1 = 128 + Math.cos(ang) * rIn;
    const y1 = 128 + Math.sin(ang) * rIn;
    const x2 = 128 + Math.cos(ang) * rOut;
    const y2 = 128 + Math.sin(ang) * rOut;

    ctx.strokeStyle = (i > 7 && options.redZone) ? '#ff2a55' : (isMajor ? '#ffffff' : 'rgba(0, 229, 255, 0.6)');
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // タイトル＆単位
  ctx.fillStyle = '#ffb830';
  ctx.font = '900 24px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 165);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = '700 16px "Orbitron", sans-serif';
  ctx.fillText(unit, 128, 192);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// 80s ブラウン管 CRTマルチビジョン（ナビ＆コースマップ＆自車走行トラッカー）
// =========================================================================
function initCrtMultivision() {
  crtCanvas = document.createElement('canvas');
  crtCanvas.width = 256;
  crtCanvas.height = 256;
  crtCtx = crtCanvas.getContext('2d');

  crtTexture = new THREE.CanvasTexture(crtCanvas);
  crtTexture.colorSpace = THREE.SRGBColorSpace;
  crtTexture.minFilter = THREE.LinearFilter;
  crtTexture.magFilter = THREE.LinearFilter;

  return new THREE.MeshBasicMaterial({
    map: crtTexture,
    toneMapped: false
  });
}

function updateCrtMultivision(elapsed, lapProgress) {
  if (!crtCtx || !crtTexture) return;

  const w = crtCanvas.width;
  const h = crtCanvas.height;
  crtCtx.clearRect(0, 0, w, h);

  // CRTダークグリーン背景
  crtCtx.fillStyle = '#021208';
  crtCtx.fillRect(0, 0, w, h);

  // 水平走査スキャンライン
  crtCtx.strokeStyle = 'rgba(5, 255, 161, 0.08)';
  crtCtx.lineWidth = 1;
  for (let y = 4; y < h; y += 6) {
    crtCtx.beginPath();
    crtCtx.moveTo(4, y);
    crtCtx.lineTo(w - 4, y);
    crtCtx.stroke();
  }

  // CRT画面枠
  crtCtx.strokeStyle = 'rgba(5, 255, 161, 0.6)';
  crtCtx.lineWidth = 2;
  crtCtx.strokeRect(6, 6, w - 12, h - 12);

  // ヘッダーバー
  crtCtx.fillStyle = 'rgba(5, 255, 161, 0.2)';
  crtCtx.fillRect(8, 8, w - 16, 26);
  crtCtx.fillStyle = '#05ffa1';
  crtCtx.shadowColor = '#05ffa1';
  crtCtx.shadowBlur = 6;
  crtCtx.font = '900 12px "Orbitron", monospace';
  crtCtx.textAlign = 'left';
  crtCtx.fillText('TOKYO MULTI-VISION // 1989', 14, 25);

  // 現在エリア名
  const locLabel = state.location === 'bayshore' ? 'ROUTE: 湾岸お台場' : 'ROUTE: 新宿都心環状';
  crtCtx.font = '700 11px "Noto Sans JP", sans-serif';
  crtCtx.fillText(locLabel, 14, 52);

  // コースマップ（レトロベクターワイヤーフレーム）
  crtCtx.strokeStyle = 'rgba(0, 229, 255, 0.7)';
  crtCtx.lineWidth = 3;
  crtCtx.beginPath();

  if (state.location === 'bayshore') {
    // 湾岸お台場ループ（S字〜レインボーの長円楕円ループ）
    crtCtx.ellipse(128, 125, 90, 48, -0.15, 0, Math.PI * 2);
  } else {
    // 新宿都心ループ（スクエア角丸クランク）
    crtCtx.roundRect(40, 78, 176, 94, 20);
  }
  crtCtx.stroke();

  // 自車トラッカーマーカー（自車の進行度 lapProgress に合わせてループ上を周回）
  const markerAng = lapProgress * Math.PI * 2 - Math.PI / 2;
  let mx = 128 + Math.cos(markerAng) * 90;
  let my = 125 + Math.sin(markerAng) * 48;
  if (state.location !== 'bayshore') {
    // 新宿の矩形近似
    mx = 128 + Math.cos(markerAng) * 88;
    my = 125 + Math.sin(markerAng) * 46;
  }

  // 自車点滅カーソル
  const cursorBlink = Math.floor(elapsed * 4) % 2 === 0;
  crtCtx.fillStyle = cursorBlink ? '#ff2a55' : '#ffff00';
  crtCtx.shadowColor = crtCtx.fillStyle;
  crtCtx.shadowBlur = 8;
  crtCtx.beginPath();
  crtCtx.arc(mx, my, 5, 0, Math.PI * 2);
  crtCtx.fill();

  // 下部ステータス
  crtCtx.shadowBlur = 4;
  crtCtx.fillStyle = '#05ffa1';
  crtCtx.font = '700 11px "Orbitron", monospace';
  crtCtx.fillText(`SPEED ${Math.round(state.speedKmh)} km/h`, 14, 202);
  const currentStation = radioState.stations && radioState.stations[radioState.index];
  const currentBand = BAND_CONFIG[state.radioBand];
  const radioLine = state.isRadioOn
    ? `FM 89.4 // ${(currentStation ? currentStation.name : currentBand ? currentBand.label : 'STEREO').slice(0, 8)}`
    : 'FM RADIO OFF';
  crtCtx.fillText(radioLine, 14, 222);

  crtCtx.textAlign = 'right';
  crtCtx.fillText(`LAP ${state.lapCount}`, 240, 202);
  crtCtx.fillText(`${Math.round(lapProgress * 100)}% LOOP`, 240, 222);

  crtTexture.needsUpdate = true;
}

// =========================================================================
// 超高精細 1024x512 VFDエレクトロニック・デジパネ
// =========================================================================
function initVfdMeter() {
  meterCanvas = document.createElement('canvas');
  meterCanvas.width = 1024;
  meterCanvas.height = 512;
  meterCtx = meterCanvas.getContext('2d');

  meterTexture = new THREE.CanvasTexture(meterCanvas);
  meterTexture.colorSpace = THREE.SRGBColorSpace;
  meterTexture.minFilter = THREE.LinearFilter;
  meterTexture.magFilter = THREE.LinearFilter;

  return new THREE.MeshBasicMaterial({
    map: meterTexture,
    transparent: true,
    toneMapped: false
  });
}

function updateVfdMeter(speedKmh, beatEnergy, elapsed, dynamicRpm) {
  if (!meterCtx || !meterTexture) return;

  const w = meterCanvas.width;
  const h = meterCanvas.height;
  meterCtx.clearRect(0, 0, w, h);

  // 計器ガラス越しに見える落ち着いた黒い盤面
  meterCtx.fillStyle = '#07100f';
  meterCtx.fillRect(0, 0, w, h);

  // 控えめなVFD走査線
  meterCtx.strokeStyle = 'rgba(112, 190, 155, 0.035)';
  meterCtx.lineWidth = 1;
  for (let y = 10; y < h; y += 14) {
    meterCtx.beginPath();
    meterCtx.moveTo(10, y);
    meterCtx.lineTo(w - 10, y);
    meterCtx.stroke();
  }

  // 表示器の内周線
  meterCtx.strokeStyle = 'rgba(132, 166, 151, 0.28)';
  meterCtx.lineWidth = 2;
  meterCtx.strokeRect(8, 8, w - 16, h - 16);

  // -----------------------------------------------------------------------
  // 1. スピードメーター（中央特大 7セグメント風デジタル数字：生き生きとリアルタイム稼働）
  // -----------------------------------------------------------------------
  meterCtx.fillStyle = '#a8e8bc';
  meterCtx.shadowColor = '#05ffa1';
  meterCtx.shadowBlur = 5;
  meterCtx.font = '900 160px "Orbitron", monospace';
  meterCtx.textAlign = 'right';
  meterCtx.textBaseline = 'alphabetic';
  const spdStr = Math.round(speedKmh).toString().padStart(3, ' ');
  meterCtx.fillText(spdStr, 670, 245);

  meterCtx.font = '900 40px "Orbitron", sans-serif';
  meterCtx.fillStyle = '#a9c9c6';
  meterCtx.shadowColor = '#83c7af';
  meterCtx.shadowBlur = 3;
  meterCtx.textAlign = 'left';
  meterCtx.fillText('KM/H', 695, 195);

  // 物理的な針式速度計。大きなデジタル速度表示と同じ値で連動する。
  {
    const cx = 850, cy = 151, radius = 100;
    const startAngle = Math.PI * 0.75;
    const endAngle = Math.PI * 2.25;
    meterCtx.save();
    meterCtx.shadowBlur = 0;
    meterCtx.strokeStyle = 'rgba(166, 190, 180, 0.55)';
    meterCtx.lineWidth = 2;
    meterCtx.beginPath();
    meterCtx.arc(cx, cy, radius, startAngle, endAngle);
    meterCtx.stroke();

    for (let value = 0; value <= 240; value += 5) {
      const angle = startAngle + (endAngle - startAngle) * (value / 240);
      const major = value % 20 === 0;
      const inner = radius - (major ? 16 : 8);
      meterCtx.strokeStyle = value >= 200
        ? (major ? '#b64b48' : 'rgba(182, 75, 72, 0.65)')
        : (major ? 'rgba(221, 231, 224, 0.9)' : 'rgba(164, 190, 178, 0.48)');
      meterCtx.lineWidth = major ? 2.4 : 1.2;
      meterCtx.beginPath();
      meterCtx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      meterCtx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      meterCtx.stroke();

      if (major) {
        const labelR = radius - 29;
        meterCtx.fillStyle = '#cbd8d1';
        meterCtx.font = '700 15px "Orbitron", sans-serif';
        meterCtx.textAlign = 'center';
        meterCtx.textBaseline = 'middle';
        meterCtx.fillText(String(value), cx + Math.cos(angle) * labelR, cy + Math.sin(angle) * labelR);
      }
    }

    meterCtx.fillStyle = 'rgba(179, 199, 189, 0.72)';
    meterCtx.font = '700 13px "Orbitron", sans-serif';
    meterCtx.textAlign = 'center';
    meterCtx.textBaseline = 'middle';
    meterCtx.fillText('km/h', cx, cy + 22);

    const speedRatio = Math.max(0, Math.min(1, speedKmh / 240));
    const needleAngle = startAngle + (endAngle - startAngle) * speedRatio;
    const needleX = cx + Math.cos(needleAngle) * (radius - 25);
    const needleY = cy + Math.sin(needleAngle) * (radius - 25);
    meterCtx.lineCap = 'round';
    meterCtx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    meterCtx.lineWidth = 7;
    meterCtx.beginPath();
    meterCtx.moveTo(cx + 2, cy + 3);
    meterCtx.lineTo(needleX + 2, needleY + 3);
    meterCtx.stroke();
    meterCtx.strokeStyle = '#d77c62';
    meterCtx.lineWidth = 4;
    meterCtx.beginPath();
    meterCtx.moveTo(cx, cy);
    meterCtx.lineTo(needleX, needleY);
    meterCtx.stroke();
    meterCtx.fillStyle = '#aebbb4';
    meterCtx.beginPath();
    meterCtx.arc(cx, cy, 8, 0, Math.PI * 2);
    meterCtx.fill();
    meterCtx.fillStyle = '#1c2422';
    meterCtx.beginPath();
    meterCtx.arc(cx, cy, 3, 0, Math.PI * 2);
    meterCtx.fill();
    meterCtx.restore();
  }

  // -----------------------------------------------------------------------
  // 2. 扇型エレクトロニックVFDタコメーター（回転数連動でダイナミックに跳ね上がる）
  // -----------------------------------------------------------------------
  const rpm = dynamicRpm || (1800 + (speedKmh / 240) * 4500 + beatEnergy * 500);
  const rpmMax = 7500;
  const barCount = 38;
  const activeBars = Math.min(barCount, Math.round((rpm / rpmMax) * barCount));

  meterCtx.font = '900 24px "Orbitron", sans-serif';
  meterCtx.fillStyle = '#ffb830';
  meterCtx.shadowBlur = 6;
  meterCtx.fillText('TACHOMETER  x1000 r/min', 48, 64);

  const barW = 16;
  const barGap = 6;
  const barStartX = 48;
  const barY = 82;
  for (let i = 0; i < barCount; i++) {
    const bx = barStartX + i * (barW + barGap);
    const bh = 14 + Math.pow(i / barCount, 1.35) * 56;
    const by = barY + 68 - bh;
    const isLit = i < activeBars;

    if (i > 30) {
      meterCtx.fillStyle = isLit ? '#ff2a55' : 'rgba(140, 20, 45, 0.2)';
      meterCtx.shadowColor = isLit ? '#ff2a55' : 'transparent';
    } else if (i > 22) {
      meterCtx.fillStyle = isLit ? '#ffb830' : 'rgba(140, 90, 20, 0.2)';
      meterCtx.shadowColor = isLit ? '#ffb830' : 'transparent';
    } else {
      meterCtx.fillStyle = isLit ? '#00e5ff' : 'rgba(0, 100, 120, 0.2)';
      meterCtx.shadowColor = isLit ? '#00e5ff' : 'transparent';
    }
    meterCtx.shadowBlur = isLit ? 10 : 0;
    meterCtx.fillRect(bx, by, barW, bh);

    if (i % 5 === 0 && i > 0 && i < 36) {
      meterCtx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      meterCtx.font = '700 15px "Orbitron", sans-serif';
      meterCtx.textAlign = 'center';
      meterCtx.fillText((i / 5).toString(), bx + barW / 2, barY + 90);
    }
  }

  // -----------------------------------------------------------------------
  // 3. 車線変更ウインカー矢印インジケーター（◀ ▶）
  // -----------------------------------------------------------------------
  const blinkCycle = Math.floor(elapsed * 2.8) % 2 === 0;
  const targetX = CONFIG.LANE_X[state.laneIndex];
  const isChangingRight = targetX > state.carX + 0.3;
  const isChangingLeft = targetX < state.carX - 0.3;

  const leftTurnLit = isChangingLeft && blinkCycle;
  meterCtx.fillStyle = leftTurnLit ? '#05ffa1' : 'rgba(5, 255, 161, 0.12)';
  meterCtx.shadowColor = leftTurnLit ? '#05ffa1' : 'transparent';
  meterCtx.shadowBlur = leftTurnLit ? 16 : 0;
  meterCtx.font = '900 36px "Orbitron", sans-serif';
  meterCtx.textAlign = 'center';
  meterCtx.fillText('◀', 54, 245);

  const rightTurnLit = isChangingRight && blinkCycle;
  meterCtx.fillStyle = rightTurnLit ? '#05ffa1' : 'rgba(5, 255, 161, 0.12)';
  meterCtx.shadowColor = rightTurnLit ? '#05ffa1' : 'transparent';
  meterCtx.shadowBlur = rightTurnLit ? 16 : 0;
  meterCtx.fillText('▶', 970, 245);

  // -----------------------------------------------------------------------
  // 4. G-FORCE（旋回・加減速G）リアルタイムモニター（左側）
  // -----------------------------------------------------------------------
  meterCtx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
  meterCtx.lineWidth = 1.5;
  meterCtx.strokeRect(48, 290, 110, 110);
  meterCtx.beginPath();
  meterCtx.moveTo(48 + 55, 290);
  meterCtx.lineTo(48 + 55, 400);
  meterCtx.moveTo(48, 290 + 55);
  meterCtx.lineTo(158, 290 + 55);
  meterCtx.stroke();

  meterCtx.fillStyle = '#ffb830';
  meterCtx.font = '700 12px "Orbitron", sans-serif';
  meterCtx.fillText('G-METER', 103, 282);

  // ロール角・旋回に応じたGドット
  const gX = 103 - state.carRoll * 120;
  const gY = 345 - (speedKmh > 80 ? 8 : -4);
  meterCtx.fillStyle = '#ff2a55';
  meterCtx.shadowColor = '#ff2a55';
  meterCtx.shadowBlur = 10;
  meterCtx.beginPath();
  meterCtx.arc(gX, gY, 6, 0, Math.PI * 2);
  meterCtx.fill();

  // -----------------------------------------------------------------------
  // 5. デジタル計器群（WATER TEMP / FUEL / BATTERY）
  // -----------------------------------------------------------------------
  // WATER TEMP
  meterCtx.textAlign = 'left';
  meterCtx.font = '700 16px "Orbitron", sans-serif';
  meterCtx.fillStyle = '#00e5ff';
  meterCtx.shadowBlur = 4;
  meterCtx.fillText('WATER TEMP', 180, 310);
  meterCtx.fillStyle = 'rgba(0, 229, 255, 0.25)';
  meterCtx.fillRect(180, 318, 140, 16);
  meterCtx.fillStyle = '#05ffa1';
  meterCtx.fillRect(180, 318, 95, 16); // 適正85℃
  meterCtx.fillStyle = '#ffffff';
  meterCtx.font = '700 13px "Orbitron", sans-serif';
  meterCtx.fillText('85 ℃', 330, 332);

  // FUEL LEVEL
  meterCtx.fillStyle = '#00e5ff';
  meterCtx.fillText('FUEL LEVEL', 180, 362);
  meterCtx.fillStyle = 'rgba(0, 229, 255, 0.25)';
  meterCtx.fillRect(180, 370, 140, 16);
  meterCtx.fillStyle = '#ffb830';
  meterCtx.fillRect(180, 370, 105, 16); // 残量75%
  meterCtx.fillStyle = '#ffffff';
  meterCtx.fillText('3/4', 330, 384);

  // BATTERY VOLT
  meterCtx.fillStyle = '#00e5ff';
  meterCtx.fillText('BATTERY', 180, 414);
  meterCtx.fillStyle = '#05ffa1';
  meterCtx.fillText('14.4 V', 280, 414);

  // -----------------------------------------------------------------------
  // 6. 4速ATシフトインジケーター＆TURBOブースト＆CRUISE
  // -----------------------------------------------------------------------
  const isBoost = speedKmh > 75;
  meterCtx.fillStyle = isBoost ? '#05ffa1' : 'rgba(5, 255, 161, 0.2)';
  meterCtx.shadowColor = isBoost ? '#05ffa1' : 'transparent';
  meterCtx.shadowBlur = isBoost ? 10 : 0;
  meterCtx.fillRect(400, 300, 120, 36);
  meterCtx.fillStyle = '#060a14';
  meterCtx.font = '900 18px "Orbitron", sans-serif';
  meterCtx.textAlign = 'center';
  meterCtx.fillText('TURBO', 460, 325);

  // [CRUISE]
  meterCtx.fillStyle = '#ff8811';
  meterCtx.shadowColor = '#ff8811';
  meterCtx.fillRect(535, 300, 120, 36);
  meterCtx.fillStyle = '#060a14';
  meterCtx.fillText('CRUISE', 595, 325);

  // [AT セレクター]
  const gears = ['P', 'R', 'N', 'D', '3', '2'];
  for (let g = 0; g < gears.length; g++) {
    const isD = gears[g] === 'D';
    const gx = 400 + g * 42;
    meterCtx.fillStyle = isD ? '#05ffa1' : 'rgba(255, 255, 255, 0.15)';
    meterCtx.shadowColor = isD ? '#05ffa1' : 'transparent';
    meterCtx.shadowBlur = isD ? 12 : 0;
    meterCtx.fillRect(gx, 350, 36, 36);
    meterCtx.fillStyle = isD ? '#060a14' : 'rgba(255, 255, 255, 0.6)';
    meterCtx.font = '900 18px "Orbitron", sans-serif';
    meterCtx.fillText(gears[g], gx + 18, 375);
  }

  // -----------------------------------------------------------------------
  // 8. フッター（トリップメーター＆デジタル時計）
  // -----------------------------------------------------------------------
  meterCtx.textAlign = 'left';
  meterCtx.font = '900 20px "Orbitron", monospace';
  meterCtx.fillStyle = '#ffffff';
  meterCtx.shadowColor = '#00e5ff';
  meterCtx.shadowBlur = 6;
  const tripKm = (1989.1 + (state.lapDistance * 0.001)).toFixed(1);
  meterCtx.fillText(`TRIP ${tripKm} km`, 48, 460);

  meterCtx.textAlign = 'right';
  meterCtx.fillStyle = '#05ffa1';
  meterCtx.fillText('TOKYO HIGHWAY // TWIN-CAM 24', 970, 460);

  meterTexture.needsUpdate = true;
}

// =========================================================================
// コックピットの3Dメッシュ構築
// =========================================================================
export function buildCockpit(rendererRef) {
  // 1. レンダーターゲット＆後方リアカメラ初期化（超高精細 1024x256 水平広角アスペクト4:1）
  mirrorRenderTarget = new THREE.WebGLRenderTarget(1024, 256, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    generateMipmaps: false
  });

  rearCamera = new THREE.PerspectiveCamera(65, 1024 / 256, 0.4, 450);

  rearMirrorMaterial = new THREE.MeshBasicMaterial({
    map: mirrorRenderTarget.texture,
    toneMapped: false
  });

  const vfdMat = initVfdMeter();
  const crtMat = initCrtMultivision();

  // -----------------------------------------------------------------------
  // A. ダッシュボード（インパネ）上面
  // -----------------------------------------------------------------------
  dashGroup = new THREE.Group();

  const dashBaseGeo = new THREE.BoxGeometry(2.52, 0.24, 0.64);
  const dashBaseMesh = new THREE.Mesh(dashBaseGeo, cockpitMats.dashDark);
  dashBaseMesh.position.set(0, -0.35, -1.05);
  dashBaseMesh.rotation.x = 0.09;
  dashGroup.add(dashBaseMesh);

  const trimGeo = new THREE.BoxGeometry(2.54, 0.025, 0.05);
  const trimMesh = new THREE.Mesh(trimGeo, cockpitMats.dashTrim);
  trimMesh.position.set(0, -0.225, -0.72);
  dashGroup.add(trimMesh);

  // ダッシュ表皮の段差と助手席グローブボックスで幅方向にも厚みを作る。
  const dashLipGeo = new THREE.BoxGeometry(2.46, 0.055, 0.12);
  const dashLipMesh = new THREE.Mesh(dashLipGeo, cockpitMats.dashTrim);
  dashLipMesh.position.set(0, -0.235, -0.68);
  dashGroup.add(dashLipMesh);

  const gloveBoxGeo = new THREE.BoxGeometry(0.72, 0.13, 0.035);
  const gloveBoxMesh = new THREE.Mesh(gloveBoxGeo, cockpitMats.dashTrim);
  gloveBoxMesh.position.set(-0.68, -0.44, -0.625);
  dashGroup.add(gloveBoxMesh);
  const gloveHandleGeo = new THREE.BoxGeometry(0.18, 0.012, 0.018);
  const gloveHandleMesh = new THREE.Mesh(gloveHandleGeo, cockpitMats.chromeBezel);
  gloveHandleMesh.position.set(-0.68, -0.425, -0.60);
  dashGroup.add(gloveHandleMesh);

  // 助手席側（左側）のローダウン（外の風景を見やすくするため一段低くフラット化）
  const passShelfGeo = new THREE.BoxGeometry(1.0, 0.04, 0.35);
  const passShelfMesh = new THREE.Mesh(passShelfGeo, cockpitMats.dashDark);
  passShelfMesh.position.set(-0.62, -0.29, -0.82);
  dashGroup.add(passShelfMesh);

  const passAmbientGeo = new THREE.BoxGeometry(0.85, 0.008, 0.015);
  const passAmbientMesh = new THREE.Mesh(passAmbientGeo, cockpitMats.accentGlowAmber);
  passAmbientMesh.position.set(-0.62, -0.26, -0.67);
  dashGroup.add(passAmbientMesh);

  cockpitInner.add(dashGroup);

  // -----------------------------------------------------------------------
  // B. 80s センター3連追加アナログメーター（BOOST / OIL PRESS / OIL TEMP）
  // -----------------------------------------------------------------------
  tripleMeterGroup = new THREE.Group();
  tripleMeterGroup.position.set(-0.55, -0.28, -0.74);
  tripleMeterGroup.rotation.x = -0.15; // ドライバーに向かって自然にスラント

  // 3連ポッドハウジング
  const podGeo = new THREE.BoxGeometry(0.48, 0.14, 0.13);
  const podMesh = new THREE.Mesh(podGeo, cockpitMats.dashDark);
  tripleMeterGroup.add(podMesh);
  const podFootGeo = new THREE.BoxGeometry(0.44, 0.07, 0.14);
  const podFootMesh = new THREE.Mesh(podFootGeo, cockpitMats.dashTrim);
  podFootMesh.position.set(0, -0.095, -0.02);
  tripleMeterGroup.add(podFootMesh);

  // 3連メーターの文字盤テクスチャ
  const boostTex = createGaugeDialTexture('BOOST', -1.0, 1.5, 'bar', { redZone: true });
  const oilPressTex = createGaugeDialTexture('OIL PRESS', 0, 8, 'kg/cm²');
  const oilTempTex = createGaugeDialTexture('OIL TEMP', 50, 150, '℃', { redZone: true });

  const gaugeGeo = new THREE.CircleGeometry(0.045, 24);
  const bezelGeo = new THREE.TorusGeometry(0.046, 0.004, 8, 24);
  const needleGeo = new THREE.BoxGeometry(0.003, 0.038, 0.002);
  needleGeo.translate(0, 0.015, 0); // 回転軸を根元に設定

  // 1. BOOST メーター（左）
  const boostMesh = new THREE.Mesh(gaugeGeo, new THREE.MeshBasicMaterial({ map: boostTex }));
  boostMesh.position.set(-0.115, 0, 0.073);
  const bezelB = new THREE.Mesh(bezelGeo, cockpitMats.chromeBezel);
  bezelB.position.set(-0.115, 0, 0.075);
  needleBoost = new THREE.Mesh(needleGeo, cockpitMats.needleOrange);
  needleBoost.position.set(-0.115, 0, 0.078);
  tripleMeterGroup.add(boostMesh, bezelB, needleBoost);

  // 2. OIL PRESS メーター（中央）
  const pressMesh = new THREE.Mesh(gaugeGeo, new THREE.MeshBasicMaterial({ map: oilPressTex }));
  pressMesh.position.set(0, 0, 0.073);
  const bezelP = new THREE.Mesh(bezelGeo, cockpitMats.chromeBezel);
  bezelP.position.set(0, 0, 0.075);
  needleOilPress = new THREE.Mesh(needleGeo, cockpitMats.needleOrange);
  needleOilPress.position.set(0, 0, 0.078);
  tripleMeterGroup.add(pressMesh, bezelP, needleOilPress);

  // 3. OIL TEMP メーター（右）
  const tempMesh = new THREE.Mesh(gaugeGeo, new THREE.MeshBasicMaterial({ map: oilTempTex }));
  tempMesh.position.set(0.115, 0, 0.073);
  const bezelT = new THREE.Mesh(bezelGeo, cockpitMats.chromeBezel);
  bezelT.position.set(0.115, 0, 0.075);
  needleOilTemp = new THREE.Mesh(needleGeo, cockpitMats.needleOrange);
  needleOilTemp.position.set(0.115, 0, 0.078);
  tripleMeterGroup.add(tempMesh, bezelT, needleOilTemp);

  cockpitInner.add(tripleMeterGroup);

  // -----------------------------------------------------------------------
  // C. 運転席メータークラスター（1024x512 VFDデジパネ）
  // -----------------------------------------------------------------------
  clusterGroup = new THREE.Group();
  clusterGroup.position.set(0.36, -0.22, -0.78);

  const hoodShape = new THREE.BoxGeometry(0.72, 0.34, 0.34);
  const hoodMesh = new THREE.Mesh(hoodShape, cockpitMats.dashDark);
  hoodMesh.rotation.x = 0.08;
  clusterGroup.add(hoodMesh);

  const hoodEdgeGeo = new THREE.BoxGeometry(0.74, 0.02, 0.035);
  const hoodEdgeMesh = new THREE.Mesh(hoodEdgeGeo, cockpitMats.dashTrim);
  hoodEdgeMesh.position.set(0, 0.16, 0.15);
  clusterGroup.add(hoodEdgeMesh);

  // ダッシュボードに固定された計器ベゼル。画面をフードへ沈めて縁を残す。
  const meterBezelGeo = new THREE.BoxGeometry(0.62, 0.31, 0.035);
  const meterBezelMesh = new THREE.Mesh(meterBezelGeo, cockpitMats.dashTrim);
  meterBezelMesh.position.set(0, 0, 0.198); // フード上端（回転で前へ出る）より手前
  clusterGroup.add(meterBezelMesh);

  const vfdScreenGeo = new THREE.PlaneGeometry(0.54, 0.27);
  const vfdScreenMesh = new THREE.Mesh(vfdScreenGeo, vfdMat);
  vfdScreenMesh.position.set(0, 0, 0.222); // フードの上面に速度表示の上端が隠れないよう最前面へ
  clusterGroup.add(vfdScreenMesh);

  cockpitInner.add(clusterGroup);

  // -----------------------------------------------------------------------
  // D. センターコンソール（CRTマルチビジョン＆カセットデッキ＆エアコン）
  // -----------------------------------------------------------------------
  centerConsoleGroup = new THREE.Group();
  centerConsoleGroup.position.set(0.0, -0.36, -0.90);
  centerConsoleGroup.rotation.x = -0.10; // 上端を奥へ寝かせて運転者へ向ける

  const consoleShape = new THREE.Shape();
  consoleShape.moveTo(-0.23, 0.23);
  consoleShape.lineTo(0.23, 0.23);
  consoleShape.lineTo(0.19, -0.31);
  consoleShape.lineTo(0.12, -0.46);
  consoleShape.lineTo(-0.12, -0.46);
  consoleShape.lineTo(-0.19, -0.31);
  consoleShape.closePath();
  const consoleBaseGeo = new THREE.ExtrudeGeometry(consoleShape, {
    depth: 0.44,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.012,
    bevelThickness: 0.018
  });
  consoleBaseGeo.translate(0, 0, -0.22);
  const consoleBaseMesh = new THREE.Mesh(consoleBaseGeo, cockpitMats.dashDark);
  centerConsoleGroup.add(consoleBaseMesh);

  const consoleSeamGeo = new THREE.BoxGeometry(0.44, 0.018, 0.025);
  const consoleSeamMesh = new THREE.Mesh(consoleSeamGeo, cockpitMats.dashTrim);
  consoleSeamMesh.position.set(0, -0.31, 0.214);
  centerConsoleGroup.add(consoleSeamMesh);

  // CRTやカセットを本体前面に固定する一体型センターフェイス
  const consoleFaceGeo = new THREE.BoxGeometry(0.43, 0.43, 0.024);
  const consoleFaceMesh = new THREE.Mesh(consoleFaceGeo, cockpitMats.dashTrim);
  consoleFaceMesh.position.set(0, 0, 0.225);
  centerConsoleGroup.add(consoleFaceMesh);

  // 80s ブラウン管 CRTマルチビジョン（ナビ＆コースマップ）
  const crtFrameGeo = new THREE.BoxGeometry(0.24, 0.17, 0.035);
  const crtFrameMesh = new THREE.Mesh(crtFrameGeo, cockpitMats.dashTrim);
  crtFrameMesh.position.set(0, 0.105, 0.235);
  const crtScreenGeo = new THREE.PlaneGeometry(0.21, 0.14);
  const crtScreenMesh = new THREE.Mesh(crtScreenGeo, crtMat);
  crtScreenMesh.position.set(0, 0.105, 0.254); // CRTガラスを厚いベゼルの前面に置く
  centerConsoleGroup.add(crtFrameMesh, crtScreenMesh);

  // カセットテープデッキ
  const cassetteSlotGeo = new THREE.BoxGeometry(0.34, 0.075, 0.028);
  const cassetteSlotMesh = new THREE.Mesh(cassetteSlotGeo, cockpitMats.cassetteBody);
  cassetteSlotMesh.position.set(0, -0.025, 0.245);
  centerConsoleGroup.add(cassetteSlotMesh);

  const gearGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.005, 12);
  gearGeo.rotateX(Math.PI / 2);
  cassetteGearL = new THREE.Mesh(gearGeo, cockpitMats.dashTrim);
  cassetteGearL.position.set(-0.055, -0.025, 0.263);
  cassetteGearR = new THREE.Mesh(gearGeo, cockpitMats.dashTrim);
  cassetteGearR.position.set(0.055, -0.025, 0.263);
  centerConsoleGroup.add(cassetteGearL, cassetteGearR);

  // ハザードボタン
  const hazardGeo = new THREE.BoxGeometry(0.035, 0.025, 0.015);
  const hazardMesh = new THREE.Mesh(hazardGeo, cockpitMats.accentGlowRed);
  hazardMesh.position.set(-0.16, 0.105, 0.25);
  centerConsoleGroup.add(hazardMesh);

  // カセット下のラジオ操作列。パネル面から独立して見えるノブと押しボタン。
  const radioButtonGeo = new THREE.BoxGeometry(0.035, 0.022, 0.018);
  for (let i = 0; i < 5; i++) {
    const button = new THREE.Mesh(radioButtonGeo, cockpitMats.chromeBezel);
    button.position.set(-0.10 + i * 0.05, -0.105, 0.246);
    centerConsoleGroup.add(button);
  }
  const tunerKnobGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.018, 16);
  tunerKnobGeo.rotateX(Math.PI / 2);
  const tunerKnobL = new THREE.Mesh(tunerKnobGeo, cockpitMats.chromeBezel);
  tunerKnobL.position.set(-0.17, -0.105, 0.245);
  const tunerKnobR = new THREE.Mesh(tunerKnobGeo, cockpitMats.chromeBezel);
  tunerKnobR.position.set(0.17, -0.105, 0.245);
  centerConsoleGroup.add(tunerKnobL, tunerKnobR);

  cockpitInner.add(centerConsoleGroup);

  // -----------------------------------------------------------------------
  // E. フロアシフトコンソール（4速ATセレクター＆サイドブレーキ）
  // -----------------------------------------------------------------------
  floorConsoleGroup = new THREE.Group();
  floorConsoleGroup.position.set(0.04, -0.72, -0.90);

  const tunnelGeo = new THREE.BoxGeometry(0.34, 0.22, 0.48);
  const tunnelMesh = new THREE.Mesh(tunnelGeo, cockpitMats.dashDark);
  floorConsoleGroup.add(tunnelMesh);

  // メッキシフトゲートプレート
  const gatePlateGeo = new THREE.BoxGeometry(0.12, 0.01, 0.18);
  const gatePlateMesh = new THREE.Mesh(gatePlateGeo, cockpitMats.chromeBezel);
  gatePlateMesh.position.set(-0.02, 0.082, 0);
  floorConsoleGroup.add(gatePlateMesh);

  // シフトレバー＆Tバーレザーノブ
  const shiftShaftGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8);
  const shiftShaftMesh = new THREE.Mesh(shiftShaftGeo, cockpitMats.chromeBezel);
  shiftShaftMesh.position.set(-0.02, 0.12, 0);
  const shiftKnobGeo = new THREE.BoxGeometry(0.045, 0.025, 0.06);
  const shiftKnobMesh = new THREE.Mesh(shiftKnobGeo, cockpitMats.steeringLeather);
  shiftKnobMesh.position.set(-0.02, 0.165, 0);
  floorConsoleGroup.add(shiftShaftMesh, shiftKnobMesh);

  // サイドブレーキレバー
  const eBrakeGeo = new THREE.CylinderGeometry(0.009, 0.01, 0.18, 8);
  eBrakeGeo.rotateX(0.4);
  const eBrakeMesh = new THREE.Mesh(eBrakeGeo, cockpitMats.steeringLeather);
  eBrakeMesh.position.set(0.08, 0.11, -0.04);
  floorConsoleGroup.add(eBrakeMesh);

  // シガーライター（夜間にリング状にアンバー発光）
  const lighterRingGeo = new THREE.RingGeometry(0.008, 0.014, 16);
  const lighterMesh = new THREE.Mesh(lighterRingGeo, cockpitMats.accentGlowAmber);
  lighterMesh.position.set(0.06, 0.085, 0.12);
  lighterMesh.rotation.x = -Math.PI / 2;
  floorConsoleGroup.add(lighterMesh);

  cockpitInner.add(floorConsoleGroup);

  // -----------------------------------------------------------------------
  // F. 3本スポーク・スポーツステアリング & コラムレバー
  // -----------------------------------------------------------------------
  steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.43, -0.43, -0.68);
  steeringWheel.rotation.x = -0.32;

  const rimGeo = new THREE.TorusGeometry(0.19, 0.016, 12, 36);
  const rimMesh = new THREE.Mesh(rimGeo, cockpitMats.steeringLeather);
  steeringWheel.add(rimMesh);

  const padGeo = new THREE.BoxGeometry(0.1, 0.09, 0.03);
  const padMesh = new THREE.Mesh(padGeo, cockpitMats.hornPad);
  padMesh.position.set(0, 0, 0.01);
  steeringWheel.add(padMesh);

  const emblemGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.01, 16);
  emblemGeo.rotateX(Math.PI / 2);
  const emblemMesh = new THREE.Mesh(emblemGeo, cockpitMats.emblemGold);
  emblemMesh.position.set(0, 0, 0.026);
  steeringWheel.add(emblemMesh);

  const spokeHGeo = new THREE.BoxGeometry(0.08, 0.025, 0.01);
  const spokeL = new THREE.Mesh(spokeHGeo, cockpitMats.dashTrim);
  spokeL.position.set(-0.1, 0, 0);
  const spokeR = new THREE.Mesh(spokeHGeo, cockpitMats.dashTrim);
  spokeR.position.set(0.1, 0, 0);
  const spokeVGeo = new THREE.BoxGeometry(0.028, 0.09, 0.01);
  const spokeB = new THREE.Mesh(spokeVGeo, cockpitMats.dashTrim);
  spokeB.position.set(0, -0.1, 0);
  steeringWheel.add(spokeL, spokeR, spokeB);

  const colGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.22, 16);
  colGeo.rotateX(Math.PI / 2);
  const colMesh = new THREE.Mesh(colGeo, cockpitMats.dashDark);
  colMesh.position.set(0, 0, -0.11);
  steeringWheel.add(colMesh);

  // コラムから伸びるウインカーレバー（右側）
  const leverGeo = new THREE.CylinderGeometry(0.005, 0.006, 0.12, 8);
  leverGeo.rotateZ(Math.PI / 2.5);
  const turnLever = new THREE.Mesh(leverGeo, cockpitMats.dashTrim);
  turnLever.position.set(0.12, 0.02, -0.06);
  steeringWheel.add(turnLever);

  // コラムから伸びるワイパーレバー（左側）
  const wiperLever = new THREE.Mesh(leverGeo, cockpitMats.dashTrim);
  wiperLever.rotation.z = Math.PI;
  wiperLever.position.set(-0.12, 0.02, -0.06);
  steeringWheel.add(wiperLever);

  cockpitInner.add(steeringWheel);

  // -----------------------------------------------------------------------
  // G. フロントガラス・雨天連動ワイパー・Aピラー・ドアトリム
  // -----------------------------------------------------------------------
  const headerGeo = new THREE.BoxGeometry(2.4, 0.12, 0.35);
  headerMesh = new THREE.Mesh(headerGeo, cockpitMats.pillarMat);
  headerMesh.position.set(0, 0.52, -0.78);
  headerMesh.rotation.x = -0.12;
  cockpitInner.add(headerMesh);

  const pillarGeoL = new THREE.BoxGeometry(0.075, 1.25, 0.1);
  leftPillarMesh = new THREE.Mesh(pillarGeoL, cockpitMats.pillarMat);
  leftPillarMesh.position.set(-0.96, 0.05, -0.82);
  leftPillarMesh.rotation.z = -0.36;
  leftPillarMesh.rotation.y = 0.22;
  cockpitInner.add(leftPillarMesh);

  const pillarGeoR = new THREE.BoxGeometry(0.075, 1.25, 0.1);
  rightPillarMesh = new THREE.Mesh(pillarGeoR, cockpitMats.pillarMat);
  rightPillarMesh.position.set(0.96, 0.05, -0.82);
  rightPillarMesh.rotation.z = 0.36;
  rightPillarMesh.rotation.y = -0.22;
  cockpitInner.add(rightPillarMesh);

  const wsGeo = new THREE.PlaneGeometry(2.1, 0.95);
  wsMesh = new THREE.Mesh(wsGeo, cockpitMats.windshieldTint);
  wsMesh.position.set(0, 0.08, -0.88);
  cockpitInner.add(wsMesh);

  const doorGeo = new THREE.BoxGeometry(0.12, 0.55, 0.85);
  leftDoorTrim = new THREE.Mesh(doorGeo, cockpitMats.doorFabric);
  leftDoorTrim.position.set(-1.12, -0.28, -0.55);
  cockpitInner.add(leftDoorTrim);

  rightDoorTrim = new THREE.Mesh(doorGeo, cockpitMats.doorFabric);
  rightDoorTrim.position.set(1.12, -0.28, -0.55);
  cockpitInner.add(rightDoorTrim);

  // フロントワイパー（運転席側＆助手席側）
  const wiperArmGeo = new THREE.CylinderGeometry(0.005, 0.006, 0.28, 8);
  const wiperBladeGeo = new THREE.BoxGeometry(0.012, 0.32, 0.008);

  wiperArmDriver = new THREE.Group();
  wiperArmDriver.position.set(0.24, -0.34, -0.84);
  const armMeshD = new THREE.Mesh(wiperArmGeo, cockpitMats.wiperSteel);
  armMeshD.position.set(0, 0.12, 0);
  armMeshD.rotation.z = -0.65;
  wiperBladeDriver = new THREE.Mesh(wiperBladeGeo, cockpitMats.wiperSteel);
  wiperBladeDriver.position.set(0.08, 0.14, 0.005);
  wiperBladeDriver.rotation.z = -0.65;
  wiperArmDriver.add(armMeshD, wiperBladeDriver);
  cockpitInner.add(wiperArmDriver);

  wiperArmPass = new THREE.Group();
  wiperArmPass.position.set(-0.28, -0.34, -0.84);
  const armMeshP = new THREE.Mesh(wiperArmGeo, cockpitMats.wiperSteel);
  armMeshP.position.set(0, 0.12, 0);
  armMeshP.rotation.z = -0.65;
  wiperBladePass = new THREE.Mesh(wiperBladeGeo, cockpitMats.wiperSteel);
  wiperBladePass.position.set(0.08, 0.14, 0.005);
  wiperBladePass.rotation.z = -0.65;
  wiperArmPass.add(armMeshP, wiperBladePass);
  cockpitInner.add(wiperArmPass);

  // -----------------------------------------------------------------------
  // H. バックミラー（ルームミラー）
  // -----------------------------------------------------------------------
  rearviewMirrorGroup = new THREE.Group();
  rearviewMirrorGroup.position.set(0.08, 0.34, -0.72);
  rearviewMirrorGroup.rotation.x = 0.08;

  const stemGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8);
  const stemMesh = new THREE.Mesh(stemGeo, cockpitMats.dashTrim);
  stemMesh.position.set(0, 0.06, -0.02);
  stemMesh.rotation.x = 0.45;
  rearviewMirrorGroup.add(stemMesh);

  const mirrorCaseGeo = new THREE.BoxGeometry(0.34, 0.09, 0.022);
  const mirrorCaseMesh = new THREE.Mesh(mirrorCaseGeo, cockpitMats.mirrorCase);
  rearviewMirrorGroup.add(mirrorCaseMesh);

  const leverTabGeo = new THREE.BoxGeometry(0.035, 0.016, 0.02);
  const leverTabMesh = new THREE.Mesh(leverTabGeo, cockpitMats.dashTrim);
  leverTabMesh.position.set(0, -0.052, 0);
  rearviewMirrorGroup.add(leverTabMesh);

  // 鏡面反射メッシュ（中央後方 U: 0.33 〜 0.67 をサンプリング）
  const mirrorGlassGeo = new THREE.PlaneGeometry(0.32, 0.076);
  setMirrorUVs(mirrorGlassGeo, 0.33, 0.67, 0.12, 0.88);
  const mirrorGlassMesh = new THREE.Mesh(mirrorGlassGeo, rearMirrorMaterial);
  mirrorGlassMesh.position.set(0, 0, 0.012);
  rearviewMirrorGroup.add(mirrorGlassMesh);

  cockpitInner.add(rearviewMirrorGroup);

  // -----------------------------------------------------------------------
  // I. 左サイドミラー（助手席側ドアミラー）
  // -----------------------------------------------------------------------
  leftMirrorGroup = new THREE.Group();
  leftMirrorGroup.position.set(-0.84, -0.16, -0.92);
  leftMirrorGroup.rotation.y = 0.38;
  leftMirrorGroup.rotation.x = -0.04;

  const leftStemGeo = new THREE.BoxGeometry(0.09, 0.022, 0.035);
  const leftStemMesh = new THREE.Mesh(leftStemGeo, cockpitMats.mirrorCase);
  leftStemMesh.position.set(0.04, -0.02, 0);
  leftMirrorGroup.add(leftStemMesh);

  const leftHousingGeo = new THREE.BoxGeometry(0.18, 0.11, 0.05);
  const leftHousingMesh = new THREE.Mesh(leftHousingGeo, cockpitMats.mirrorCase);
  leftMirrorGroup.add(leftHousingMesh);

  const leftGlassGeo = new THREE.PlaneGeometry(0.16, 0.092);
  setMirrorUVs(leftGlassGeo, 0.64, 0.97, 0.12, 0.88);
  const leftGlassMesh = new THREE.Mesh(leftGlassGeo, rearMirrorMaterial);
  leftGlassMesh.position.set(0, 0, 0.026);
  leftMirrorGroup.add(leftGlassMesh);

  cockpitInner.add(leftMirrorGroup);

  // -----------------------------------------------------------------------
  // J. 右サイドミラー（運転席側ドアミラー）
  // -----------------------------------------------------------------------
  rightMirrorGroup = new THREE.Group();
  rightMirrorGroup.position.set(0.84, -0.16, -0.92);
  rightMirrorGroup.rotation.y = -0.38;
  rightMirrorGroup.rotation.x = -0.04;

  const rightStemGeo = new THREE.BoxGeometry(0.09, 0.022, 0.035);
  const rightStemMesh = new THREE.Mesh(rightStemGeo, cockpitMats.mirrorCase);
  rightStemMesh.position.set(-0.04, -0.02, 0);
  rightMirrorGroup.add(rightStemMesh);

  const rightHousingGeo = new THREE.BoxGeometry(0.18, 0.11, 0.05);
  const rightHousingMesh = new THREE.Mesh(rightHousingGeo, cockpitMats.mirrorCase);
  rightMirrorGroup.add(rightHousingMesh);

  const rightGlassGeo = new THREE.PlaneGeometry(0.16, 0.092);
  setMirrorUVs(rightGlassGeo, 0.03, 0.36, 0.12, 0.88);
  const rightGlassMesh = new THREE.Mesh(rightGlassGeo, rearMirrorMaterial);
  rightGlassMesh.position.set(0, 0, 0.026);
  rightMirrorGroup.add(rightGlassMesh);

  cockpitInner.add(rightMirrorGroup);

  // 初期メーター描画
  updateVfdMeter(CONFIG.DEFAULT_SPEED, 0, 0);
  updateCrtMultivision(0, 0);
}

// =========================================================================
// アスペクト比・画面幅に応じた動的アダプティブ・レイアウト補正
// 各パーツを「画面上の位置（NDC: -1〜+1）」で指定し、カメラ画角から逆算して配置する。
// HTML UI（上部ヘッダー＆トースト帯／下部メニューバー）と重ならない安全帯にミラー・計器を収める。
// =========================================================================

// main.js のコックピット画角（横画面66°／縦画面78°）と同期
export function getCockpitFov(aspect) {
  return aspect >= 1.0 ? 66 : 78;
}

// 画面座標（nx, ny）・奥行き z（カメラ前方は負）に配置
function placeOnScreen(obj, nx, ny, z, scale, tanV, aspect) {
  const halfH = -z * tanV;
  obj.position.set(nx * halfH * aspect, ny * halfH, z);
  obj.scale.set(scale, scale, scale);
}

// 画面上で狙った横幅（NDC単位）になる倍率
function scaleForWidth(worldW, targetNdcW, z, tanV, aspect) {
  return (targetNdcW * -z * tanV * aspect) / worldW;
}

// カメラ（原点）へ鏡面を向けるヨー角
function faceEyeYaw(obj, strength = 0.85) {
  obj.rotation.y = Math.atan2(-obj.position.x, -obj.position.z) * strength;
}

// HTML HUDの占有帯（上部ヘッダー下端・下部メニューバー上端）を実測してNDCで返す
const hudBand = { top: 0.78, bottom: -0.80, heightPx: 720 };
let layoutDirty = true;
export function markCockpitLayoutDirty() { layoutDirty = true; }

function measureHudBand() {
  const H = window.innerHeight || 720;
  hudBand.heightPx = H;
  const header = document.querySelector('#hud-layer header');
  const hud = document.getElementById('hud-layer');
  const tabBar = document.querySelector('#mobile-top-ui > div');
  if (header) {
    const r = header.getBoundingClientRect();
    if (r.height > 0) hudBand.top = 1 - (2 * r.bottom) / H;
  }
  if (tabBar && hud) {
    const padB = parseFloat(getComputedStyle(hud).paddingBottom) || 12;
    const navH = tabBar.getBoundingClientRect().height || 56;
    hudBand.bottom = -1 + (2 * (navH + padB)) / H;
  }
  // 極端な値の保険
  hudBand.top = Math.min(0.92, Math.max(0.35, hudBand.top));
  hudBand.bottom = Math.max(-0.92, Math.min(-0.45, hudBand.bottom));
}

if (typeof window !== 'undefined') {
  window.addEventListener('resize', markCockpitLayoutDirty);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(markCockpitLayoutDirty);
    window.addEventListener('DOMContentLoaded', () => {
      const header = document.querySelector('#hud-layer header');
      const tabBar = document.querySelector('#mobile-top-ui > div');
      if (header) ro.observe(header);
      if (tabBar) ro.observe(tabBar);
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(markCockpitLayoutDirty);
}

export function updateCockpitLayout(aspect) {
  if (!leftMirrorGroup || !rightMirrorGroup || !clusterGroup || !steeringWheel) return;
  measureHudBand();
  layoutDirty = false;

  const tanV = Math.tan(THREE.MathUtils.degToRad(getCockpitFov(aspect) / 2));
  const portrait = aspect < 1.0;
  const gap = 0.035;

  // ルートは常に等倍・原点（縦画面でルーフが画面中央へ降りてくる問題の根絶）
  cockpitGroup.scale.set(1, 1, 1);
  cockpitGroup.position.set(0, 0, 0);
  if (dashGroup) dashGroup.position.set(0, 0, 0);

  // NDCでの高さ（ワールド高さ h・奥行き z・倍率 s）
  const ndcH = (h, z, sc) => (h * sc) / (-z * tanV);

  // ---- 1. ルームミラー：HUDヘッダーの直下 ----
  const rmZ = -0.72;
  let rmScale = scaleForWidth(0.34, portrait ? 0.80 : 0.40, rmZ, tanV, aspect);
  rmScale = Math.min(rmScale, (0.20 * -rmZ * tanV) / 0.10); // 高さはNDC0.2まで
  const rmH = ndcH(0.10, rmZ, rmScale);
  const rmY = hudBand.top - gap - rmH / 2;
  placeOnScreen(rearviewMirrorGroup, portrait ? 0.0 : 0.06, rmY, rmZ, rmScale, tanV, aspect);
  // トーストはミラーの下へ退避（CSS変数でピクセル指定）
  const mirrorBottomPx = ((1 - (rmY - rmH / 2)) / 2) * hudBand.heightPx;
  document.documentElement.style.setProperty('--cockpit-toast-top', `${Math.round(mirrorBottomPx + 10)}px`);

  // ---- 2. 左右ドアミラー：水平線付近の左右端 ----
  const smZ = -0.92;
  const sideScale = scaleForWidth(0.18, portrait ? 0.40 : 0.19, smZ, tanV, aspect);
  const smX = portrait ? 0.74 : 0.80;
  placeOnScreen(leftMirrorGroup, -smX, -0.12, smZ, sideScale, tanV, aspect);
  placeOnScreen(rightMirrorGroup, smX, -0.12, smZ, sideScale, tanV, aspect);

  // ---- 3. 下部計器帯：下部メニューバーの上端〜水平線下 ----
  const bandBottom = hudBand.bottom + gap;
  const bandTop = -0.24;
  const bandH = Math.max(0.2, bandTop - bandBottom);

  // ダッシュ前面（z≈-0.73）より手前に置いて、計器がダッシュに埋もれないようにする
  const clZ = -0.60;
  let clScale = scaleForWidth(0.62, portrait ? 0.98 : 0.44, clZ, tanV, aspect);
  clScale = Math.min(clScale, (bandH * -clZ * tanV) / 0.34);
  const clH = ndcH(0.34, clZ, clScale);
  const clY = bandBottom + clH / 2 + Math.max(0, bandH - clH) * 0.35;
  placeOnScreen(clusterGroup, portrait ? 0.36 : 0.38, clY, clZ, clScale, tanV, aspect);

  // ステアリング：リム上端がメーター下端に触れる位置まで下げ、計器を隠さない
  const swZ = -0.50;
  const swScale = portrait ? scaleForWidth(0.40, 0.90, swZ, tanV, aspect) : Math.min(0.92, clScale * 1.25);
  const swR = ndcH(0.19, swZ, swScale);
  placeOnScreen(steeringWheel, portrait ? 0.40 : 0.42, (clY - clH / 2) - swR * 1.08, swZ, swScale, tanV, aspect);

  if (centerConsoleGroup) {
    const ccZ = -0.64;
    let ccScale = scaleForWidth(0.43, portrait ? 0.62 : 0.30, ccZ, tanV, aspect);
    ccScale = Math.min(ccScale, (bandH * -ccZ * tanV) / 0.45);
    const ccH = ndcH(0.45, ccZ, ccScale);
    centerConsoleGroup.visible = true;
    placeOnScreen(centerConsoleGroup, portrait ? -0.56 : -0.14, bandBottom + ccH / 2 + Math.max(0, bandH - ccH) * 0.35, ccZ, ccScale, tanV, aspect);
  }
  if (floorConsoleGroup) {
    floorConsoleGroup.visible = !portrait;
    placeOnScreen(floorConsoleGroup, -0.10, -1.25, -0.90, 0.9, tanV, aspect);
  }
  if (tripleMeterGroup) {
    // 縦画面では3連メーターを省略して前方視界を優先
    tripleMeterGroup.visible = !portrait;
    const tmZ = -0.62;
    let tmScale = scaleForWidth(0.48, 0.36, tmZ, tanV, aspect);
    tmScale = Math.min(tmScale, (bandH * 0.6 * -tmZ * tanV) / 0.2);
    placeOnScreen(tripleMeterGroup, -0.58, Math.max(bandBottom + ndcH(0.2, tmZ, tmScale) / 2, -0.46), tmZ, tmScale, tanV, aspect);
  }

  // ---- 4. ピラー・ドアトリム・ワイパー ----
  if (portrait) {
    const halfW = 0.82 * tanV * aspect;
    if (leftPillarMesh) leftPillarMesh.position.x = -halfW * 1.04;
    if (rightPillarMesh) rightPillarMesh.position.x = halfW * 1.04;
    if (leftDoorTrim) leftDoorTrim.visible = false;
    if (rightDoorTrim) rightDoorTrim.visible = false;
    if (wiperArmDriver) wiperArmDriver.position.x = 0.12;
    if (wiperArmPass) wiperArmPass.position.x = -0.16;
  } else {
    if (leftPillarMesh) leftPillarMesh.position.x = -0.96;
    if (rightPillarMesh) rightPillarMesh.position.x = 0.96;
    if (leftDoorTrim) { leftDoorTrim.visible = true; leftDoorTrim.position.x = -1.12; }
    if (rightDoorTrim) { rightDoorTrim.visible = true; rightDoorTrim.position.x = 1.12; }
    if (wiperArmDriver) wiperArmDriver.position.x = 0.24;
    if (wiperArmPass) wiperArmPass.position.x = -0.28;
  }

  // ミラーをドライバーの目線へ正対させる
  faceEyeYaw(leftMirrorGroup);
  faceEyeYaw(rightMirrorGroup);
  faceEyeYaw(rearviewMirrorGroup, 0.5);
}

let lastRecordedAspect = 0;

// =========================================================================
// コックピットアニメーション＆挙動更新
// =========================================================================
export function updateCockpit(dt, elapsed, speedMps, aspect = 1.0) {
  if (state.cameraMode !== 'cockpit') {
    if (cockpitGroup.visible) cockpitGroup.visible = false;
    return;
  }

  // アスペクト比変化時またはコックピット再表示時に動的レイアウトを即座に適応
  if (layoutDirty || Math.abs(aspect - lastRecordedAspect) > 0.01 || !cockpitGroup.visible) {
    updateCockpitLayout(aspect);
    lastRecordedAspect = aspect;
  }

  if (!cockpitGroup.visible) cockpitGroup.visible = true;

  // 1. ステアリングホイールのリアルタイム連動（ロール＆車線変更旋回G）
  if (steeringWheel) {
    const targetSteerAngle = -state.carRoll * 1.8;
    steeringWheel.rotation.z += (targetSteerAngle - steeringWheel.rotation.z) * Math.min(1, dt * 8);
  }

  // 2. 走行状況に応じた動的スピード＆エンジン回転数＆ブースト圧（追越キックダウン・呼吸微動・ビート連動）
  const isOvertaking = state.laneIndex === 1; // ファストレーン追越中
  const baseSpeed = state.speedKmh || 120;
  // 追越中は +8〜12km/h キックダウン加速！ 通常巡航中も道路傾斜やアクセルにより ±1.8km/h リアルに呼吸
  const speedPulse = isOvertaking
    ? 10.0 + Math.sin(elapsed * 2.5) * 2.5 + state.beatEnergy * 1.5
    : Math.sin(elapsed * 1.2) * 1.6 + state.beatEnergy * 0.8;
  const currentDynamicSpeed = baseSpeed + speedPulse;

  // 動的エンジン回転数（追越時は5200〜6200rpmへ力強く跳ね上がり、巡航時は3200〜3600rpmで安定）
  const dynamicRpm = isOvertaking
    ? 5200 + (speedPulse / 12) * 900 + state.beatEnergy * 350 + Math.sin(elapsed * 14) * 60
    : 3200 + ((currentDynamicSpeed - 110) / 20) * 500 + state.beatEnergy * 250 + Math.sin(elapsed * 8) * 40;

  // 動的ブースト圧（追越加速時は正圧 +0.85〜+1.15 bar、通常時は負圧 -0.35〜+0.1 bar）
  const dynamicBoost = isOvertaking
    ? 0.85 + Math.sin(elapsed * 4.0) * 0.25 + state.beatEnergy * 0.15
    : -0.35 + Math.sin(elapsed * 1.5) * 0.15 + state.beatEnergy * 0.1;

  // 動的油圧（回転数連動で 3.6 〜 6.6 kg/cm²）
  const dynamicOilPress = 3.6 + (dynamicRpm / 6800) * 2.8 + Math.sin(elapsed * 6) * 0.1;

  // 3. 3連追加メーター（BOOST / OIL PRESS / OIL TEMP）の針リアルタイム連動
  if (needleBoost && needleOilPress && needleOilTemp) {
    // BOOST針: -1.0 〜 +1.5 bar (角度: -2.3 〜 +0.8 rad)
    const boostAngle = -2.3 + ((dynamicBoost + 1.0) / 2.5) * 3.1;
    needleBoost.rotation.z += (boostAngle - needleBoost.rotation.z) * Math.min(1, dt * 12);

    // OIL PRESS針: 2.5 〜 6.8 kg/cm²
    const pressAngle = -2.3 + (dynamicOilPress / 8.0) * 3.1;
    needleOilPress.rotation.z += (pressAngle - needleOilPress.rotation.z) * Math.min(1, dt * 7);

    // OIL TEMP針: 安定した 92℃ 〜 98℃
    const tempAngle = -2.3 + ((95 + Math.sin(elapsed * 0.5) * 3 - 50) / 100) * 3.1;
    needleOilTemp.rotation.z += (tempAngle - needleOilTemp.rotation.z) * Math.min(1, dt * 2);
  }

  // 4. カセットデッキのギアホイール回転アニメーション
  if (cassetteGearL && cassetteGearR) {
    const rotSpeed = state.isRadioOn ? dt * 4.2 : dt * 1.5;
    cassetteGearL.rotation.z += rotSpeed;
    cassetteGearR.rotation.z += rotSpeed;
  }

  // 5. フロントワイパーの雨天連動アニメーション
  const isRaining = state.weather === 'rain';
  if (wiperArmDriver && wiperArmPass) {
    if (isRaining) {
      const wiperPhase = Math.sin(elapsed * 4.2);
      const swingAngle = Math.max(-0.65, Math.min(0.65, wiperPhase * 0.85));
      wiperArmDriver.rotation.z = swingAngle;
      wiperArmPass.rotation.z = swingAngle;
    } else {
      wiperArmDriver.rotation.z += (-0.65 - wiperArmDriver.rotation.z) * Math.min(1, dt * 5.0);
      wiperArmPass.rotation.z += (-0.65 - wiperArmPass.rotation.z) * Math.min(1, dt * 5.0);
    }
  }

  // 6. 視点ドラッグ時のヘッドルック（首振り）カウンター移動＆路面振動
  if (cockpitInner) {
    cockpitInner.rotation.y = -state.orbitYaw * 0.65;
    cockpitInner.rotation.x = -state.orbitPitch * 0.55;
    const speedRatio = currentDynamicSpeed / 120;
    const roadShake = Math.sin(elapsed * 24) * 0.0018 * speedRatio;
    cockpitInner.position.y = roadShake;
  }

  // 7. デジタルVFDメーターの更新（約15FPSで描画負荷ゼロ）
  if (elapsed - lastMeterUpdate > 0.065) {
    updateVfdMeter(currentDynamicSpeed, state.beatEnergy, elapsed, dynamicRpm);
    lastMeterUpdate = elapsed;
  }

  // 8. CRTマルチビジョン（ナビ）の更新（約8FPSで十分）
  if (elapsed - lastCrtUpdate > 0.125) {
    const lapProgress = (state.lapDistance || 0) / CONFIG.LAP_DISTANCE;
    updateCrtMultivision(elapsed, lapProgress);
    lastCrtUpdate = elapsed;
  }
}

// =========================================================================
// ミラー用リアルタイム後方レンダリング（超軽量・1パスで3面ミラー一括更新）
// =========================================================================
export function renderCockpitMirrors(rendererRef, sceneRef) {
  if (state.cameraMode !== 'cockpit' || !mirrorRenderTarget || !rearCamera) return;

  // コックピット自身のパーツが後方カメラに写り込まないよう一時非表示
  cockpitGroup.visible = false;

  const playerZ = 5.2;
  const carY = 1.25;
  rearCamera.position.set(state.carX + 0.38, carY, playerZ + 0.2);

  rearCamera.rotation.set(
    -state.orbitPitch * 0.4,
    Math.PI - state.orbitYaw * 0.65,
    -state.carRoll
  );

  const prevRT = rendererRef.getRenderTarget();
  rendererRef.setRenderTarget(mirrorRenderTarget);
  rendererRef.render(sceneRef, rearCamera);
  rendererRef.setRenderTarget(prevRT);

  cockpitGroup.visible = true;
}
