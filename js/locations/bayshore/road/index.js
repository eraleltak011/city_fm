// =========================================================================
// 湾岸お台場：道路形式の区間別構造（旧 bayshoreRoad.js）の組み立てと更新
//   ground : 台場〜有明の地上区間（埋立地の地盤・歩道・街路樹・街灯・護岸プロムナード）
//            区間の入口は海面から地盤が立ち上がる盛土スロープで高架からの接地を表現
//   loop   : 芝浦ループの外周遮音壁＋矢羽根（シェブロン）標識
//   wangan : 羽田へ降りていく低空進入の旅客機
// buildRoad() の呼び出し列がそのまま生成順。互換窓口 js/bayshoreRoad.js が1回だけ呼ぶ。
// =========================================================================
import * as THREE from 'three';
import { LANDMARK_COURSE_POS, placeOnCourse } from '../../../bayshoreSections.js';
import { buildGroundRuns } from './ground.js';
import { buildLoopWall, LOOP_LEN } from './loopWall.js';
import { buildApproachPlane, updateApproachPlane } from './approachPlane.js';

export function buildRoad() {
  const group = new THREE.Group();
  const ctx = { group };
  const ground = buildGroundRuns(ctx);
  const loop = buildLoopWall(ctx);
  const plane = buildApproachPlane(ctx);
  return { group, ground, loop, plane };
}

// 毎フレーム更新（呼び出し順は元の updateBayshoreRoad と同じ）
export function updateRoad(parts, dt, elapsed, lapD) {
  const groundRuns = parts.ground.groundRuns;
  for (let i = 0; i < groundRuns.length; i++) {
    const r = groundRuns[i];
    placeOnCourse(r.group, r.start, lapD, r.len + 60);
  }
  placeOnCourse(parts.loop.loopWall, LANDMARK_COURSE_POS.loopWall, lapD, LOOP_LEN + 40);

  updateApproachPlane(parts.plane, elapsed, lapD);
}
