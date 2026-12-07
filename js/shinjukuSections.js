// 新宿ナイトクルーズ：1周4.8km。区間境界は街区周期480mに合わせる。
import { CONFIG } from './config.js';

export const SHINJUKU_LAP = CONFIG.LAP_DISTANCE_BY_LOCATION.shinjuku;
export const SHINJUKU_OGUARD_POSITION = 4530;
// 都市高速の高架（landmarks/expressway.js と同じ位置）
export const SHINJUKU_EXPRESSWAY_DIP = 1970;
// 実際の地理より走行中の見え方を優先。交差道路の間の街区に収める。
export const SHINJUKU_STREET_LANDMARKS = {
  lumine: { distance: 2010, side: -1, halfDepth: 24 },
  newoman: { distance: 2250, side: -1, halfDepth: 25 },
  isetan: { distance: 2610, side: 1, halfDepth: 38 },
  // 3Dビジョン・ゴジラ広場は index.js の PLACE と同じ周回位置。沿道ビルを退かせて見通しを確保する。
  vision: { distance: 3000, side: 1, halfDepth: 12 },
  kinokuniya: { distance: 2755, side: 1, halfDepth: 12 },
  takano: { distance: 2845, side: 1, halfDepth: 11 },
  nakamuraya: { distance: 2935, side: 1, halfDepth: 11 },
  stationWest: { distance: 1480, side: -1, halfDepth: 45 },
  stationEast: { distance: 2460, side: 1, halfDepth: 42 },
  undergroundWest: { distance: 2310, side: -1, halfDepth: 12 },
  undergroundEast: { distance: 2350, side: 1, halfDepth: 12 },
  hanazono: { distance: 3210, side: -1, halfDepth: 38 },
  godzilla: { distance: 3960, side: -1, halfDepth: 24 },
  goldenGai: { distance: 3690, side: -1, halfDepth: 52 },
  omoide: { distance: 4650, side: -1, halfDepth: 52 },
  // ルミネ・ニュウマンを避けた高架位置。橋脚と高架が通る両側の街区を空ける。
  expresswayL: { distance: SHINJUKU_EXPRESSWAY_DIP, side: -1, halfDepth: 9 },
  expresswayR: { distance: SHINJUKU_EXPRESSWAY_DIP, side: 1, halfDepth: 9 },
  southRailL: { distance: 2295, side: -1, halfDepth: 7 },
  southRailR: { distance: 2295, side: 1, halfDepth: 7 }
};

export function shinjukuLandmarkOccupies(distance, x) {
  for (const key in SHINJUKU_STREET_LANDMARKS) {
    const site = SHINJUKU_STREET_LANDMARKS[key];
    const delta = wrapShinjuku(distance - site.distance + SHINJUKU_LAP / 2) - SHINJUKU_LAP / 2;
    // 一般ビルの半奥行きと看板の張り出しも空け、低層景観を遮らない。
    if (x * site.side > 0 && Math.abs(delta) < site.halfDepth + 20) return true;
  }
  return false;
}
export const SHINJUKU_SECTIONS = [
  { key: 'west', label: 'NISHI-SHINJUKU', name: '西新宿・高層ビル街', start: 0, end: 960, curve: -0.00024, slope: 0.000025 },
  { key: 'westStation', label: 'WEST EXIT', name: '新宿駅西口', start: 960, end: 1920, curve: 0.00038, slope: 0.000045 },
  { key: 'south', label: 'SOUTH EXIT', name: '新宿駅南口', start: 1920, end: 2400, curve: -0.00020, slope: -0.000015 },
  { key: 'east', label: 'EAST EXIT', name: '新宿駅東口', start: 2400, end: 3360, curve: 0.00012, slope: 0.00001 },
  { key: 'kabuki', label: 'KABUKICHO', name: '歌舞伎町', start: 3360, end: 4320, curve: 0, slope: 0 },
  { key: 'guard', label: 'SHINJUKU O-GUARD', name: '新宿大ガード', start: 4320, end: 4800, curve: -0.00038, slope: -0.00002 }
];

export function wrapShinjuku(d) {
  return ((d % SHINJUKU_LAP) + SHINJUKU_LAP) % SHINJUKU_LAP;
}

export function shinjukuSectionAt(d) {
  const distance = wrapShinjuku(d);
  for (let i = 0; i < SHINJUKU_SECTIONS.length; i++) {
    if (distance < SHINJUKU_SECTIONS[i].end) return SHINJUKU_SECTIONS[i];
  }
  return SHINJUKU_SECTIONS[0];
}

const curvature = { curveX: 0, slopeY: 0 };
export function computeShinjukuCurvature(d) {
  const distance = wrapShinjuku(d);
  const section = shinjukuSectionAt(distance);
  const index = SHINJUKU_SECTIONS.indexOf(section);
  const prev = SHINJUKU_SECTIONS[(index + SHINJUKU_SECTIONS.length - 1) % SHINJUKU_SECTIONS.length];
  const t = Math.min(1, (distance - section.start) / 120);
  const blend = t * t * (3 - 2 * t);
  curvature.curveX = prev.curve + (section.curve - prev.curve) * blend;
  curvature.slopeY = prev.slope + (section.slope - prev.slope) * blend;
  // 都市高速をくぐる：手前 170m で下り、くぐった先で上る（S字の勾配）
  const dip = (distance - (SHINJUKU_EXPRESSWAY_DIP - 170)) / 300;
  if (dip > 0 && dip < 1) curvature.slopeY += -0.00011 * Math.sin(dip * Math.PI * 2);
  return curvature;
}

// 建物の奥行きを含めて後方へ抜けてから非表示にする。
export function placeInShinjuku(object, coursePosition, distance, behind = 100) {
  let relative = wrapShinjuku(coursePosition - distance);
  if (relative > SHINJUKU_LAP - behind) relative -= SHINJUKU_LAP;
  object.visible = relative < 720;
  object.position.z = -relative;
}
