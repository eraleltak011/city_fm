// 新宿主役②：ビルの角を回り込む曲面LEDビジョンの「3D三毛猫」
//   画面は西面（道路側）→ 角の曲面 → 南面（手前から近づく車に正対）へ一続き。
//   箱型の部屋を遠近法で描き、角の継ぎ目に座る猫が手前へ前足を伸ばしたり、
//   あくび・鳴き声・居眠りをしたりする。合間にサングラス猫のFM局CM（EQ連動）を挟む。
import * as THREE from 'three';
import { sharedMat, shinjukuShopMats, officeTowerMats, aviationBeaconMat, createSignTexture, mergeGeos, addBoxToGeoList } from '../../../materials.js';
import { isMobileDevice } from '../../../config.js';
import { addRoadLight } from '../../../roadGlow.js';

// 画面の論理解像度（描画はこの座標系。モバイルは実キャンバスを縮めて転送量を減らす）
const VW = 1024, VH = 512;
const BW = 18, BD = 18, BH = 31;        // ビル本体
const SCREEN_Y0 = 11.5, SCREEN_Y1 = 25; // 画面の下端・上端
const R = 4.4;                          // 角の曲面の半径
const OUT = 0.35;                       // 外壁からの張り出し

// 角を回り込む画面の中心線（x,z）。u=0 が西面の奥、u=1 が南面の端。
function screenPath(steps = 14) {
  const hx = -BW / 2 - OUT, hz = BD / 2 + OUT;
  const pts = [new THREE.Vector2(hx, -BD / 2 + 3.5), new THREE.Vector2(hx, hz - R)];
  for (let k = 1; k < steps; k++) {
    const a = Math.PI - (k / steps) * Math.PI / 2;
    pts.push(new THREE.Vector2(hx + R + Math.cos(a) * R, hz - R + Math.sin(a) * R));
  }
  pts.push(new THREE.Vector2(hx + R, hz), new THREE.Vector2(BW / 2 - 3.5, hz));
  return pts;
}

function pathLengths(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return acc;
}

// 中心線に沿った縦長の帯（画面本体）
function stripGeometry(pts, y0, y1) {
  const acc = pathLengths(pts);
  const total = acc[acc.length - 1];
  const pos = [], uv = [], idx = [];
  pts.forEach((p, i) => {
    pos.push(p.x, y0, p.y, p.x, y1, p.y);
    const u = acc[i] / total;
    uv.push(u, 0, u, 1);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, total };
}

// 画面の上下を縁取る庇（区間ごとの箱を並べて結合）
function addBezel(list, pts, y, h, depth) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const len = a.distanceTo(b) + 0.12;
    const geo = new THREE.BoxGeometry(len, h, depth);
    geo.rotateY(-Math.atan2(b.y - a.y, b.x - a.x));
    geo.translate((a.x + b.x) / 2, y, (a.y + b.y) / 2);
    list.push(geo);
  }
}

// LEDの粒感（明るい画素の間に暗い格子）。毎回の描画の最後に重ねる。
function createLedMask() {
  const c = document.createElement('canvas');
  c.width = VW; c.height = VH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  for (let x = 0; x < VW; x += 4) ctx.fillRect(x, 0, 1, VH);
  for (let y = 0; y < VH; y += 4) ctx.fillRect(0, y, VW, 1);
  return c;
}

