// =========================================================================
// 他車トラフィック（4車種＋HDRバックライト＋ウインカー譲り＋自動回避）
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { sharedMat, makeHDRNeonMat } from './materials.js';
import { scene } from './graphics.js';
import { state } from './state.js';

export const trafficCars = [];
export const carBodyColors = [0xe8ecf7, 0x1e253d, 0xd83256, 0x2675b8, 0xf6c428, 0x8e44ad];

export function createTrafficCar(index) {
  const type = index % 4; // 0:セダン, 1:クーペ, 2:東京ナイトタクシー, 3:ボックスバン
  const laneIdx = index % 4;
  const isOncoming = laneIdx < 2;
  const g = new THREE.Group();

  const bodyColor = type === 2 ? 0xf5c828 : carBodyColors[index % carBodyColors.length];
  const paintMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.24, metalness: 0.62, envMapIntensity: 1.4 });
  const bH = type === 3 ? 1.55 : (type === 1 ? 0.82 : 1.05);
  const bL = type === 3 ? 4.8 : (type === 1 ? 4.45 : 4.65);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.05, bH * 0.62, bL), paintMat);
  lower.position.y = 0.56;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, bH * 0.58, type === 3 ? bL * 0.78 : bL * 0.52), sharedMat.darkGlass);
  cabin.position.set(0, 0.56 + bH * 0.52, type === 1 ? -0.25 : 0);
  g.add(lower, cabin);

  // 東京タクシーの行灯
  if (type === 2) {
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.26, 0.34), sharedMat.neonAmber);
    lantern.position.set(0, 1.48, 0.1);
    g.add(lantern);
  }

  // 対向車はZ+向き（こちらへ向かって来る）、同方向車はZ-向き（前へ進む）
  const frontZ = isOncoming ? bL / 2 + 0.03 : -bL / 2 - 0.03;
  const rearZ = -frontZ;

  // ヘッドライト
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.08), sharedMat.neonWhite);
  hlL.position.set(-0.68, 0.58, frontZ);
  const hlR = hlL.clone(); hlR.position.x = 0.68;
  g.add(hlL, hlR);

  if (isOncoming) {
    // 対向車の路面ヘッドライト光束
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 12),
      new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.05, frontZ + 6.2);
    g.add(beam);
  }

  // テールライト（ブレーキ強発光用に個別マテリアル）
  const tailMat = makeHDRNeonMat(0xff2244, 1.75);
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.22, 0.08), tailMat);
  tailBar.position.set(0, 0.62, rearZ);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.06), sharedMat.neonWhite);
  plate.position.set(0, 0.36, rearZ);
  // 路面の赤いテール反射グロー
  const tailGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.5),
    new THREE.MeshBasicMaterial({ color: 0xff2255, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  tailGlow.rotation.x = -Math.PI / 2;
  tailGlow.position.set(0, 0.04, rearZ + (isOncoming ? -2.8 : 2.8));

  // 左右ウインカー
  const blinkLMat = makeHDRNeonMat(0xffa500, 0.1);
  const blinkRMat = makeHDRNeonMat(0xffa500, 0.1);
  const blinkL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), blinkLMat);
  blinkL.position.set(-0.88, 0.62, rearZ);
  const blinkR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), blinkRMat);
  blinkR.position.set(0.88, 0.62, rearZ);

  g.add(tailBar, plate, tailGlow, blinkL, blinkR);

  g.position.set(CONFIG.LANE_X[laneIdx], 0.02, -index * 36 - 25);
  g.userData = {
    laneIdx,
    targetLaneIdx: laneIdx,
    isOncoming,
    speed: isOncoming ? (18 + (index % 4) * 4) : (20 + (index % 3) * 4.5),
    tailMat,
    blinkLMat,
    blinkRMat,
    yieldTimer: 0
  };
  scene.add(g);
  return g;
}

for (let i = 0; i < CONFIG.TRAFFIC_COUNT; i++) {
  trafficCars.push(createTrafficCar(i));
}

export function updateTraffic(dt, elapsed, speedMps, playerZ = 5.2) {
  for (let i = 0; i < trafficCars.length; i++) {
    const car = trafficCars[i];
    const ud = car.userData;
    if (ud.isOncoming) {
      car.position.z += (speedMps + ud.speed) * dt;
      if (car.position.z > 50) car.position.z = -440 - Math.random() * 80;
    } else {
      car.position.z += (speedMps - ud.speed) * dt;
      if (car.position.z > 50) {
        car.position.z = -430 - Math.random() * 90;
        ud.laneIdx = 2 + (i % 2);
        ud.targetLaneIdx = ud.laneIdx;
        car.position.x = CONFIG.LANE_X[ud.laneIdx];
      } else if (car.position.z < -470) {
        car.position.z = 35;
      }
    }

    // 前方車のスマート譲り（同方向車に近づくとウインカーを出して隣車線へ移動）
    const distZ = playerZ - car.position.z;
    const sameLane = Math.abs(car.position.x - state.carX) < 2.2;
    if (!ud.isOncoming && sameLane && distZ > 10 && distZ < 58 && ud.laneIdx === ud.targetLaneIdx) {
      ud.targetLaneIdx = ud.laneIdx === 2 ? 3 : 2;
      ud.yieldTimer = 1.6;
    }
    // 接触直前の華麗な自動回避（対向車・塞がれた車線ですり抜け防止）
    if (sameLane && distZ > 1.5 && distZ < 17 && state.autoEvadeCooldown <= 0) {
      const safeLane = state.laneIndex === 2 ? 3 : (state.laneIndex === 3 ? 2 : (state.laneIndex === 1 ? 2 : 1));
      state.laneIndex = safeLane;
      state.autoEvadeCooldown = 0.75;
    }

    const tx = CONFIG.LANE_X[ud.targetLaneIdx];
    const moveDx = tx - car.position.x;
    car.position.x += moveDx * Math.min(1, dt * 3.8);
    if (Math.abs(moveDx) < 0.08) ud.laneIdx = ud.targetLaneIdx;

    // ウインカー点滅＆ブレーキランプ強発光
    const blinkOn = Math.floor(elapsed * 7) % 2 === 0;
    if (ud.yieldTimer > 0) {
      ud.yieldTimer -= dt;
      const movingRight = moveDx > 0.1;
      ud.blinkRMat.color.setHex(0xffa500).multiplyScalar(movingRight && blinkOn ? 2.4 : 0.1);
      ud.blinkLMat.color.setHex(0xffa500).multiplyScalar(!movingRight && blinkOn ? 2.4 : 0.1);
      ud.tailMat.color.setHex(0xff2244).multiplyScalar(2.6);
    } else {
      ud.blinkLMat.color.setHex(0xffa500).multiplyScalar(0.1);
      ud.blinkRMat.color.setHex(0xffa500).multiplyScalar(0.1);
      ud.tailMat.color.setHex(0xff2244).multiplyScalar(1.75);
    }
  }
}
