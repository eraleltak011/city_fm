// =========================================================================
// お台場の地上区間（台場〜有明）の街路：信号交差点・ペデストリアンデッキ・歩行者
//   新宿の街路（交差点・歩道橋・歩行者）を参考に、湾岸の高架と吊り橋のあいだにある
//   地上区間へ「街の中を走る」密度を足す。配置は layout.js（周回距離の固定位置）。
//   buildStreets() の呼び出し列がそのまま生成順。
// =========================================================================
import { buildIntersections, updateIntersections } from './intersections.js';
import { buildDecks, updateDecks } from './decks.js';
import { buildPedestrians, updatePedestrians } from './pedestrians.js';

export function buildStreets(ctx) {
  const intersections = buildIntersections(ctx);
  const decks = buildDecks(ctx);
  const pedestrians = buildPedestrians(ctx);
  return { intersections, decks, pedestrians };
}

export function updateStreets(streets, lapD, elapsed) {
  updateIntersections(streets.intersections, lapD, elapsed);
  updateDecks(streets.decks, lapD);
  updatePedestrians(streets.pedestrians, elapsed);
}
