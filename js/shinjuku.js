// =========================================================================
// 新宿（Shinjuku）互換窓口
//   中身は js/locations/shinjuku/ に分割した。ここは元の評価タイミングで街を1回だけ組み立て、
//   既存の export 名でそのまま公開する（参照の同一性を保つ）。
//   部品の追加・変更は js/locations/shinjuku/README.md を参照。
// =========================================================================
import {
  buildShinjuku,
  updateShinjuku as updateShinjukuCity,
  updateVision
} from './locations/shinjuku/index.js';
import { updateStreetLandmarks } from './locations/shinjuku/landmarks/index.js';

const city = buildShinjuku();

export const shinjukuGroup = city.group;
export const sidewalkTex = city.sidewalks.sidewalkTex;
export const sidewalkMat = city.sidewalks.sidewalkMat;
export const shinjukuGround = city.sidewalks.ground;
export const shinjukuSidewalkBlocks = city.sidewalks.blocks;
export const shinjukuIntersections = city.streets.intersections;
export const kabukiArch = city.kabukiArch;
export const pedestrians = city.pedestrians;
export const shinjukuBuildings = city.buildings;
export const godzillaPlaza = city.godzilla.godzillaPlaza;
export const godzillaSpines = city.godzilla.godzillaSpines;
export const godzillaBeam = city.godzilla.godzillaBeam;
export const godzillaMouthGlow = city.godzilla.godzillaMouthGlow;
export const visionCanvas = city.vision.visionCanvas;
export const visionCtx = city.vision.visionCtx;
export const visionTex = city.vision.visionTex;
export const visionBuilding = city.vision.visionBuilding;
export const tocho = city.towers.tocho;
export const cocoon = city.towers.cocoon;

// 旧 shinjukuLandmarks.js の公開物（js/shinjukuLandmarks.js から再公開する）
export const shinjukuLandmarks = city.landmarks.group;
export function updateShinjukuLandmarks(distance, elapsed) {
  updateStreetLandmarks(city.landmarks, distance, elapsed);
}

export function updateShinjukuVision(elapsed, beat) {
  updateVision(city, elapsed, beat);
}

export function updateShinjuku(dt, elapsed, dz, beatEnergy, now) {
  updateShinjukuCity(city, dt, elapsed, dz, beatEnergy, now);
}
