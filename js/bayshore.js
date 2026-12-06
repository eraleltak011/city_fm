// =========================================================================
// 湾岸お台場（Bayshore）互換窓口
//   中身は js/locations/bayshore/ に分割した。ここは元の評価タイミングで街を1回だけ組み立て、
//   既存の export 名でそのまま公開する（参照の同一性を保つ）。
//   部品の追加・変更は js/locations/bayshore/README.md を参照。
// =========================================================================
// 元のファイルと同じ順に依存モジュールを評価させるため、元の import を残す
// （区間ランドマーク → 道路構造 → 遠景スカイラインの順に、それぞれの互換窓口が組み立てる）
import 'three';
import './config.js';
import './modelDetails.js';
import './materials.js';
import './graphics.js';
import './state.js';
import './bayshoreSections.js';
import { bayshoreLandmarkGroup, updateBayshoreLandmarks } from './bayshoreLandmarks.js';
import { bayshoreRoadGroup, updateBayshoreRoad } from './bayshoreRoad.js';
import { bayshoreSkylineGroup, updateBayshoreSkyline } from './bayshoreSkyline.js';

import {
  buildBayshore,
  updateBayshore as updateBayshoreCity,
  getBayshoreSectionLabel
} from './locations/bayshore/index.js';

const city = buildBayshore({
  skyline: { group: bayshoreSkylineGroup, update: updateBayshoreSkyline },
  landmarks: { group: bayshoreLandmarkGroup, update: updateBayshoreLandmarks },
  road: { group: bayshoreRoadGroup, update: updateBayshoreRoad }
});

export const bayshoreGroup = city.group;
export const viaductUnderDeck = city.viaduct.viaductUnderDeck;
export const bayshoreGantries = city.gantries.bayshoreGantries;
export const bridges = city.bridge.bridges;
export const monorailTrain = city.monorail.monorailTrain;
export const bayshoreBuildings = city.hotels.bayshoreBuildings;
export const fujiBuilding = city.fuji.fujiBuilding;
export const libertyStatue = city.liberty.libertyStatue;
export const libertyFlame = city.liberty.libertyFlame;
export const mechaStatue = city.mecha.mechaStatue;
export const mechaPsychoMats = city.mecha.mechaPsychoMats;
export const ferrisWheel = city.ferris.ferrisWheel;
export const ferrisRotor = city.ferris.ferrisRotor;
export const tokyoTower = city.tower.tokyoTower;
export const bayBoats = city.boats.bayBoats;
export const bayshorePedestrians = city.streets.pedestrians.people;

export { getBayshoreSectionLabel };

export function updateBayshore(dt, elapsed, dz) {
  updateBayshoreCity(city, dt, elapsed, dz);
}
