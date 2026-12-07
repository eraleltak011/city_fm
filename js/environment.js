// =========================================================================
// 空ドーム・星空・レトロサン・東京湾水面・道路（Z高分割で滑らかカーブ）
// =========================================================================

import * as THREE from 'three';
import { MOODS } from './config.js';
import { state } from './state.js';
import { scene } from './graphics.js';

export const skyCanvas = document.createElement('canvas');
skyCanvas.width = 32; skyCanvas.height = 256;
export const skyCtx = skyCanvas.getContext('2d');
export const skyTexture = new THREE.CanvasTexture(skyCanvas);
skyTexture.colorSpace = THREE.SRGBColorSpace;

export function updateSkyTexture(moodKey) {
  const base = MOODS[moodKey];
  const m = moodKey === 'sunset' && state.location === 'atami'
    ? { ...base, skyTop: '#31557d', skyMid: '#c88081', skyHorizon: '#ffd0a0', skyGround: '#dca995' } : base;
  const g = skyCtx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, m.skyTop);
  g.addColorStop(0.45, m.skyMid);
  g.addColorStop(0.62, m.skyHorizon);
  g.addColorStop(0.75, m.skyGround || '#090418');
  g.addColorStop(1.0, m.skyGround || '#04020c');
  skyCtx.fillStyle = g;
  skyCtx.fillRect(0, 0, 32, 256);
  skyTexture.needsUpdate = true;
  starField.visible = !m.daylight && !(moodKey === 'sunset' && state.location === 'atami');
}

export const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(620, 24, 16),
  new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, fog: false, depthWrite: false })
);
scene.add(skyDome);

// 星空
const starCount = 520;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const th = Math.random() * Math.PI * 2;
  const ph = Math.random() * Math.PI * 0.44;
  const r = 480;
  starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
  starPos[i * 3 + 1] = r * Math.cos(ph) + 20;
  starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
}
export const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
export const starField = new THREE.Points(
  starGeo,
  new THREE.PointsMaterial({ color: 0xe6f2ff, size: 1.6, transparent: true, opacity: 0.75, fog: false })
);
scene.add(starField);

// 天体（夕日のレトロサン / 深夜の黄色い月 / 雨天の霞む月）
export const sunCanvas = document.createElement('canvas');
sunCanvas.width = 512; sunCanvas.height = 512;
export const sunTex = new THREE.CanvasTexture(sunCanvas);
sunTex.colorSpace = THREE.SRGBColorSpace;

export const retroSun = new THREE.Mesh(
  new THREE.PlaneGeometry(135, 135),
  new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false, toneMapped: false })
);
retroSun.position.set(85, 120, -440);
scene.add(retroSun);

