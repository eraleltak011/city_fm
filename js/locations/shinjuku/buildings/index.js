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
import { buildQuietBuilding, createQuietBuildingPalette } from './quietBuildings.js';
import { updateDetail } from '../mobileLod.js';

const bCenters = [-90, -210, -330, -450];
const bOffsets = [-32, -11, 11, 32];

export function buildRoadsideBuildings(ctx) {
  const buildings = [];
  const bctx = { group: ctx.group, buildings };
  const quietPalette = createQuietBuildingPalette();
  for (let b = 0; b < 4; b++) {
    for (let s = 0; s < 4; s++) {
      const i = b * 4 + s;
      const z = bCenters[b] + bOffsets[s];

      // ゴジラ広場・3Dビジョンの前は、周回位置に応じて updateRoadsideBuildings が退かせる
      // （shinjukuSections.js の SHINJUKU_STREET_LANDMARKS）。
      [-1, 1].forEach(side => {
        const slot = (b * 7 + s * 3 + (side > 0 ? 5 : 0)) % 11;
        const style = slot < 5 ? 'commercial' : slot < 9
          ? ['low-shop', 'apartment', 'parking'][(b * 3 + s * 5 + (side > 0 ? 2 : 0)) % 3]
          : 'gap';
        if (style === 'commercial') buildCommercialBuilding(bctx, { i, s, side, z });
        else if (style !== 'gap') buildQuietBuilding(bctx, { i, side, z, style }, quietPalette);
        // 空き地・駐車場の奥は開け、オフィスもところどころ間引く。
        if ((s === 0 || s === 2) && style !== 'gap' && style !== 'parking'
          && (b + s + (side > 0 ? 1 : 0)) % 3 !== 0) {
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
    if (building.visible) updateDetail(building, -building.position.z);
  }
}