export function buildVision(ctx) {
  const scale = isMobileDevice ? 0.625 : 1;
  const visionCanvas = document.createElement('canvas');
  visionCanvas.width = Math.round(VW * scale);
  visionCanvas.height = Math.round(VH * scale);
  const visionCtx = visionCanvas.getContext('2d');
  visionCtx.setTransform(scale, 0, 0, scale, 0, 0);
  const visionTex = new THREE.CanvasTexture(visionCanvas);
  visionTex.colorSpace = THREE.SRGBColorSpace;
  visionTex.anisotropy = 4;

  const visionBuilding = new THREE.Group();
  // ビル本体：低層は明るい店舗、上はオフィス（窓の細かい外壁で画面の大きさを際立たせる）
  const shops = new THREE.Mesh(new THREE.BoxGeometry(BW, 7, BD), shinjukuShopMats[1]);
  shops.position.y = 3.5;
  const base = new THREE.Mesh(new THREE.BoxGeometry(BW - 0.2, BH - 7, BD - 0.2), officeTowerMats[1 % officeTowerMats.length]);
  base.position.y = 7 + (BH - 7) / 2;
  visionBuilding.add(shops, base);

  const pts = screenPath();
  const { geometry } = stripGeometry(pts, SCREEN_Y0, SCREEN_Y1);
  const screen = new THREE.Mesh(geometry,
    new THREE.MeshBasicMaterial({ map: visionTex, side: THREE.DoubleSide, toneMapped: false }));
  visionBuilding.add(screen);

  // 画面の縁（黒い庇と、上下の細いネオンライン）
  const bezel = [], neon = [];
  addBezel(bezel, pts, SCREEN_Y1 + 0.35, 0.7, 1.1);
  addBezel(bezel, pts, SCREEN_Y0 - 0.35, 0.7, 1.1);
  addBezel(neon, pts.map(p => p.clone().multiplyScalar(1.03)), SCREEN_Y1 + 0.75, 0.12, 0.12);
  addBezel(neon, pts.map(p => p.clone().multiplyScalar(1.03)), SCREEN_Y0 - 0.75, 0.12, 0.12);
  // 屋上：局名サイン用の鉄骨とアンテナ
  const steel = [];
  for (const x of [-6, 0, 6]) addBoxToGeoList(steel, 0.2, 3.2, 0.2, x, BH + 1.6, BD / 2 - 1.5);
  addBoxToGeoList(steel, 13.5, 0.2, 0.2, 0, BH + 3.1, BD / 2 - 1.5);
  addBoxToGeoList(steel, 0.12, 7, 0.12, -4, BH + 3.5, -3);
  visionBuilding.add(new THREE.Mesh(mergeGeos(bezel), sharedMat.steel));
  visionBuilding.add(new THREE.Mesh(mergeGeos(neon), sharedMat.neonPink));
  visionBuilding.add(new THREE.Mesh(mergeGeos(steel), sharedMat.hvacBox));
  const roofSign = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.2), new THREE.MeshBasicMaterial({
    map: createSignTexture('CROSS VISION 89', '#0a0420', '#ffffff', '#00e5ff', false),
    side: THREE.DoubleSide, toneMapped: false }));
  roofSign.position.set(0, BH + 4.4, BD / 2 - 1.3);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), aviationBeaconMat);
  beacon.position.set(-4, BH + 7.2, -3);
  visionBuilding.add(roofSign, beacon);

  visionBuilding.position.set(18.6 + BW / 2, 0, -101);
  ctx.group.add(visionBuilding);
  // 画面の光を濡れた路面に映す（色は描画内容に合わせて毎回更新）
  const glow = new THREE.Color(0xffd9a8);
  addRoadLight(visionBuilding, -BW / 2, 18, 4, 0xffffff, { edge: true, strength: 1.2,
    colorFn: out => { out.copy(glow); return 1; } });
  return { visionCanvas, visionCtx, visionTex, visionBuilding, ledMask: createLedMask(), glow };
}

// ---------------------------------------------------------------------------
// 描画
// ---------------------------------------------------------------------------
const CORNER_X = VW / 2;   // 角の継ぎ目（画面の折れ目）
const BACK = { x0: 352, x1: 672, y0: 88, y1: 362 }; // 部屋の奥の壁
const CYCLE = 26;          // 演出1巡の秒数

function phaseAt(t) {
  const c = t % CYCLE;
  if (c < 7) return ['idle', c / 7];
  if (c < 9.5) return ['yawn', (c - 7) / 2.5];
  if (c < 14) return ['paw', (c - 9.5) / 4.5];
  if (c < 16.5) return ['meow', (c - 14) / 2.5];
  if (c < 20.5) return ['sleep', (c - 16.5) / 4];
  return ['ad', (c - 20.5) / 5.5];
}

