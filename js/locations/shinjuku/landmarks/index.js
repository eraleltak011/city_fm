// =========================================================================
// 新宿の区間専用景観（旧 shinjukuLandmarks.js）
//   周回距離に固定配置する景観をまとめて組み立てる。生成順はこの関数の呼び出し順。
//   新しい景観は buildOmoide の後ろに足す（README.md 参照）。
// =========================================================================
import * as THREE from 'three';
import { modelMats } from '../../../modelDetails.js';
import { placeInShinjuku, SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { buildLandmarkLightMaterials, buildStreetLandmarkMaterials } from '../materials.js';
import { buildWestOffices } from './westOffices.js';
import { buildStation } from './station.js';
import { buildRailway, buildRailBridge, updateRailway } from './railway.js';
import { buildExpressway, updateExpressway } from './expressway.js';
import { buildIsetan } from './isetan.js';
import { buildHanazono } from './hanazono.js';
import { buildOmoide, updateOmoide } from './omoide.js';
import { buildStationExits } from './stationExits.js';
import { buildGoldenGai } from './goldenGai.js';
import { buildWestStation } from './westStation.js';
import { buildEastShops } from './eastShops.js';
import { buildSouthShops } from './southShops.js';
import { MOBILE_LOD } from '../mobileLod.js';

export function buildStreetLandmarks() {
  const group = new THREE.Group();
  const fixtures = [];
  const mats = buildLandmarkLightMaterials();
  mats.foliage = modelMats.foliage;
  const ctx = { group, fixtures, mats };

  buildWestOffices(ctx);
  const station = buildStation(ctx);
  const railway = buildRailway(ctx);
  Object.assign(mats, buildStreetLandmarkMaterials());
  const isetan = buildIsetan(ctx);
  const hanazono = buildHanazono(ctx);
  const omoide = buildOmoide(ctx);
  const stationExits = buildStationExits(ctx);
  const goldenGai = buildGoldenGai(ctx);
  const westStation = buildWestStation(ctx);
  const eastShops = buildEastShops(ctx);
  const southShops = buildSouthShops(ctx);
  // 頭上を横切る都市高速と、南口の鉄道橋（電車が行き交う）
  const expressway = buildExpressway(ctx);
  const southRail = buildRailBridge(ctx, SHINJUKU_STREET_LANDMARKS.southRailL.distance, '新宿駅 南口 // JR LINES', 120);

  return { group, fixtures, station, railway, isetan, hanazono, omoide, stationExits, goldenGai, westStation, eastShops, southShops,
    expressway, southRail };
}

export function updateStreetLandmarks(landmarks, distance, elapsed) {
  const fixtures = landmarks.fixtures;
  for (let i = 0; i < fixtures.length; i++) {
    const item = fixtures[i];
    placeInShinjuku(item.group, item.distance, distance, item.behind);
    if (MOBILE_LOD && item.group.userData.mobileVisibleDistance &&
        -item.group.position.z > item.group.userData.mobileVisibleDistance) item.group.visible = false;
  }
  updateRailway(landmarks.railway, elapsed);
  updateRailway(landmarks.southRail, elapsed + 23);
  updateExpressway(landmarks.expressway, elapsed);
  updateOmoide(landmarks.omoide, elapsed);
}
