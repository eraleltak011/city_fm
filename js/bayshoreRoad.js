// =========================================================================
// 湾岸お台場：道路形式の区間別構造（互換窓口）
//   中身は js/locations/bayshore/road/ に分割した。ここは元の評価タイミングで1回だけ組み立て、
//   既存の export 名でそのまま公開する。
// =========================================================================
// 元のファイルと同じ順に依存モジュールを評価させるため、元の import を残す
import 'three';
import './materials.js';
import './modelDetails.js';
import './bayshoreSections.js';

import { buildRoad, updateRoad } from './locations/bayshore/road/index.js';

const road = buildRoad();

export const bayshoreRoadGroup = road.group;
export const loopWall = road.loop.loopWall;
export const approachPlane = road.plane.approachPlane;

export function updateBayshoreRoad(dt, elapsed, lapD) {
  updateRoad(road, dt, elapsed, lapD);
}
