// =========================================================================
// 熱海：区間ごとの海側地形（周回位置固定）
//   promenade : 護岸プロムナード（タイル舗装・手すり・護岸ネオン）  … 温泉街・港・サンビーチ
//   beach     : ライトアップされたサンビーチ＆波打ち際              … サンビーチ
//   cliff     : 錦ヶ浦の断崖（岩の斜面・白波・岩礁）＋右手の法枠岩壁 … 錦ヶ浦・ニューアカオ
//   coast     : 低い護岸＋消波ブロック（テトラポッド）                … 相模湾の海岸線
// =========================================================================

import * as THREE from 'three';
import { mergeGeos, makeHDRNeonMat } from './materials.js';
import { atamiCourse } from './atamiSections.js';

import { buildAtamiTerrain } from './locations/atami/terrain/index.js';

// 既存と同じ評価タイミングで1回だけ生成する互換窓口。
export const {
  atamiTerrainGroup,
  surfFoamMat,
  setAtamiWet,
  updateAtamiTerrain,
} = buildAtamiTerrain({
  mergeGeos,
  makeHDRNeonMat,
  atamiCourse,
});
