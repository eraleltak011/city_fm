// =========================================================================
// 熱海コース・セクション定義（1周 3,000m）
// 熱海駅前・温泉街 → 熱海港・親水公園 → 熱海サンビーチ → 錦ヶ浦（崖・トンネル）
// → ニューアカオ → 相模湾の海岸線 → 温泉街へ帰還
// =========================================================================

import { CONFIG } from './config.js';
import { makeCourse } from './course.js';

export const ATAMI_LAP = CONFIG.LAP_DISTANCE_BY_LOCATION.atami;

// shore : 海側の地形（promenade=護岸プロムナード / beach=砂浜 / cliff=断崖 / coast=消波ブロックの海岸）
// town  : 沿道の土産物屋・ホテルを出すか
// hillside: 斜面中腹の大型ホテル群を出すか
// steam : 湯けむりを出すか / palms: ヤシ並木を出すか
// rockWall: 道路右側に法枠の岩壁を立てるか
export const ATAMI_SECTIONS = [
  {
    key: 'station', label: 'ATAMI ONSEN', name: '熱海駅前・温泉街',
    start: 0, end: 550, shore: 'promenade', town: true, hillside: true, steam: true, palms: false,
    curve: () => 0.00022,
    slope: () => 0.00005
  },
  {
    key: 'port', label: 'ATAMI PORT', name: '熱海港・親水公園',
    start: 550, end: 1000, shore: 'promenade', town: true, hillside: true, steam: true, palms: true,
    curve: (t) => -0.00026 * Math.sin(Math.PI * t),
    slope: () => 0.00002
  },
  {
    key: 'beach', label: 'SUN BEACH', name: '熱海サンビーチ',
    start: 1000, end: 1550, shore: 'beach', town: true, hillside: true, steam: true, palms: true,
    curve: () => 0.00008,
    slope: () => 0.00003
  },
  {
    key: 'nishikigaura', label: 'NISHIKIGAURA', name: '錦ヶ浦',
    start: 1550, end: 1950, shore: 'cliff', town: false, hillside: false, steam: false, palms: false, rockWall: true,
    curve: (t) => Math.sin(t * Math.PI * 3) * 0.00048,
    slope: () => 0.00008
  },
  {
    key: 'akao', label: 'NEW SAZANAMI', name: 'ニューさざなみ',
    start: 1950, end: 2450, shore: 'cliff', town: false, hillside: false, steam: false, palms: false, rockWall: true,
    curve: () => 0.00030,
    slope: () => 0.00002
  },
  {
    key: 'coast', label: 'SAGAMI BAY', name: '相模湾の海岸線',
    start: 2450, end: 3000, shore: 'coast', town: false, hillside: true, steam: false, palms: false,
    curve: (t) => Math.sin(t * Math.PI * 2 + 0.6) * 0.00042,
    slope: () => -0.00001
  }
];

// ランドマークの周回位置（m）
export const ATAMI_LANDMARK_POS = {
  fishingHut1: 620,
  fishingHut2: 1080,
  bathhouse: 390,
  moonTerrace: 760,
  breakwater: 900,
  omiyaPine: 1180,
  bayResort: 1330,
  castle: 1460,
  tunnelStart: 1700,
  tunnelEnd: 1860,
  akao: 2150
};

export const atamiCourse = makeCourse(ATAMI_SECTIONS, ATAMI_LAP, { minSlope: -0.00002 });

export function computeAtamiCurvature(lapDistance) {
  return atamiCourse.computeCurvature(lapDistance);
}