// 奥行きのある部屋（床・壁・天井が角の継ぎ目に向かって収束する）
function drawRoom(ctx, t) {
  const { x0, x1, y0, y1 } = BACK;
  const wall = (pts, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  // 天井・左右の壁・床
  wall([0, 0, VW, 0, x1, y0, x0, y0], '#2a1d4a');
  wall([0, 0, x0, y0, x0, y1, 0, VH], '#3b2a63');
  wall([VW, 0, x1, y0, x1, y1, VW, VH], '#33245a');
  const floor = ctx.createLinearGradient(0, y1, 0, VH);
  floor.addColorStop(0, '#6b4a3a');
  floor.addColorStop(1, '#a8775a');
  wall([x0, y1, x1, y1, VW, VH, 0, VH], floor);
  // 床板の継ぎ目（遠近の線）
  ctx.strokeStyle = 'rgba(40, 20, 12, 0.35)';
  ctx.lineWidth = 2;
  for (let k = 1; k < 8; k++) {
    const f = k / 8;
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 - x0) * f, y1);
    ctx.lineTo(VW * f, VH);
    ctx.stroke();
  }
  // 奥の壁と窓（夜景がゆっくり流れる）
  const back = ctx.createLinearGradient(0, y0, 0, y1);
  back.addColorStop(0, '#16224a');
  back.addColorStop(1, '#3c2a5e');
  ctx.fillStyle = back;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = '#0a0f26';
  ctx.fillRect(x0 + 40, y0 + 26, x1 - x0 - 80, 110);
  for (let i = 0; i < 9; i++) {
    const bx = x0 + 44 + ((i * 41 + t * 6) % (x1 - x0 - 88));
    const bh = 30 + (i * 37) % 70;
    ctx.fillStyle = i % 3 === 0 ? '#ff71ce' : '#ffd38a';
    ctx.fillRect(bx, y0 + 136 - bh, 22, bh);
  }
  ctx.strokeStyle = '#2b1f44';
  ctx.lineWidth = 6;
  ctx.strokeRect(x0 + 40, y0 + 26, x1 - x0 - 80, 110);
  // 部屋の輪郭線（立体感を強める）
  ctx.strokeStyle = 'rgba(255, 220, 255, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(x0, y0); ctx.moveTo(VW, 0); ctx.lineTo(x1, y0);
  ctx.moveTo(0, VH); ctx.lineTo(x0, y1); ctx.moveTo(VW, VH); ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
}

