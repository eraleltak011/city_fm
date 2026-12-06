// =========================================================================
// 新宿の沿道ビル（交差点4箇所を完全に避ける4街区・スロット配置）
//   スロットごとに「雑居ビル → （該当スロットなら）オフィスビル」の順で作る。
//   種類ごとにまとめて作ると生成順が変わるので、このループの形を崩さないこと。
// =========================================================================
import { CONFIG } from '../../../config.js';
import { state } from '../../../state.js';
import { shinjukuSectionAt, wrapShinjuku, shinjukuLandmarkOccupies } from '../../../shinjukuSections.js';
import { wrapStreetZ } from '../streets.js';
import { buildCommercialBuilding } from './commercial.js';
import { buildOfficeBuilding } from './office.js';

const bCenters = [-90, -210, -330, -450];
const bOffsets = [-32, -11, 11, 32];

export function buildRoadsideBuildings(ctx) {
  const buildings = [];
  const bctx = { group: ctx.group, buildings };
  for (let b = 0; b < 4; b++) {
    for (let s = 0; s < 4; s++) {
      const i = b * 4 + s;
      const z = bCenters[b] + bOffsets[s];

      [-1, 1].forEach(side => {
        // 左側ゴジラ専用広場（Block 1, side -1, s = 1〜2）は視界を開放
        if (side === -1 && b === 1 && (s === 1 || s === 2)) return;
        // 右側3Dビジョン広場（Block 0, side 1, s = 1）も開放
        if (side === 1 && b === 0 && s === 1) return;

        buildCommercialBuilding(bctx, { i, s, side, z });

        // 中景オフィスビル（街区あたり2棟、交差点を完全に避けて配置）
        if (s === 0 || s === 2) {
          if (side === -1 && b === 1 && s === 2) return;
          buildOfficeBuilding(bctx, { i, side, z });
        }
      });
    }
  }
  return buildings;
}

// ループ配置と、区間・ランドマークに応じた表示の出し分け
export function updateRoadsideBuildings(buildings, dz, wrapLimit) {
  for (let i = 0; i < buildings.length; i++) {
    const building = buildings[i];
    wrapStreetZ(building, dz, CONFIG.LOOP_DEPTH, wrapLimit);
    const district = shinjukuSectionAt(state.lapDistance - building.position.z);
    // 公園は左側を開き、西新宿では商業ビルを抑えてオフィス街を見せる。
    building.visible = !(district.key === 'park' && building.position.x < 0)
      && !(district.key === 'west' && building.userData.commercial);
    // 駅・シネマ・高架の設置街区では沿道建物を退ける。
    const d = state.lapDistance - building.position.z;
    const courseD = wrapShinjuku(d);
    if (building.position.x > 0 && ((courseD > 2080 && courseD < 2240)
      || (courseD > 2940 && courseD < 3070))) building.visible = false;
    if (building.position.x < 0 && courseD > 3880 && courseD < 4050) building.visible = false;
    if (courseD > 4490 && courseD < 4570) building.visible = false;
    if (shinjukuLandmarkOccupies(courseD, building.position.x)) building.visible = false;
  }
}
