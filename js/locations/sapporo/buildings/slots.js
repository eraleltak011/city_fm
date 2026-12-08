// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeStaticGroup } from '../../../modelDetails.js';
import { CONFIG } from '../../../config.js';

export function buildSlots(ctx) {
  const {
    sapporoGroup,
    createOffice,
    createNeonBuilding,
    createHouses,
  } = ctx;
  function createParkFar(i) {
    const g = createOffice(i + 3, -1);
    g.position.x = -82 - (i % 3) * 6;
    return g;
  }

  const sapporoSlots = [];
  const SLOT_COUNT = 16;
  [-1, 1].forEach(side => {
    for (let i = 0; i < SLOT_COUNT; i++) {
      const slot = new THREE.Group();
      const variants = {
        office: createOffice(i, side),
        neon: createNeonBuilding(i, side),
        house: createHouses(i, side)
      };
      if (side < 0) variants.park = createParkFar(i);
      Object.values(variants).forEach(v => { mergeStaticGroup(v); v.visible = false; slot.add(v); });
      slot.userData = { side, variants, current: null };
      slot.position.z = -i * (CONFIG.LOOP_DEPTH / SLOT_COUNT) - 8 - (side > 0 ? 12 : 0);
      sapporoGroup.add(slot);
      sapporoSlots.push(slot);
    }
  });

  return { sapporoSlots };
}
