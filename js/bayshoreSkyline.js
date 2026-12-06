// =========================================================================
// 湾岸お台場：対岸の東京スカイライン（互換窓口）
//   中身は js/locations/bayshore/skyline.js に移した。ここは元の評価タイミングで1回だけ組み立て、
//   既存の export 名でそのまま公開する（main.js が skylineNoCurveMeshes を曲率の除外対象に渡す）。
// =========================================================================
// 元のファイルと同じ順に依存モジュールを評価させるため、元の import を残す
import 'three';
import './config.js';
import './materials.js';
import './curvature.js';
import { state } from './state.js';
import './bayshoreSections.js';

import { buildSkyline, updateSkyline } from './locations/bayshore/skyline.js';

const skyline = buildSkyline();

export const bayshoreSkylineGroup = skyline.group;
export const skylineNoCurveMeshes = skyline.skylineNoCurveMeshes;
export const skylineClusters = skyline.skylineClusters;

export function updateBayshoreSkyline(dt, elapsed, dz) {
  updateSkyline(skyline, dt, elapsed, dz, state.lapDistance);
}
