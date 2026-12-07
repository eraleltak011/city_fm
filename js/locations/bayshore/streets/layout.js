// =========================================================================
// お台場の地上区間（台場〜有明）の街路レイアウト（データと純粋関数のみ）
//   新宿の「交差点・歩道橋・歩行者」を参考に、埋立地の広い街路として配置する。
//   周回距離は既存ランドマーク・沿道施設と重ならない位置を選んである（README.md 参照）。
// =========================================================================
import { wrapLap } from '../../../bayshoreSections.js';

// 信号交差点（右＝埋立地側へ伸びるT字路。左は護岸プロムナードなので横断歩道だけ）
export const BAYSHORE_INTERSECTIONS = [
  { coursePos: 1580, name: '台場', sub: 'DAIBA' },
  { coursePos: 2140, name: '青海一丁目', sub: 'AOMI 1-CHOME' },
  { coursePos: 2330, name: '青海二丁目', sub: 'AOMI 2-CHOME' },
  { coursePos: 2690, name: '有明', sub: 'ARIAKE' },
  { coursePos: 3030, name: '有明二丁目', sub: 'ARIAKE 2-CHOME' }
];

// 本線をまたぐペデストリアンデッキ（[周回距離, 青看板, 補助文字]）
export const BAYSHORE_DECKS = [
  { coursePos: 1700, name: 'お台場海浜公園', sub: '← ODAIBA SEASIDE PARK' },
  { coursePos: 2260, name: '青海駅・観覧車', sub: 'AOMI STA. →' },
  { coursePos: 2850, name: '有明・東京港トンネル', sub: 'ARIAKE / TUNNEL ↑' }
];

// 交差道路の半幅（本線方向 z）と、横道の奥行き（x）
export const CROSS_HALF = 9;
export const CROSS_END_X = 84;

// 沿道ホテルの退避（[周回距離, 半径]）。交差道路と横道の建物の分
export const STREET_HOTEL_CLEARANCE = BAYSHORE_INTERSECTIONS.map(s => [s.coursePos, 28]);

// 周回距離 d が交差点・デッキの近く（margin m 以内）か。
// ガントリーの柱・街路樹・街灯がデッキや横断歩道と重ならないよう退避させるのに使う。
export function nearBayshoreStreet(d, margin) {
  const x = wrapLap(d);
  for (const s of BAYSHORE_INTERSECTIONS) if (Math.abs(x - s.coursePos) < CROSS_HALF + margin) return true;
  for (const s of BAYSHORE_DECKS) if (Math.abs(x - s.coursePos) < margin + 4) return true;
  return false;
}
