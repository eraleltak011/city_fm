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
  const m = MOODS[moodKey];
  const g = skyCtx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, m.skyTop);
  g.addColorStop(0.45, m.skyMid);
  g.addColorStop(0.62, m.skyHorizon);
  g.addColorStop(0.75, '#090418');
  g.addColorStop(1.0, '#04020c');
  skyCtx.fillStyle = g;
  skyCtx.fillRect(0, 0, 32, 256);
  skyTexture.needsUpdate = true;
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

  if (moodKey === 'sunset') {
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
    // rain: 雨雲に霞むペールイエローの月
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

// 東京湾の水面
export const waterPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(920, 920),
  new THREE.MeshStandardMaterial({
    color: MOODS.midnight.waterColor,
    roughness: 0.14,
    metalness: 0.82,
    envMapIntensity: 1.8
  })
);
waterPlane.rotation.x = -Math.PI / 2;
waterPlane.position.set(0, -3.4, -220);
scene.add(waterPlane);

// 4車線アスファルト道路（Z方向96分割でカーブ追従）
export const roadTexCanvas = document.createElement('canvas');
roadTexCanvas.width = 512; roadTexCanvas.height = 512;
(() => {
  const ctx = roadTexCanvas.getContext('2d');
  ctx.fillStyle = '#141322';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 10);
  }
  // 路肩白線
  ctx.fillStyle = '#d4f6ff';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(490, 0, 8, 512);
  // 中央オレンジダブルライン
  ctx.fillStyle = '#ff9c38';
  ctx.fillRect(249, 0, 5, 512);
  ctx.fillRect(258, 0, 5, 512);
  // 車線破線
  ctx.fillStyle = '#c8f0ff';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(132, y, 6, 30);
    ctx.fillRect(374, y, 6, 30);
  }
})();
export const roadTexture = new THREE.CanvasTexture(roadTexCanvas);
roadTexture.colorSpace = THREE.SRGBColorSpace;
roadTexture.wrapS = roadTexture.wrapT = THREE.RepeatWrapping;
roadTexture.repeat.set(1, 24);
roadTexture.anisotropy = 8;

export const roadMat = new THREE.MeshStandardMaterial({
  map: roadTexture,
  roughness: 0.26,
  metalness: 0.38,
  envMapIntensity: 1.5
});
export const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 580, 1, 96), roadMat);
roadMesh.rotation.x = -Math.PI / 2;
roadMesh.position.set(0, 0.01, -240);
scene.add(roadMesh);
