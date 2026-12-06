// =========================================================================
// 熱海（Atami）:
// 左＝相模湾＆ライトアップサンビーチ＆ヤシ並木プロムナード＆防波堤灯台＆ヨット＆初島
// 右＝温泉街（土産物屋・提灯）＆海辺のリゾートホテル群＆山肌の旅館＆湯けむり＆山頂の城＆ロープウェイ
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { palmFrondGeometry } from './vegetationGeometry.js';
import { roundedBox, addFacadeRelief } from './modelDetails.js';
import {
  sharedMat,
  createSignTexture,
  createOnsenHotelMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { scene, camera } from './graphics.js';
import { retroSun } from './environment.js';
import { state, showToast } from './state.js';
import { atamiCourse, ATAMI_SECTIONS, ATAMI_LANDMARK_POS } from './atamiSections.js';
import { atamiTerrainGroup, updateAtamiTerrain, surfFoamMat, setAtamiWet } from './atamiTerrain.js';
import { atamiLandmarkGroup, updateAtamiLandmarks } from './atamiLandmarks.js';

import { buildAtami } from './locations/atami/index.js';

export { setAtamiWet };

// 既存と同じ評価タイミングで1回だけ生成する互換窓口。
export const {
  atamiGroup,
  atamiLamps,
  atamiPalms,
  omiyaPine,
  atamiBuildings,
  atamiSteams,
  castleHill,
  ropewayGondola,
  breakwater,
  atamiYachts,
  hatsushima,
  hatsushimaBeacon,
  atamiIsaribi,
  atamiMoonRoad,
  getAtamiSectionLabel,
  updateAtami,
  setAtamiDaylight,
} = buildAtami({
  CONFIG,
  palmFrondGeometry,
  roundedBox,
  addFacadeRelief,
  sharedMat,
  createSignTexture,
  createOnsenHotelMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList,
  scene,
  camera,
  retroSun,
  state,
  showToast,
  atamiCourse,
  ATAMI_SECTIONS,
  ATAMI_LANDMARK_POS,
  atamiTerrainGroup,
  updateAtamiTerrain,
  surfFoamMat,
  setAtamiWet,
  atamiLandmarkGroup,
  updateAtamiLandmarks,
});
