// =========================================================================
// 湾岸お台場：セクション専用ランドマーク（旧 bayshoreLandmarks.js）の組み立てと更新
//   S1 芝浦  : 倉庫ディスコ「WAREHOUSE 89」（夜空を薙ぐレーザー）
//   S6 有明  : 逆ピラミッドのコンベンションホール
//   S7 トンネル: 東京港トンネル（坑口・白タイル壁・ナトリウム灯・換気塔）
//   S8 湾岸線: コンテナターミナル（ガントリークレーン＆コンテナ）
// いずれも周回距離上の固定位置に置き、表示範囲外では visible=false。
// buildSectionLandmarks() の呼び出し列がそのまま生成順。互換窓口 js/bayshoreLandmarks.js が1回だけ呼ぶ。
// =========================================================================
import * as THREE from 'three';
import { LANDMARK_COURSE_POS, placeOnCourse } from '../../../bayshoreSections.js';
import { buildTunnel, updateTunnel, TUNNEL_START, TUNNEL_LEN } from './tunnel.js';
import { buildWarehouseDisco, updateWarehouseDisco } from './warehouseDisco.js';
import { buildConventionHall } from './conventionHall.js';
import { buildContainerTerminal, TERMINAL_LEN } from './containerTerminal.js';

export function buildSectionLandmarks() {
  const group = new THREE.Group();
  const ctx = { group };
  const tunnel = buildTunnel(ctx);              // トンネル演出（tunnelFx）への登録もここ
  const warehouse = buildWarehouseDisco(ctx);
  const convention = buildConventionHall(ctx);
  const terminal = buildContainerTerminal(ctx);
  return { group, tunnel, warehouse, convention, terminal };
}

// 毎フレーム更新（呼び出し順は元の updateBayshoreLandmarks と同じ）
export function updateSectionLandmarks(parts, dt, elapsed, lapD) {
  placeOnCourse(parts.tunnel.tunnelGroup, TUNNEL_START, lapD, TUNNEL_LEN + 60);
  placeOnCourse(parts.warehouse.warehouseDisco, LANDMARK_COURSE_POS.warehouse, lapD, 60);
  placeOnCourse(parts.convention.conventionHall, LANDMARK_COURSE_POS.convention, lapD, 70);
  placeOnCourse(parts.terminal.containerTerminal, LANDMARK_COURSE_POS.terminal, lapD, TERMINAL_LEN + 40);

  updateTunnel(parts.tunnel, elapsed);
  updateWarehouseDisco(parts.warehouse, elapsed);
}
