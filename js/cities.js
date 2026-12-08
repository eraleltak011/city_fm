// =========================================================================
// 4つの街（起動時に1回だけ組み立てる）
//   並び順がそのまま生成順（Object3D・材質・テクスチャの id 順、乱数の消費順）。
//   お台場 → 新宿 → 熱海 → 札幌。新しい街は最後に足す。
//
//   どの街も同じ形で返す:
//     group                 街のルート（表示中の街だけ visible）
//     update(dt, elapsed, dz, beatEnergy, now)  毎フレームの更新（表示中の街だけ呼ぶ）
//   街によってあるもの:
//     sectionKey(lapD)      区間ごとの空気の色（districtGrade）に使う区間名
//     pedestrians           雨・雪で傘を開く歩行者
//     applyMood(mood)       ムード切替時の街ごとの材質（濡れた路面など）。表示中でなくても呼ぶ
//     leave()               ほかの街へ切り替えたとき
//     noCurveMeshes         曲率シェーダーの対象外にするメッシュ（お台場の遠景）
//     moonRoad / setDaylight / redrawVision  熱海・新宿の固有の操作
//     skyGlow               地平線の街明かりの強さの倍率（environment.js の空。既定 1）
//     farSkyline            遠景のビル群 { sides, near, far, minH, maxH, density, rise }（farCity.js）
//     farTraffic            遠景の車の光の横の道路 { roads: [{ x, y }] }（farTraffic.js）
//     roadReflectors        ガードレールの視線誘導標 { x: [...], y }（roadStuds.js）
// =========================================================================
import { createBayshore } from './locations/bayshore/index.js';
import { createShinjuku } from './locations/shinjuku/index.js';
import { createAtami } from './locations/atami/index.js';
import { createSapporo } from './locations/sapporo/index.js';

export const cities = {
  bayshore: createBayshore(),
  shinjuku: createShinjuku(),
  atami: createAtami(),
  sapporo: createSapporo()
};
