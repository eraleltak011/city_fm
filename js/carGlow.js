// =========================================================================
// 他車の灯火のにじみ（ハロー）：テール・ブレーキ・ウインカー・ヘッドライトの光の玉。
//   Bloom を使わない代わりに、灯火の少し外側へ加算の光の点を置く（lightSprites の描画1回）。
//   灯火がカメラの方を向いているときだけ光らせる（前を走る車のヘッドライトが車体の横から漏れない）。
//   位置は車ごとの userData.glow（車体の座標）を車の行列で動かす。走行中に new しない。
// =========================================================================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { camera } from './graphics.js';
import { createLightSprites } from './lightSprites.js';

const PER_CAR = 6; // テール2・ウインカー2・ヘッド2
const sprites = createLightSprites(CONFIG.TRAFFIC_COUNT * PER_CAR, { falloff: 0.0045, grow: 0.004, soft: 5.0, renderOrder: 6 });
const _p = new THREE.Vector3();
const _cam = new THREE.Vector3();

// 明るさ・大きさ（m）。テールはブレーキで明るく・大きく
const TAIL = { r: 1.0, g: 0.1, b: 0.16, size: 0.75, brakeSize: 1.05 };
const BLINK = { r: 1.0, g: 0.5, b: 0.06, size: 0.7 };
const HEAD = { r: 1.0, g: 0.93, b: 0.8, size: 1.5 };

let n = 0;
function put(m, x, y, z, color, gain, size) {
  if (gain <= 0.01) return;
  _p.set(x, y, z).applyMatrix4(m);
  sprites.set(n++, _p.x, _p.y, _p.z, color.r * gain, color.g * gain, color.b * gain, size);
}

// 灯火の向き（車体の z 方向 dir）がカメラへどれだけ向いているか 0〜1
function facing(m, z, dir) {
  // 車体の前後軸（ワールド）= 行列の3列目
  const ax = m.elements[8] * dir, az = m.elements[10] * dir;
  const tx = _cam.x - (m.elements[12] + m.elements[8] * z), tz = _cam.z - (m.elements[14] + m.elements[10] * z);
  const len = Math.hypot(tx, tz) || 1;
  return Math.max(0, (ax * tx + az * tz) / len);
}

export function updateCarGlow(cars) {
  _cam.setFromMatrixPosition(camera.matrixWorld);
  n = 0;
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    const glow = car.userData.glow;
    if (!car.visible || !glow) continue;
    const m = car.matrix;
    const lv = car.userData.lamps.levels;
    // 後ろ（テール・ウインカー）
    const back = facing(m, glow.rearZ, glow.rearDir);
    if (back > 0) {
      const k = Math.pow(back, 0.6);
      const tail = lv[0] / 1.75;
      const size = tail > 1.2 ? TAIL.brakeSize : TAIL.size;
      for (const s of glow.tailX) put(m, s, glow.tailY, glow.rearZ + glow.rearDir * 0.12, TAIL, tail * k * 1.25, size);
      if (glow.blinkL && lv[1] > 1) put(m, glow.blinkL.x, glow.blinkL.y, glow.blinkL.z + glow.rearDir * 0.12, BLINK, k * 1.1, BLINK.size);
      if (glow.blinkR && lv[2] > 1) put(m, glow.blinkR.x, glow.blinkR.y, glow.blinkR.z + glow.rearDir * 0.12, BLINK, k * 1.1, BLINK.size);
    }
    // 前（ヘッドライト）
    const front = facing(m, glow.frontZ, -glow.rearDir);
    if (front > 0) {
      const k = Math.pow(front, 1.5) * 1.3;
      for (const s of glow.headX) put(m, s, glow.headY, glow.frontZ - glow.rearDir * 0.15, HEAD, k, HEAD.size);
    }
  }
  sprites.commit(n);
}
