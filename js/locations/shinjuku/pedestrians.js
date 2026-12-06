// 新宿・歩道の歩行者たち（80sスタイリッシュモデリング＆Rain傘連動）
import { CONFIG } from '../../config.js';
import { createPedestrian, animatePedestrian, batchPedestrians, syncPedestrianVisibility } from '../../pedestrianModels.js';
import { state } from '../../state.js';
import { shinjukuSectionAt } from '../../shinjukuSections.js';

export function buildPedestrians(ctx) {
  const pedestrians = [];
  for (let i = 0; i < 24; i++) {
    const p = createPedestrian(i);
    const side = i % 2 === 0 ? -1 : 1;
    p.rotation.y = p.userData.dir > 0 ? 0 : Math.PI;
    p.position.set(side * (12.2 + (i % 3) * 1.45), 0.31, -i * 19 - 5);
    ctx.group.add(p);
    pedestrians.push(p);
  }
  batchPedestrians(pedestrians, ctx.group);
  return pedestrians;
}

// 歩行者アニメーション（手足の交互スイング＆自然な歩行ピッチ）
export function updatePedestrians(pedestrians, elapsed) {
  for (let i = 0; i < pedestrians.length; i++) {
    const p = pedestrians[i];
    if (p.userData.streetZ === undefined) p.userData.streetZ = p.position.z;
    p.position.z = 60 - ((60 - p.userData.streetZ - state.lapDistance
      - p.userData.dir * p.userData.walkSpeed * elapsed) % CONFIG.LOOP_DEPTH + CONFIG.LOOP_DEPTH) % CONFIG.LOOP_DEPTH;
    const district = shinjukuSectionAt(state.lapDistance - p.position.z);
    p.visible = district.key !== 'park' || p.position.x > 0;
    animatePedestrian(p, elapsed);
    syncPedestrianVisibility(p);

    if (p.position.z > 60) p.position.z -= CONFIG.LOOP_DEPTH;
    if (p.position.z < -420) p.position.z += CONFIG.LOOP_DEPTH;
  }
}
