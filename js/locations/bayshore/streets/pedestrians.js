// =========================================================================
// お台場・地上区間の歩行者（新宿の歩行者と同じモデル・同じ1描画コールの束ね方）
//   右の歩道と、左の護岸プロムナードを歩く。周回距離から位置を復元するので、
//   エリアを出入りしても位置がずれない。地上区間（台場〜有明）の外では隠す。
//   傘は controls.js の applyMood が新宿の歩行者と一緒に開閉する。
// =========================================================================
import { CONFIG } from '../../../config.js';
import { state } from '../../../state.js';
import { BAYSHORE_SECTIONS, sectionIndexAt } from '../../../bayshoreSections.js';
import { createPedestrian, animatePedestrian, batchPedestrians, syncPedestrianVisibility } from '../../../pedestrianModels.js';

const COUNT = 26;
const FRONT = 60;
// [x, ...]：右歩道2列・左プロムナード3列
const LANES = [12.1, 13.8, -12.6, -14.4, -19.6];

export function buildPedestrians({ group }) {
  const people = [];
  for (let i = 0; i < COUNT; i++) {
    const p = createPedestrian(i + 7);
    p.rotation.y = p.userData.dir > 0 ? 0 : Math.PI;
    p.position.set(LANES[i % LANES.length], 0.31, -i * 18.3 - 4);
    p.userData.streetZ = p.position.z;
    group.add(p);
    people.push(p);
  }
  batchPedestrians(people, group);
  return { people };
}

export function updatePedestrians({ people }, elapsed) {
  const L = CONFIG.LOOP_DEPTH;
  for (let i = 0; i < people.length; i++) {
    const p = people[i];
    const ud = p.userData;
    p.position.z = FRONT - ((FRONT - ud.streetZ - state.lapDistance - ud.dir * ud.walkSpeed * elapsed) % L + L) % L;
    const visible = BAYSHORE_SECTIONS[sectionIndexAt(state.lapDistance - p.position.z)].road === 'ground';
    p.visible = visible;
    if (visible) animatePedestrian(p, elapsed);
    syncPedestrianVisibility(p);
  }
}
