// 道路形式の区間別構造の共通定数・補助（純粋関数のみ）
import { BAYSHORE_SECTIONS } from '../../../bayshoreSections.js';

export const SEG_PER_M = 1 / 8; // 曲率シェーダー追従用のZ分割密度
export const WATER_Y = -3.4;

// 連続する ground 区間をまとめる
export function collectRuns(roadType) {
  const runs = [];
  for (const sec of BAYSHORE_SECTIONS) {
    const last = runs[runs.length - 1];
    if (sec.road !== roadType) continue;
    if (last && last.end === sec.start) last.end = sec.end;
    else runs.push({ start: sec.start, end: sec.end });
  }
  return runs;
}
