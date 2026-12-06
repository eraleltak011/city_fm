// =========================================================================
// ランダム環境イベント（サーチライトヘリ・夜間航空機・雨・雪・花火）
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { sharedMat } from './materials.js';
import { scene } from './graphics.js';

// サーチライト付きナイトヘリコプター
export const heliGroup = new THREE.Group();
export let heliMainRotor = null;
export let heliSearchlight = null;
export let heliStrobe = null;
(() => {
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 5.2), sharedMat.concrete);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 1.8), sharedMat.neonCyan);
  glass.position.set(0, 0.1, 1.9);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 5.4), sharedMat.steel);
  tail.position.set(0, 0.3, -4.5);
  heliMainRotor = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.08, 0.35), sharedMat.silverMetal);
  heliMainRotor.position.y = 1.35;
  heliStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), sharedMat.neonRed);
  heliStrobe.position.set(0, 0.85, -7.1);
  heliSearchlight = new THREE.Mesh(
    new THREE.ConeGeometry(7.5, 48, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  heliSearchlight.position.set(0, -24, 1.5);
  heliGroup.add(body, glass, tail, heliMainRotor, heliStrobe, heliSearchlight);
  heliGroup.position.set(-140, 48, -150);
  heliGroup.userData = { active: false, timer: 4, vx: 16, vz: 2 };
  scene.add(heliGroup);
})();

// 遠景の夜間航空機
export const airplane = new THREE.Group();
export let planeStrobe = null;
(() => {
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 10, 8), sharedMat.silverMetal);
  fus.rotation.z = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 11), sharedMat.silverMetal);
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 6), sharedMat.neonRed); navL.position.z = -5.4;
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 6), sharedMat.neonMint); navR.position.z = 5.4;
  planeStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), sharedMat.neonWhite); planeStrobe.position.y = 0.8;
  airplane.add(fus, wing, navL, navR, planeStrobe);
  airplane.position.set(220, 108, -320);
  scene.add(airplane);
})();

// 雨パーティクル（Zero-Allocation更新）
export const rainPositions = new Float32Array(CONFIG.RAIN_COUNT * 3);
for (let i = 0; i < CONFIG.RAIN_COUNT; i++) {
  rainPositions[i * 3] = (Math.random() - 0.5) * 90;
  rainPositions[i * 3 + 1] = Math.random() * 45;
  rainPositions[i * 3 + 2] = -Math.random() * 160 + 20;
}
export const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
export const rainSystem = new THREE.Points(
  rainGeo,
  new THREE.PointsMaterial({ color: 0x8be4ff, size: 0.28, transparent: true, opacity: 0.65, depthWrite: false })
);
rainSystem.visible = false;
scene.add(rainSystem);

// 雪パーティクル（ふんわり丸い雪片が揺れながら舞い落ちる）
const snowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(240, 246, 255, 0.85)');
  g.addColorStop(1, 'rgba(220, 232, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();
export const snowPositions = new Float32Array(CONFIG.SNOW_COUNT * 3);
const snowPhase = new Float32Array(CONFIG.SNOW_COUNT);
const snowFall = new Float32Array(CONFIG.SNOW_COUNT);
for (let i = 0; i < CONFIG.SNOW_COUNT; i++) {
  snowPositions[i * 3] = (Math.random() - 0.5) * 110;
  snowPositions[i * 3 + 1] = Math.random() * 45;
  snowPositions[i * 3 + 2] = -Math.random() * 170 + 20;
  snowPhase[i] = Math.random() * Math.PI * 2;
  snowFall[i] = 3.2 + Math.random() * 3.6;
}
export const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
export const snowSystem = new THREE.Points(
  snowGeo,
  new THREE.PointsMaterial({ color: 0xffffff, map: snowTex, size: 0.55, transparent: true, opacity: 0.9, depthWrite: false })
);
snowSystem.visible = false;
scene.add(snowSystem);

// 環境イベント更新
export function updateEvents(dt, elapsed, dz) {
  const hUd = heliGroup.userData;
  if (!hUd.active) {
    hUd.timer -= dt;
    if (hUd.timer <= 0) {
      hUd.active = true;
      const fromLeft = Math.random() > 0.5;
      heliGroup.position.set(fromLeft ? -135 : 135, 34 + Math.random() * 24, -100 - Math.random() * 140);
      hUd.vx = (fromLeft ? 1 : -1) * (14 + Math.random() * 10);
      hUd.vz = (Math.random() - 0.5) * 6;
      heliGroup.rotation.y = fromLeft ? Math.PI / 2 : -Math.PI / 2;
    }
  } else {
    heliGroup.position.x += hUd.vx * dt;
    heliGroup.position.z += hUd.vz * dt;
    if (heliMainRotor) heliMainRotor.rotation.y += dt * 28;
    if (heliSearchlight) heliSearchlight.rotation.z = Math.sin(elapsed * 1.8) * 0.35;
    if (heliStrobe) heliStrobe.visible = Math.floor(elapsed * 4) % 2 === 0;
    if (Math.abs(heliGroup.position.x) > 155) {
      hUd.active = false;
      hUd.timer = 6 + Math.random() * 9;
    }
  }

  airplane.position.x -= dt * 11;
  if (airplane.position.x < -250) {
    airplane.position.x = 250;
    airplane.position.y = 95 + Math.random() * 35;
  }
  if (planeStrobe) planeStrobe.visible = (elapsed % 1.4) < 0.16;

  if (rainSystem.visible) {
    const arr = rainGeo.attributes.position.array;
    for (let i = 0; i < CONFIG.RAIN_COUNT; i++) {
      arr[i * 3 + 1] -= 52 * dt;
      arr[i * 3 + 2] += dz * 0.45;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 44;
      if (arr[i * 3 + 2] > 24) arr[i * 3 + 2] = -150;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  if (snowSystem.visible) {
    const arr = snowGeo.attributes.position.array;
    for (let i = 0; i < CONFIG.SNOW_COUNT; i++) {
      const ph = snowPhase[i];
      arr[i * 3] += Math.sin(elapsed * 0.9 + ph) * 1.1 * dt;
      arr[i * 3 + 1] -= snowFall[i] * dt;
      arr[i * 3 + 2] += dz * 0.5 + Math.cos(elapsed * 0.7 + ph) * 0.6 * dt;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 44;
      if (arr[i * 3 + 2] > 24) arr[i * 3 + 2] = -150;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }
}