export function updateCelestial(moodKey) {
  const ctx = sunCanvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  if (moodKey === 'daylight') {
    state.celestialBaseX = -70;
    state.celestialBaseY = 210;
    retroSun.scale.set(0.22, 0.22, 0.22);
    const halo = ctx.createRadialGradient(256, 256, 45, 256, 256, 245);
    halo.addColorStop(0, 'rgba(255, 250, 221, 0.85)');
    halo.addColorStop(0.3, 'rgba(255, 248, 213, 0.3)');
    halo.addColorStop(1, 'rgba(255, 248, 213, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.arc(256, 256, 75, 0, Math.PI * 2);
    ctx.fill();
  } else if (moodKey === 'sunset' && state.location === 'atami') {
    // 穏やかな海辺の夕日。都市の縞入りレトロサンとは描き分ける。
    state.celestialBaseX = -105;
    state.celestialBaseY = 36;
    retroSun.scale.set(0.43, 0.43, 0.43);
    const halo = ctx.createRadialGradient(256, 256, 65, 256, 256, 250);
    halo.addColorStop(0, 'rgba(255, 213, 158, 0.55)');
    halo.addColorStop(1, 'rgba(255, 165, 114, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 512);
    const disc = ctx.createLinearGradient(0, 145, 0, 367);
    disc.addColorStop(0, '#fff2c9');
    disc.addColorStop(1, '#ffb883');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(256, 256, 108, 0, Math.PI * 2);
    ctx.fill();
  } else if (moodKey === 'sunset') {
    state.celestialBaseX = 0;
    state.celestialBaseY = 64;
    retroSun.scale.set(1.0, 1.0, 1.0);
    const g = ctx.createLinearGradient(0, 40, 0, 470);
    g.addColorStop(0, '#fff49b');
    g.addColorStop(0.42, '#ff9852');
    g.addColorStop(0.78, '#ff3ca6');
    g.addColorStop(1, '#7c1788');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) {
      const y = 285 + i * 26;
      ctx.fillRect(0, y, 512, 4 + i * 2.4);
    }
    ctx.globalCompositeOperation = 'source-over';
  } else if (moodKey === 'midnight') {
    // 澄み切ったミッドナイトの夜空高く右上に浮かぶ、上品で小さな黄金の月（以前の半分のサイズ）
    state.celestialBaseX = 85;
    state.celestialBaseY = 120;
    retroSun.scale.set(0.18, 0.18, 0.18);

    // 外周の柔らかな月光グロー（ハロ）
    const glow = ctx.createRadialGradient(256, 256, 120, 256, 256, 250);
    glow.addColorStop(0, 'rgba(255, 235, 120, 0.65)');
    glow.addColorStop(0.35, 'rgba(255, 215, 60, 0.25)');
    glow.addColorStop(0.7, 'rgba(255, 195, 30, 0.08)');
    glow.addColorStop(1, 'rgba(255, 180, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(256, 256, 250, 0, Math.PI * 2);
    ctx.fill();

    // 月球本体（温かみのある鮮やかな黄色・ゴールドのグラデーション）
    const moonGrad = ctx.createRadialGradient(235, 230, 20, 256, 256, 140);
    moonGrad.addColorStop(0.0, '#fffde6');
    moonGrad.addColorStop(0.35, '#ffea75');
    moonGrad.addColorStop(0.75, '#ffd233');
    moonGrad.addColorStop(0.96, '#f0a500');
    moonGrad.addColorStop(1.0, '#d98b00');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(256, 256, 140, 0, Math.PI * 2);
    ctx.fill();

    // 月面の静かな海の陰影
    ctx.fillStyle = 'rgba(215, 140, 15, 0.2)';
    const maria = [
      { x: 215, y: 220, r: 42 },
      { x: 275, y: 210, r: 35 },
      { x: 295, y: 260, r: 36 },
      { x: 235, y: 288, r: 46 },
      { x: 198, y: 262, r: 28 }
    ];
    for (const m of maria) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 縁の微かな光彩リング
    ctx.strokeStyle = 'rgba(255, 255, 210, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(256, 256, 139, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // rain / snow: 雲に霞むペールイエローの月
    state.celestialBaseX = 85;
    state.celestialBaseY = 116;
    retroSun.scale.set(0.16, 0.16, 0.16);

    const glow = ctx.createRadialGradient(256, 256, 90, 256, 256, 250);
    glow.addColorStop(0, 'rgba(245, 230, 160, 0.45)');
    glow.addColorStop(0.5, 'rgba(180, 210, 240, 0.15)');
    glow.addColorStop(1, 'rgba(100, 150, 200, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(256, 256, 250, 0, Math.PI * 2);
    ctx.fill();

    const moonGrad = ctx.createRadialGradient(240, 240, 20, 256, 256, 140);
    moonGrad.addColorStop(0.0, 'rgba(255, 250, 210, 0.85)');
    moonGrad.addColorStop(0.6, 'rgba(235, 210, 130, 0.7)');
    moonGrad.addColorStop(1.0, 'rgba(160, 180, 200, 0.4)');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(256, 256, 140, 0, Math.PI * 2);
    ctx.fill();
  }
  sunTex.needsUpdate = true;
}

// デフォルト初期化（Midnightの月）
updateCelestial('midnight');

// 東京湾の水面（タイル可能なプロシージャル波紋ノーマルマップで反射をゆらがせる）
function createWaterNormalMap(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  // 整数周波数のサイン波を重ねてシームレスにタイルする高さ場を作る
  const waves = [];
  for (let i = 0; i < 12; i++) {
    waves.push({
      fx: Math.round((Math.random() - 0.5) * 2 * (3 + i * 2.2)),
      fy: Math.round((Math.random() - 0.5) * 2 * (3 + i * 2.2)) || 1,
      ph: Math.random() * Math.PI * 2,
      amp: 1 / (1 + i * 1.1)
    });
  }
  const TAU = Math.PI * 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let dx = 0, dy = 0;
      const u = px / size, v = py / size;
      for (const w of waves) {
        const k = Math.cos(TAU * (w.fx * u + w.fy * v) + w.ph) * w.amp;
        dx += k * w.fx;
        dy += k * w.fy;
      }
      const nx = -dx * 0.03, ny = -dy * 0.03;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const o = (py * size + px) * 4;
      img.data[o] = (nx * inv * 0.5 + 0.5) * 255;
      img.data[o + 1] = (ny * inv * 0.5 + 0.5) * 255;
      img.data[o + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 8;
  return tex;
}
export const waterNormalMap = createWaterNormalMap();

export const waterPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(920, 920),
  new THREE.MeshStandardMaterial({
    color: MOODS.midnight.waterColor,
    roughness: 0.14,
    metalness: 0.82,
    normalMap: waterNormalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    envMapIntensity: 1.8
  })
);
// 遠景では波紋ノーマルを平坦法線へフェードし、グレージング角のモアレ（市松状のちらつき）を防ぐ
waterPlane.material.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <normal_fragment_maps>',
    `#include <normal_fragment_maps>
    normal = normalize(mix(normal, nonPerturbedNormal, smoothstep(35.0, 140.0, length(vViewPosition))));`
  );
};
waterPlane.rotation.x = -Math.PI / 2;
waterPlane.position.set(0, -3.4, -220);
scene.add(waterPlane);

// 毎フレームの波紋スクロール（Zero-Allocation：既存Vector2をインプレース更新）
export function updateWater(elapsed) {
  waterNormalMap.offset.set((elapsed * 0.004) % 1, (elapsed * 0.0025) % 1);
}

// 4車線アスファルト道路（Z方向96分割でカーブ追従）
// カラー（骨材の粒・補修跡・タイヤ痕・かすれたペイント）と、
// 同一レイアウトのラフネスマップ（ペイントとタイヤ痕は磨かれて濡れたように光る）を同時生成。
export const roadTexCanvas = document.createElement('canvas');
roadTexCanvas.width = 512; roadTexCanvas.height = 1024;
const roadRoughCanvas = document.createElement('canvas');
roadRoughCanvas.width = 512; roadRoughCanvas.height = 1024;
(() => {
  const W = 512, H = 1024;
  const ctx = roadTexCanvas.getContext('2d');
  const rctx = roadRoughCanvas.getContext('2d');
  ctx.fillStyle = '#141322';
  ctx.fillRect(0, 0, W, H);
  rctx.fillStyle = 'rgb(0, 205, 0)';
  rctx.fillRect(0, 0, W, H);

  // 骨材の細かい粒（明暗2トーン）
  const img = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14 + (Math.random() > 0.985 ? 18 : 0);
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n * 1.1;
  }
  ctx.putImageData(img, 0, 0);

  // 舗装の継ぎ目・補修パッチ（タイル境界をまたがない位置に限定）
  for (let i = 0; i < 5; i++) {
    const px = 40 + Math.random() * 380, py = 40 + Math.random() * 900;
    const pw = 40 + Math.random() * 70, ph = 60 + Math.random() * 120;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0, 0, 0, 0.16)' : 'rgba(60, 58, 80, 0.10)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pw, ph);
    rctx.fillStyle = 'rgba(0, 235, 0, 0.6)';
    rctx.fillRect(px, py, pw, ph);
  }
  // ヘアクラック
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    let x = 30 + Math.random() * 450, y = 30 + Math.random() * 960;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (Math.random() - 0.5) * 18; y += 4 + Math.random() * 10;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 各車線のタイヤ痕（中央線を挟んで2本ずつ。摩耗で黒く、表面は磨かれて艶が出る）
  const laneCenters = [76, 196, 316, 436];
  for (const lc of laneCenters) {
    for (const off of [-30, 30]) {
      const tx = lc + off;
      const g = ctx.createLinearGradient(tx - 14, 0, tx + 14, 0);
      g.addColorStop(0, 'rgba(0, 0, 0, 0)');
      g.addColorStop(0.5, 'rgba(0, 0, 0, 0.22)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(tx - 14, 0, 28, H);
      const rg = rctx.createLinearGradient(tx - 14, 0, tx + 14, 0);
      rg.addColorStop(0, 'rgba(0, 0, 0, 0)');
      rg.addColorStop(0.5, 'rgba(0, 0, 0, 0.45)');
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      rctx.fillStyle = rg;
      rctx.fillRect(tx - 14, 0, 28, H);
    }
  }

  // かすれたペイント（ライン上に摩耗の欠けを入れる）
  const paint = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
    rctx.fillStyle = 'rgb(0, 110, 0)';
    rctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(20, 19, 34, 0.35)';
    for (let i = 0; i < h * w * 0.012; i++) {
      ctx.fillRect(x + Math.random() * w, y + Math.random() * h, 1, 1 + Math.random() * 2);
    }
  };
  // 路肩白線
  paint(14, 0, 8, H, '#d4f6ff');
  paint(490, 0, 8, H, '#d4f6ff');
  // 中央オレンジダブルライン
  paint(249, 0, 5, H, '#ff9c38');
  paint(258, 0, 5, H, '#ff9c38');
  // 車線破線（以前と同じ 1タイル内8本 = 64px周期 を維持）
  for (let y = 0; y < H; y += 128) {
    paint(132, y, 6, 60, '#c8f0ff');
    paint(374, y, 6, 60, '#c8f0ff');
  }
})();
export const roadTexture = new THREE.CanvasTexture(roadTexCanvas);
roadTexture.colorSpace = THREE.SRGBColorSpace;
roadTexture.wrapS = roadTexture.wrapT = THREE.RepeatWrapping;
roadTexture.repeat.set(1, 12);
roadTexture.anisotropy = 8;

// ラフネスマップは色マップと offset/repeat を共有（main.js の roadTexture.offset 更新に自動追従）
const roadRoughTexture = new THREE.CanvasTexture(roadRoughCanvas);
roadRoughTexture.wrapS = roadRoughTexture.wrapT = THREE.RepeatWrapping;
roadRoughTexture.anisotropy = 8;
roadRoughTexture.offset = roadTexture.offset;
roadRoughTexture.repeat = roadTexture.repeat;

export const roadMat = new THREE.MeshStandardMaterial({
  map: roadTexture,
  roughnessMap: roadRoughTexture,
  roughness: 0.26,
  metalness: 0.38,
  envMapIntensity: 1.5
});
export const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 580, 1, 96), roadMat);
roadMesh.rotation.x = -Math.PI / 2;
roadMesh.position.set(0, 0.01, -240);
scene.add(roadMesh);
