// =========================================================================
// 湾岸お台場：セクション専用ランドマーク（互換窓口）
//   中身は js/locations/bayshore/landmarks/ に分割した。ここは元の評価タイミングで1回だけ組み立て、
//   既存の export 名でそのまま公開する（東京港トンネルの tunnelFx への登録も、この組み立て中に行われる）。
// =========================================================================
// 元のファイルと同じ順に依存モジュールを評価させるため、元の import を残す
import 'three';
import './materials.js';
import './bayshoreSections.js';
import './tunnelFx.js';

import { buildSectionLandmarks, updateSectionLandmarks } from './locations/bayshore/landmarks/index.js';

const landmarks = buildSectionLandmarks();

export const bayshoreLandmarkGroup = landmarks.group;
export { TUNNEL_START, TUNNEL_END, TUNNEL_LAMP_SPACING, tunnelProgress } from './locations/bayshore/landmarks/tunnel.js';
export const sodiumMat = landmarks.tunnel.sodiumMat;
export const tunnelGroup = landmarks.tunnel.tunnelGroup;
export const warehouseDisco = landmarks.warehouse.warehouseDisco;
export const conventionHall = landmarks.convention.conventionHall;
export const containerTerminal = landmarks.terminal.containerTerminal;

export function updateBayshoreLandmarks(dt, elapsed, lapD) {
  updateSectionLandmarks(landmarks, dt, elapsed, lapD);
}
