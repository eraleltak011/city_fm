// =========================================================================
// ランダム環境イベント（サーチライトヘリ・夜間航空機・雨・花火）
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

// 3D物理花火システム
export const fireworks = [];
const fwColors = [0xff4fc6, 0x01cdfe, 0xffd166, 0x05ffa1, 0xb967ff];
export function launchFirework(x = (Math.random() - 0.5) * 90, y = 30 + Math.random() * 28) {
  const count = 84;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const z = -110 - Math.random() * 90;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const spd = 9 + Math.random() * 14;
    vel[i * 3] = Math.sin(ph) * Math.cos(th) * spd;
    vel[i * 3 + 1] = Math.cos(ph) * spd;
    vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * spd;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const col = new THREE.Color(fwColors[Math.floor(Math.random() * fwColors.length)]).multiplyScalar(2.1);
  const mat = new THREE.PointsMaterial({
    color: col, size: 1.45, transparent: true, opacity: 1.0,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  fireworks.push({ pts, geo, mat, pos, vel, life: 1.0 });
}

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

  for (let i = fireworks.length - 1; i >= 0; i--) {
    const fw = fireworks[i];
    fw.life -= dt * 0.72;
    if (fw.life <= 0) {
      scene.remove(fw.pts);
      fw.geo.dispose();
      fw.mat.dispose();
      fireworks.splice(i, 1);
      continue;
    }
    for (let k = 0; k < fw.pos.length; k += 3) {
      fw.vel[k + 1] -= 9.5 * dt;
      fw.pos[k] += fw.vel[k] * dt;
      fw.pos[k + 1] += fw.vel[k + 1] * dt;
      fw.pos[k + 2] += fw.vel[k + 2] * dt;
    }
    fw.geo.attributes.position.needsUpdate = true;
    fw.mat.opacity = Math.max(0, fw.life);
  }
}
