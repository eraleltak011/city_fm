// =========================================================================
// 4つの街（表示中の街だけを持つ）
//   起動時は最初の街だけ作り、エリアを切り替えると新しい街を ensureCity で作って、前の街は
//   disposeCity で捨てる（起動時間・メモリの節約）。共有の材質・テクスチャ（js/materials/pools.js など、
//   読み込み時に作る物）は捨てずに持ち続け、街を作る間に新しく作られた物だけを解放する。
//   作った直後に main.js が登録した setCitySetup の処理（建物の量感・曲率シェーダー）を掛け、
//   捨てるときは setCityTeardown の処理（曲率の除外リストから外す）を呼ぶ。
//   cities には今ある街だけが入る（for…in で回すと今ある街だけ）。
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
//     warmMaterials         走行中に差し替える材質（シーンに無いので、ロード中の下描き prewarmObjects に渡す）
//     warmTextures          走行中に material.map へ差し替えるテクスチャ（同上。捨てるときも一緒に解放する）
// =========================================================================
import { createBayshore } from './locations/bayshore/index.js';
import { createShinjuku } from './locations/shinjuku/index.js';
import { createAtami } from './locations/atami/index.js';
import { createSapporo } from './locations/sapporo/index.js';
import { BufferGeometry, Material, Texture } from 'three';
import { scene } from './graphics.js';
import { removeRoadLightsUnder } from './roadGlow.js';
import { releaseCityReflections } from './reflections.js';
import { releaseWindowLife } from './materials/facade.js';
import { releaseFacadeMaterial } from './materials/facadeMapping.js';
import { clearTunnels } from './tunnelFx.js';

const CREATORS = {
  bayshore: createBayshore,
  shinjuku: createShinjuku,
  atami: createAtami,
  sapporo: createSapporo
};
export const CITY_KEYS = Object.keys(CREATORS);
export const isCityKey = (key) => Object.hasOwn(CREATORS, key ?? '');

export const cities = {};
let setup = null, teardown = null;
export function setCitySetup(fn) { setup = fn; }
export function setCityTeardown(fn) { teardown = fn; }

// three.js の id は作った順の通し番号。街を作る前後の番号で、その街が作った物を見分ける
function nextIds() {
  return { geometry: new BufferGeometry().id, material: new Material().id, texture: new Texture().id };
}

// 街を（まだなら）作って返す。作った街は非表示で始まる（表示は sceneSettings.commitLocation）
export function ensureCity(key) {
  if (cities[key]) return cities[key];
  const from = nextIds();
  const city = CREATORS[key]();
  city.created = { from, to: nextIds() };
  city.group.visible = false;
  cities[key] = city;
  if (setup) setup(city, key);
  return city;
}

// 街の一番上の物（group と、scene 直下に置いた熱海の月の道）
export function cityRoots(city) {
  return city.moonRoad ? [city.group, city.moonRoad] : [city.group];
}

// 街を捨てる：シーンと各登録から外し、その街が作った形状・材質・テクスチャを解放する
export function disposeCity(key) {
  const city = cities[key];
  if (!city) return;
  delete cities[key];
  const roots = cityRoots(city);
  const { from, to } = city.created;
  const own = (kind, item) => item.id >= from[kind] && item.id < to[kind];
  const geometries = new Set(), materials = new Set(), textures = new Set();
  const addMaterial = (mat) => {
    if (!own('material', mat)) return;
    materials.add(mat);
    for (const k in mat) if (mat[k] && mat[k].isTexture && own('texture', mat[k])) textures.add(mat[k]);
    if (mat.uniforms) for (const k in mat.uniforms) {
      const v = mat.uniforms[k].value;
      if (v && v.isTexture && own('texture', v)) textures.add(v);
    }
  };
  for (const root of roots) {
    removeRoadLightsUnder(root);
    root.removeFromParent();
    root.traverse(o => {
      if (o.isInstancedMesh || o.isBatchedMesh) o.dispose();
      if (o.isSkinnedMesh) o.skeleton.dispose();
      // Sprite の形状は three.js が最初の1つを作ったときに全 Sprite 共通で1つだけ作る（ほかの街も使う）ので解放しない
      if (o.geometry && !o.isSprite && own('geometry', o.geometry)) geometries.add(o.geometry);
      const m = o.material;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) addMaterial(mat);
    });
  }
  // 差し替え用で今はメッシュに付いていない材質・テクスチャも、街が作った物なら解放する
  for (const mat of city.warmMaterials ?? []) addMaterial(mat);
  for (const t of city.warmTextures ?? []) if (own('texture', t)) textures.add(t);
  clearTunnels(key);
  if (teardown) teardown(city, key);
  for (const g of geometries) g.dispose();
  for (const mat of materials) {
    releaseCityReflections(mat);
    releaseFacadeMaterial(mat);
    mat.dispose();
    // シェーダーの差し替え（onBeforeCompile）は作った関数の変数ごと街の部品を抱えていることがある。
    // 材質がどこかに残っても街まで残らないように、差し替えを外す
    delete mat.onBeforeCompile;
    delete mat.customProgramCacheKey;
  }
  for (const t of textures) { if (!t.isRenderTargetTexture) { releaseWindowLife(t); t.dispose(); } }
}
