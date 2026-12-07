// =========================================================================
// 新宿（Shinjuku）の組み立てと毎フレーム更新
//   buildShinjuku() の呼び出し列が、そのまま生成順（Object3D / 材質 / テクスチャの id 順）。
//   新しい部品は既存の呼び出しの「後ろ」に足すこと（README.md 参照）。
//   互換窓口 js/shinjuku.js が元の評価タイミングでこれを1回だけ呼ぶ。
// =========================================================================
import * as THREE from 'three';
import { state } from '../../state.js';
import { placeInShinjuku, wrapShinjuku, SHINJUKU_LAP } from '../../shinjukuSections.js';
import { aviationBeaconMat } from '../../materials.js';
import { scene } from '../../graphics.js';
import { buildStreetLandmarks, updateStreetLandmarks } from './landmarks/index.js';
import { buildSidewalks, buildIntersections, updateSidewalks, updateIntersections } from './streets.js';
import { buildKabukiArch } from './landmarks/kabukicho.js';
import { buildPedestrians, updatePedestrians } from './pedestrians.js';
import { buildRoadsideBuildings, updateRoadsideBuildings } from './buildings/index.js';
import { buildGodzilla, updateGodzilla } from './landmarks/godzilla.js';
import { buildVision, drawVision } from './landmarks/vision.js';
import { buildTowers } from './landmarks/towers.js';
import { buildSideStreets, updateSideStreets } from './sideStreets.js';
import { buildFootbridges, updateFootbridges } from './footbridges.js';
import { MOBILE_LOD } from './mobileLod.js';

// 超高層の遠景：都庁（＋西新宿の高層ビル群）・コクーン・通信塔は、手前 3,000m から街の奥に見せる。
//   SKY_FAR より遠いあいだは SKY_FAR の位置に立たせ（遠くの山のようにほとんど動かない）、
//   そこから近づくにつれ本来の位置へ。霧は遠いほど薄く（uFogScale）、SKY_NEAR で普通の霧に戻る。
// （西新宿のビル群は都庁より最大170m奥にあるので、カメラの描画限界 900m に収まる SKY_FAR にする）
const SKY_AHEAD = 3000, SKY_FAR = 700, SKY_NEAR = 340, SKY_FAR_FOG = 0.32;
function placeSkylineTower(object, coursePosition, lapDistance, behind) {
  let relative = wrapShinjuku(coursePosition - lapDistance);
  if (relative > SHINJUKU_LAP - behind) relative -= SHINJUKU_LAP;
  object.visible = relative < SKY_AHEAD;
  object.position.z = -Math.min(relative, SKY_FAR);
  const t = Math.min(1, Math.max(0, (relative - SKY_NEAR) / (SKY_FAR - SKY_NEAR)));
  object.userData.fogScale.value = 1 - (1 - SKY_FAR_FOG) * t * t * (3 - 2 * t);
}

// 3Dビジョンの描き直し間隔（ms）。スマホはキャンバス描画の負荷を下げる
const VISION_INTERVAL = MOBILE_LOD ? 100 : 65;

// 周回距離上の固定位置（m）と、後方へ抜けてから消すまでの距離
const PLACE = {
  tocho: [570, 160],
  cocoon: [810, 120],
  docomo: [2190, 150],
  vision: [3000, 100],
  kabukiArch: [3460, 100],
  godzilla: [3960, 140]
};

export function buildShinjuku() {
  // 1. 区間専用景観（旧 shinjukuLandmarks.js。街本体より先に作られていた）
  const landmarks = buildStreetLandmarks();

  // 2. 街のルート
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  group.add(landmarks.group);
  const ctx = { group };

  // 3. 街路・街区・交差点
  const sidewalks = buildSidewalks(ctx);
  const streets = buildIntersections(ctx, sidewalks.sidewalkMat);

  // 4. 歌舞伎町アーチ・歩行者・沿道ビル
  const kabukiArch = buildKabukiArch(ctx);
  const pedestrians = buildPedestrians(ctx);
  const buildings = buildRoadsideBuildings(ctx);

  // 5. 主役ランドマーク
  const godzilla = buildGodzilla(ctx);
  const vision = buildVision(ctx);
  const towers = buildTowers(ctx);

  // 6. 運転席から見える奥行き：交差点の横道の谷間と、本線をまたぐ歩道橋
  const sideStreets = buildSideStreets(ctx);
  const footbridges = buildFootbridges(ctx);

  return { group, landmarks, sidewalks, streets, kabukiArch, pedestrians, buildings, godzilla, vision, towers,
    sideStreets, footbridges };
}

// 3Dビジョンの描き直し（エリア切替・起動時にも外から呼ばれる）
export function updateVision(city, elapsed, beat) {
  drawVision(city.vision, elapsed, beat);
}

// ビジョンの描き直し間隔の計測（街を切り替えても保持される）
let lastVisionTime = 0;

// 新宿アニメーション更新（呼び出し順は元の updateShinjuku と同じ）
export function updateShinjuku(city, dt, elapsed, dz, beatEnergy, now) {
  const WRAP_LIMIT = 60;
  const lapD = state.lapDistance;

  // すべての街区歩道・建造物・交差点を同一基準（LOOP_DEPTH=480, WRAP_LIMIT=60）で完全同期ラップ
  // （交差点の滑りや街区とのズレ・干渉を完全排除し、交差点位置を街区に恒久固定）
  updateSidewalks(city.sidewalks.blocks, dz, WRAP_LIMIT);
  updateRoadsideBuildings(city.buildings, dz, WRAP_LIMIT);
  updateIntersections(city.streets, elapsed, dz, WRAP_LIMIT);
  updateSideStreets(city.sideStreets, dz, WRAP_LIMIT);

  placeSkylineTower(city.towers.tocho, PLACE.tocho[0], lapD, PLACE.tocho[1]);
  placeSkylineTower(city.towers.cocoon, PLACE.cocoon[0], lapD, PLACE.cocoon[1]);
  placeSkylineTower(city.towers.docomo, PLACE.docomo[0], lapD, PLACE.docomo[1]);
  for (let i = 0; i < city.towers.beaconMats.length; i++) city.towers.beaconMats[i].color.copy(aviationBeaconMat.color);
  placeInShinjuku(city.vision.visionBuilding, PLACE.vision[0], lapD, PLACE.vision[1]);
  placeInShinjuku(city.kabukiArch, PLACE.kabukiArch[0], lapD, PLACE.kabukiArch[1]);
  placeInShinjuku(city.godzilla.godzillaPlaza, PLACE.godzilla[0], lapD, PLACE.godzilla[1]);
  updateStreetLandmarks(city.landmarks, lapD, elapsed);
  updateFootbridges(city.footbridges, lapD);

  updatePedestrians(city.pedestrians, elapsed);
  updateGodzilla(city.godzilla, elapsed);

  if (city.vision.visionBuilding.visible && now - lastVisionTime > VISION_INTERVAL) {
    updateVision(city, elapsed, beatEnergy);
    lastVisionTime = now;
  }
}
