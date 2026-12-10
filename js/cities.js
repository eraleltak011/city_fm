// =========================================================================
// 4つの街（選んだ街だけ、初めて表示するときに1回だけ組み立てる）
//   起動時は最初の街だけ作り、ほかの街はエリアを切り替えたときに ensureCity で作る
//   （起動時間・メモリの節約。作った街は捨てずに持ち続ける）。
//   作った直後に main.js が登録した setCitySetup の処理（建物の量感・曲率シェーダー）を掛ける。
//   cities には作った街だけが入る（for…in で回すと作った街だけ）。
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

const CREATORS = {
  bayshore: createBayshore,
  shinjuku: createShinjuku,
  atami: createAtami,
  sapporo: createSapporo
};
export const CITY_KEYS = Object.keys(CREATORS);
export const isCityKey = (key) => Object.hasOwn(CREATORS, key ?? '');

export const cities = {};
let setup = null;
export function setCitySetup(fn) { setup = fn; }

// 街を（まだなら）作って返す。作った街は非表示で始まる（表示は sceneSettings.commitLocation）
export function ensureCity(key) {
  if (cities[key]) return cities[key];
  const city = CREATORS[key]();
  city.group.visible = false;
  cities[key] = city;
  if (setup) setup(city, key);
  return city;
}