function blob(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

// 三毛猫（座り姿）。頭の向き・まばたき・口・前足・尻尾を状態で変える。
function drawCat(ctx, t, phase, p, beat) {
  // 画面いっぱいに大きく（床の接地点を中心に拡大）
  ctx.save();
  ctx.translate(CORNER_X, 430);
  ctx.scale(1.18, 1.18);
  ctx.translate(-CORNER_X, -430);
  drawCatBody(ctx, t, phase, p, beat);
  ctx.restore();
}

function drawCatBody(ctx, t, phase, p, beat) {
  const cx = CORNER_X, floorY = 430;
  const sleeping = phase === 'sleep';
  const breathe = Math.sin(t * 2.2) * 3;
  const bob = phase === 'idle' ? Math.sin(t * 4) * 2 - beat * 8 : 0;
  // 床の影
  blob(ctx, cx, floorY + 8, 150, 26, 'rgba(20, 8, 4, 0.35)');

  // 尻尾（ゆらゆら）
  const swish = Math.sin(t * (sleeping ? 0.8 : 2.4)) * (sleeping ? 18 : 55);
  ctx.strokeStyle = '#2b2220';
  ctx.lineCap = 'round';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(cx + 90, floorY - 20);
  ctx.bezierCurveTo(cx + 190, floorY - 10, cx + 200 + swish * 0.4, floorY - 120,
    cx + 150 + swish, floorY - 170 - Math.abs(swish) * 0.3);
  ctx.stroke();

  // 胴体（白地に茶・黒のぶち）
  ctx.save();
  const bodyH = sleeping ? 100 : 130;
  const body = ctx.createRadialGradient(cx - 30, floorY - 120, 20, cx, floorY - 70, 170);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(1, '#d8cfc4');
  ctx.beginPath();
  ctx.ellipse(cx, floorY - bodyH * 0.55 + breathe * 0.4, 120, bodyH * 0.62 + breathe, 0, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.clip();
  blob(ctx, cx + 70, floorY - 110, 60, 50, '#d9822b');
  blob(ctx, cx - 80, floorY - 50, 50, 40, '#2b2220');
  blob(ctx, cx + 40, floorY - 30, 36, 28, '#d9822b');
  ctx.restore();

  // 前足（paw の途中で右前足を手前へ大きく伸ばす＝飛び出して見える）
  const reach = phase === 'paw' ? Math.sin(Math.min(1, p * 1.25) * Math.PI) : 0;
  blob(ctx, cx - 50, floorY - 6, 30, 18, '#ffffff');
  if (reach < 0.05) blob(ctx, cx + 50, floorY - 6, 30, 18, '#ffffff');

  // 頭
  const headY = floorY - (sleeping ? 170 : 225) + bob + (sleeping ? breathe : 0);
  const look = phase === 'idle' ? Math.sin(t * 0.9) * 22 : (phase === 'paw' ? 0 : 6);
  const hx = cx + look;
  const tilt = phase === 'idle' ? Math.sin(t * 0.6) * 0.12 : 0;
  ctx.save();
  ctx.translate(hx, headY);
  ctx.rotate(tilt);
  // 耳
  for (const s of [-1, 1]) {
    ctx.fillStyle = s < 0 ? '#2b2220' : '#d9822b';
    ctx.beginPath();
    ctx.moveTo(s * 40, -50); ctx.lineTo(s * 88, -118 + (phase === 'idle' && s > 0 ? Math.max(0, Math.sin(t * 5)) * 10 : 0));
    ctx.lineTo(s * 96, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2a2b4';
    ctx.beginPath();
    ctx.moveTo(s * 52, -52); ctx.lineTo(s * 84, -100); ctx.lineTo(s * 88, -44); ctx.closePath(); ctx.fill();
  }
  const head = ctx.createRadialGradient(-20, -30, 10, 0, 0, 110);
  head.addColorStop(0, '#ffffff');
  head.addColorStop(1, '#ddd3c8');
  ctx.beginPath();
  ctx.ellipse(0, 0, 100, 84, 0, 0, Math.PI * 2);
  ctx.fillStyle = head;
  ctx.fill();
  ctx.save();
  ctx.clip();
  blob(ctx, -62, -40, 54, 46, '#2b2220');
  blob(ctx, 66, -46, 52, 42, '#d9822b');
  ctx.restore();

  // 目（まばたき・寝ている間は閉じる・あくびは細める）
  const blinkCycle = (t * 0.37) % 1;
  const closed = sleeping || phase === 'yawn' && p > 0.15 && p < 0.85;
  const open = closed ? 0.06 : (blinkCycle > 0.94 ? 0.12 : 1);
  const gaze = phase === 'paw' ? 0 : Math.sin(t * 0.9 + 0.6) * 6;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 38, -8);
    if (open > 0.1) {
      blob(ctx, 0, 0, 22, 20 * open, '#ffffff');
      blob(ctx, gaze, 0, 16, 18 * open, '#8fd14f');
      blob(ctx, gaze, 0, 5 + (phase === 'paw' ? 6 : 0), 16 * open, '#101010');
      blob(ctx, gaze - 6, -6 * open, 4, 4 * open, '#ffffff');
    } else {
      ctx.strokeStyle = '#3a2a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -4, 16, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }
  // 鼻・口
  ctx.fillStyle = '#f08aa0';
  ctx.beginPath(); ctx.moveTo(-9, 18); ctx.lineTo(9, 18); ctx.lineTo(0, 28); ctx.closePath(); ctx.fill();
  const mouthOpen = phase === 'yawn' ? Math.sin(p * Math.PI) * 46
    : phase === 'meow' ? Math.abs(Math.sin(p * Math.PI * 2)) * 22 : 0;
  ctx.strokeStyle = '#3a2a2a';
  ctx.lineWidth = 3;
  if (mouthOpen > 2) {
    blob(ctx, 0, 36 + mouthOpen * 0.4, 18 + mouthOpen * 0.3, mouthOpen * 0.55, '#7a1f2e');
    blob(ctx, 0, 40 + mouthOpen * 0.6, 10 + mouthOpen * 0.15, mouthOpen * 0.25, '#e8768a');
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 28); ctx.quadraticCurveTo(-10, 40, -20, 34);
    ctx.moveTo(0, 28); ctx.quadraticCurveTo(10, 40, 20, 34);
    ctx.stroke();
  }
  // ひげ
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(s * 30, 26 + k * 6);
      ctx.lineTo(s * 120, 18 + k * 16);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 手前へ伸びる前足（画面からはみ出すほど大きく）
  if (reach >= 0.05) {
    const s = 1 + reach * 2.6;
    const px = cx + 60 + reach * 120, py = floorY - 40 + reach * 30;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(s, s);
    blob(ctx, 0, 0, 34, 26, '#ffffff');
    for (const k of [-1, 0, 1]) blob(ctx, k * 16, -14, 10, 8, '#f2a2b4');
    blob(ctx, 0, 6, 16, 12, '#f2a2b4');
    ctx.restore();
    // 動きの線
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * reach})`;
    ctx.lineWidth = 5;
    for (let k = 0; k < 5; k++) {
      const a = -0.6 + k * 0.3;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * 90 * s, py + Math.sin(a) * 90 * s);
      ctx.lineTo(px + Math.cos(a) * 130 * s, py + Math.sin(a) * 130 * s);
      ctx.stroke();
    }
  }
  // 吹き出し
  ctx.textAlign = 'center';
  if (phase === 'meow') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px sans-serif';
    ctx.fillText('ニャー', cx + 230, 170 - p * 20);
  } else if (sleeping) {
    ctx.fillStyle = 'rgba(200, 230, 255, 0.9)';
    for (let k = 0; k < 3; k++) {
      const f = (p * 1.5 + k / 3) % 1;
      ctx.font = `900 ${28 + f * 30}px sans-serif`;
      ctx.globalAlpha = 1 - f;
      ctx.fillText('Z', cx + 120 + f * 90, 230 - f * 120);
    }
    ctx.globalAlpha = 1;
  }
}

// CM：サングラス猫とEQ（ラジオのビートに連動）
function drawAd(ctx, t, beat) {
  const g = ctx.createLinearGradient(0, 0, VW, VH);
  g.addColorStop(0, '#13052e');
  g.addColorStop(1, '#082542');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 28; i++) {
    const h = 40 + Math.abs(Math.sin(t * 4.5 + i * 0.55)) * (150 + beat * 140);
    ctx.fillStyle = i % 2 === 0 ? '#ff4fc6' : '#01cdfe';
    ctx.fillRect(20 + i * 36, VH - 20 - h, 22, h);
  }
  const bounce = Math.sin(t * 4) * 10 - beat * 18;
  ctx.save();
  ctx.translate(CORNER_X, 250 + bounce);
  ctx.scale(1.6, 1.6);
  ctx.fillStyle = '#ffe29a';
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-46, -24); ctx.lineTo(-32, -68); ctx.lineTo(-8, -42); ctx.fill();
  ctx.beginPath(); ctx.moveTo(46, -24); ctx.lineTo(32, -68); ctx.lineTo(8, -42); ctx.fill();
  ctx.fillStyle = '#090418';
  ctx.fillRect(-40, -16, 34, 20);
  ctx.fillRect(6, -16, 34, 20);
  ctx.strokeStyle = '#01cdfe';
  ctx.lineWidth = 3;
  ctx.strokeRect(-40, -16, 34, 20);
  ctx.strokeRect(6, -16, 34, 20);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 44px "Orbitron", sans-serif';
  ctx.fillText('SHINJUKU 3D VISION // FM 89.4', CORNER_X, 64);
}

// ビジョンの画面を描き直す（呼ぶ間隔は index.js の updateShinjuku が決める）
export function drawVision(vision, elapsed, beat) {
  const ctx = vision.visionCtx;
  const [phase, p] = phaseAt(elapsed);
  if (phase === 'ad') {
    drawAd(ctx, elapsed, beat);
    vision.glow.setRGB(0.55, 0.45, 1.0);
  } else {
    drawRoom(ctx, elapsed);
    drawCat(ctx, elapsed, phase, p, beat);
    vision.glow.setRGB(1.0, 0.82, 0.62);
  }
  // 画面全体のテロップ帯（右から左へ流れる）
  ctx.fillStyle = 'rgba(8, 4, 24, 0.75)';
  ctx.fillRect(0, VH - 34, VW, 34);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 24px sans-serif';
  ctx.textAlign = 'left';
  const ticker = '★ 新宿 3D VISION ★ 本日の天気 晴れのち雨 ★ FM 89.4 CITYPOP NIGHT ★ 終電 0:24 ★ ';
  const tw = ctx.measureText(ticker).width;
  const off = -((elapsed * 90) % tw);
  ctx.fillText(ticker, off, VH - 10);
  ctx.fillText(ticker, off + tw, VH - 10);
  ctx.drawImage(vision.ledMask, 0, 0);
  vision.visionTex.needsUpdate = true;
}
