// =========================================================================
// 札幌（Sapporo）:
// 雪の街を走る冬の札幌ナイトクルーズ。路肩の排雪の雪山・雪化粧の歩道とイチョウ並木、
// 駅前のオフィス街 → 大通公園（ホワイトイルミネーション＆雪まつりの雪像）
// → すすきのの雑居ビル群 → 豊平川 → 赤れんが庁舎 → 北大通の雪国住宅街
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import {
  sharedMat,
  createSignTexture,
  createBayshoreBuildingMaterial,
  createShinjukuCommercialMaterial,
  createOfficeTowerMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { scene } from './graphics.js';
import { state, showToast } from './state.js';
import { sapporoCourse, SAPPORO_SECTIONS, SAPPORO_LANDMARK_POS } from './sapporoSections.js';
import { sapporoLandmarkGroup, updateSapporoLandmarks, snowMat } from './sapporoLandmarks.js';

import { buildSapporo } from './locations/sapporo/index.js';

// 既存と同じ評価タイミングで1回だけ生成する互換窓口。
export const {
  sapporoGroup,
  sapporoLamps,
  sapporoSlots,
  sapporoIllumTrees,
  sapporoIllumArches,
  sapporoGinkgos,
  getSapporoSectionLabel,
  updateSapporo,
} = buildSapporo({
  CONFIG,
  sharedMat,
  createSignTexture,
  createBayshoreBuildingMaterial,
  createShinjukuCommercialMaterial,
  createOfficeTowerMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList,
  scene,
  state,
  showToast,
  sapporoCourse,
  SAPPORO_SECTIONS,
  SAPPORO_LANDMARK_POS,
  sapporoLandmarkGroup,
  updateSapporoLandmarks,
  snowMat,
});
