// =========================================================================
// 札幌コース・セクション定義（1周 3,200m）
// 札幌駅前通（時計台）→ 大通公園（テレビ塔・雪まつり）→ すすきの（ネオン街）
// → 豊平川（豊平橋・藻岩山）→ 北3条通（赤れんが庁舎）→ 北大通 → 札幌駅前へ帰還
// =========================================================================

import { CONFIG } from './config.js';
import { makeCourse } from './course.js';

export const SAPPORO_LAP = CONFIG.LAP_DISTANCE_BY_LOCATION.sapporo;

// left / right : 道路の左右に並べる街並み
//   office = オフィスビル街 / neon = すすきのの雑居ビル / house = 雪国の低層住宅
//   park   = 大通公園（雪原・イルミネーション、奥に向かいの街並み） / none = 何も出さない
// ground : 地盤・歩道・雪山（路肩の排雪）を出すか（豊平川の橋の上は false）
// ginkgo : イチョウ並木（雪化粧）を出すか
export const SAPPORO_SECTIONS = [
  {
    key: 'station', label: 'SAPPORO STA.', name: '札幌駅前通・時計台',
    start: 0, end: 520, left: 'office', right: 'office', ground: true, ginkgo: false,
    curve: () => 0.00004,
    slope: () => 0.00002
  },
  {
    key: 'odori', label: 'ODORI PARK', name: '大通公園・さっぽろ雪まつり',
    start: 520, end: 1120, left: 'park', right: 'office', ground: true, ginkgo: false,
    curve: (t) => -0.00016 * Math.sin(Math.PI * t),
    slope: () => 0.00001
  },
  {
    key: 'susukino', label: 'SUSUKINO', name: 'すすきの',
    start: 1120, end: 1700, left: 'neon', right: 'neon', ground: true, ginkgo: false,
    curve: () => 0.00009,
    slope: () => 0.00002
  },
  {
    key: 'toyohira', label: 'TOYOHIRA RIVER', name: '豊平川・豊平橋',
    start: 1700, end: 2060, left: 'none', right: 'none', ground: false, ginkgo: false, dip: true,
    curve: (t) => 0.00018 * Math.sin(Math.PI * t),
    slope: (t) => 0.00009 * Math.cos(Math.PI * t)
  },
  {
    key: 'akarenga', label: 'AKARENGA', name: '北3条通・赤れんが庁舎',
    start: 2060, end: 2620, left: 'office', right: 'office', ground: true, ginkgo: true,
    curve: (t) => 0.00024 * Math.sin(Math.PI * t),
    slope: () => 0.00002
  },
  {
    key: 'kita', label: 'KITA ODORI', name: '北大通・雪の住宅街',
    start: 2620, end: 3200, left: 'house', right: 'office', ground: true, ginkgo: true,
    curve: (t) => -0.00014 * Math.sin(Math.PI * 2 * t),
    slope: () => 0.00001
  }
];

// ランドマークの周回位置（m）
export const SAPPORO_LANDMARK_POS = {
  clockTower: 360,
  tvTower: 640,
  snowCastle: 800,
  snowDaruma: 930,
  snowSlide: 1050,
  whiskyCorner: 1210,
  bridgeStart: 1760,
  bridgeEnd: 2000,
  moiwa: 1900,
  akarenga: 2330,
  chimney: 2900
};

export const sapporoCourse = makeCourse(SAPPORO_SECTIONS, SAPPORO_LAP, { minSlope: -0.00002 });

export function computeSapporoCurvature(lapDistance) {
  return sapporoCourse.computeCurvature(lapDistance);
}
