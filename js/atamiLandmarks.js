// =========================================================================
// 熱海：区間専用ランドマーク（周回位置固定）
//   熱海港   : 親水公園ムーンテラス（海上デッキ・白いアーチ回廊・三日月モニュメント・愛の鐘）
//   サンビーチ: ツインタワーの大型リゾートホテル（スカイブリッジ・王冠形の屋上装飾）
//   錦ヶ浦   : 岩山を抜ける錦ヶ浦トンネル（吹付けコンクリートの山岳トンネル）
//   ニューアカオ: 断崖から海へ降りていく巨大なクリフサイドホテル
// =========================================================================

import * as THREE from 'three';
import {
  sharedMat,
  createSignTexture,
  createOnsenHotelMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { atamiCourse, ATAMI_LANDMARK_POS } from './atamiSections.js';
import { createTunnel } from './tunnelBuilder.js';
import { registerTunnel } from './tunnelFx.js';

import { buildAtamiLandmarks } from './locations/atami/landmarks/index.js';

// 既存と同じ評価タイミングで1回だけ生成する互換窓口。
export const {
  atamiLandmarkGroup,
  newAkao,
  moonTerrace,
  bayResort,
  atamiTunnelGroup,
  updateAtamiLandmarks,
} = buildAtamiLandmarks({
  sharedMat,
  createSignTexture,
  createOnsenHotelMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList,
  atamiCourse,
  ATAMI_LANDMARK_POS,
  createTunnel,
  registerTunnel,
});
