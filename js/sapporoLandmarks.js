// =========================================================================
// 札幌：区間専用ランドマーク（周回位置固定）
//   札幌駅前通: 時計台（白い木造の演武場＋赤い屋根の時計塔）
//   大通公園 : テレビ塔（オレンジに光る鉄骨タワー＋現在時刻のデジタル時計）、
//              雪まつりの大雪像（雪の城・巨大だるま・雪の滑り台）＋プロジェクション照明
//   すすきの : 交差点角のウイスキー紳士の巨大ネオン＋気温・時刻表示板
//   豊平川   : 豊平橋（3連アーチ）・凍てつく川面と流氷・藻岩山のスキー場とアンテナ群
//   北3条通  : 赤れんが庁舎（八角塔ドーム・前庭）
//   北大通   : 赤れんがの煙突
// =========================================================================

import * as THREE from 'three';
import {
  sharedMat,
  createSignTexture,
  makeHDRNeonMat,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { sapporoCourse, SAPPORO_LANDMARK_POS, SAPPORO_SECTIONS } from './sapporoSections.js';

import { buildSapporoLandmarks } from './locations/sapporo/landmarks/index.js';

// 札幌本体より先に生成する既存の評価順を維持する。
export const {
  sapporoLandmarkGroup,
  snowMat,
  tvTower,
  clockTower,
  snowCastle,
  snowDaruma,
  snowSlide,
  whiskyCorner,
  toyohiraRiver,
  moiwa,
  akarenga,
  brickChimney,
  updateSapporoLandmarks,
} = buildSapporoLandmarks({
  sharedMat,
  createSignTexture,
  makeHDRNeonMat,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList,
  sapporoCourse,
  SAPPORO_LANDMARK_POS,
  SAPPORO_SECTIONS,
});
