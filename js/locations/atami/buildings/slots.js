// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeStaticGroup } from '../../../modelDetails.js';
import { markAtamiDetail } from '../mobileLod.js';
import { CONFIG } from '../../../config.js';
import { mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildBuildings(ctx) {
  const {
    atamiMat,
    houseLightMat,
    hillY,
    atamiGroup,
    createOnsenShop,
    createRyokan,
    atamiHotelMats,
    createHotel,
  } = ctx;
  const atamiBuildings = [];
  // 5-1. 沿道（温泉街ライン）：土産物屋とホテルを交互に
  for (let i = 0; i < 16; i++) {
    const z = -i * 30 - 8;
    let obj;
    if (i % 6 === 4) {
      obj = createRyokan(Math.floor(i / 6));
      obj.position.set(14.5, 0.2, z);
    } else if (i % 3 === 1) {
      obj = createOnsenShop(9 + (i % 2) * 3, 7, i);
      obj.position.set(13.7, 0.2, z);
    } else {
      const w = 11 + (i % 4) * 2;
      obj = createHotel({
        w, d: 14 + (i % 3) * 3, h: 10 + (i % 5) * 4,
        matIdx: i, signIdx: i, beacon: i % 4 === 0, baseY: 0.2
      });
      obj.position.set(17.5 + w / 2 + (i % 2) * 2.5, 0.2, z);
    }
    obj.userData.kind = 'town';
    atamiGroup.add(obj);
    mergeStaticGroup(obj);
    markAtamiDetail(obj, [atamiMat.hotelBase, atamiMat.shopWood, ...atamiHotelMats]);
    atamiBuildings.push(obj);
  }

  // 5-2. 斜面中腹の大型ホテル群
  for (let i = 0; i < 9; i++) {
    const w = 16 + (i % 3) * 4;
    const x = 66 + (i % 3) * 16 + w / 2;
    const obj = createHotel({
      w, d: 20 + (i % 2) * 6, h: 26 + (i % 4) * 8,
      matIdx: i + 1, signIdx: i + 3, beacon: true, baseY: hillY(x - w / 2)
    });
    obj.position.set(x, hillY(x - w / 2), -i * (CONFIG.LOOP_DEPTH / 9) - 20);
    obj.userData.kind = 'hillside';
    atamiGroup.add(obj);
    mergeStaticGroup(obj);
    markAtamiDetail(obj, [atamiMat.hotelBase, atamiMat.shopWood, ...atamiHotelMats]);
    atamiBuildings.push(obj);
  }

  // 5-3. 山肌に点在する民家・旅館の灯り（クラスターごとにマージ）
  for (let i = 0; i < 24; i++) {
    const g = new THREE.Group();
    const darkGeos = [];
    const lightGeos = [];
    const baseX = 110 + (i % 4) * 34 + (i % 3) * 7;
    const count = 5 + (i % 4);
    for (let k = 0; k < count; k++) {
      const hx = (k % 3) * 7 - 7 + ((k * 13) % 5);
      const hz = Math.floor(k / 3) * 8 - 6;
      const hw = 4 + (k % 2) * 2;
      const hh = 3.5 + (k % 3) * 2.5;
      const y = hillY(baseX + hx - hw / 2) - hillY(baseX);
      addBoxToGeoList(darkGeos, hw, hh + 4, hw, hx, y + (hh - 4) / 2, hz);
      if ((k + i) % 3 !== 0) addBoxToGeoList(lightGeos, 0.1, 0.9, hw * 0.5, hx - hw / 2 - 0.05, y + hh * 0.6, hz);
      if ((k + i) % 2 === 0) addBoxToGeoList(lightGeos, 0.1, 0.8, hw * 0.4, hx - hw / 2 - 0.05, y + hh * 0.25, hz + 0.4);
    }
    g.add(new THREE.Mesh(mergeGeos(darkGeos), atamiMat.houseDark));
    const mergedLights = mergeGeos(lightGeos);
    if (mergedLights) g.add(new THREE.Mesh(mergedLights, houseLightMat));
    g.position.set(baseX, hillY(baseX), -i * (CONFIG.LOOP_DEPTH / 24) - 4);
    g.userData.kind = 'houses';
    atamiGroup.add(g);
    mergeStaticGroup(g);
    atamiBuildings.push(g);
  }

  return { atamiBuildings };
}
