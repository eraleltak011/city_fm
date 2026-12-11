// 新宿（Shinjuku）の組み立てと毎フレーム更新
//   buildShinjuku() の呼び出し列が、そのまま生成順（Object3D / 材質 / テクスチャの id 順）。
//   新しい部品は既存の呼び出しの「後ろ」に足すこと（README.md 参照）。
//   js/cities.js がこの街を初めて表示するときに createShinjuku() を1回だけ呼ぶ。
import * as THREE from 'three';
import { state } from '../../state.js';
import { placeInShinjuku, wrapShinjuku, SHINJUKU_LAP, shinjukuSectionAt, SHINJUKU_STREET_LANDMARKS } from '../../shinjukuSections.js';
import { showDistrictTitle } from '../../districtGrade.js';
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
import { buildStreetLife, updateStreetLife } from '../streetLife.js';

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

function buildShinjuku() {
  // 1. 区間専用景観（街本体より先に作る）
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

  // 歩道ぞいの地上の明かり（自販機・置き看板・光だまり）。交差点の開口（周回位置 120m ごと）は避ける
  const notCrossing = lap => Math.abs((((lap % 120) + 120) % 120) - 30) > 14;
  const streetLife = buildStreetLife(ctx, [
    // 木の立て看板は思い出横丁の店先（左側・±48m）だけ
    { x: -16.2, boardX: -16.4, y: 0.31, side: -1, allow: notCrossing, seed: 1,
      boards: lap => Math.abs(wrapShinjuku(lap) - SHINJUKU_STREET_LANDMARKS.omoide.distance) < 48 },
    { x: 16.2, boardX: 16.4, y: 0.31, side: 1, allow: notCrossing, seed: 2 }
  ]);
  return { group, landmarks, sidewalks, streets, kabukiArch, pedestrians, buildings, godzilla, vision, towers, streetLife,
    sideStreets, footbridges };
}

// 3Dビジョンの描き直し（エリア切替・起動時にも外から呼ばれる）
function updateVision(city, elapsed, beat) {
  drawVision(city.vision, elapsed, beat);
}

// ビジョンの描き直し間隔の計測（街を切り替えても保持される）
let lastVisionTime = 0;

// 新宿アニメーション更新（呼び出し順は元の updateShinjuku と同じ）
function updateShinjuku(city, dt, elapsed, dz, beatEnergy, now) {
  const WRAP_LIMIT = 60;
  const lapD = state.lapDistance;

  // すべての街区歩道・建造物・交差点を同一基準（LOOP_DEPTH=480, WRAP_LIMIT=60）で完全同期ラップ
  // （交差点の滑りや街区とのズレ・干渉を完全排除し、交差点位置を街区に恒久固定）
  updateSidewalks(city.sidewalks.blocks, dz, WRAP_LIMIT);
  updateStreetLife(city.streetLife, dz, lapD);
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

// 区間タイトル：街に入った最初のフレームは出さず、区間が変わったときだけ出す（街を出ると忘れる）
let lastSectionKey = null;
function updateSectionTitle(lapD) {
  const sec = shinjukuSectionAt(lapD);
  if (lastSectionKey !== null && sec.key !== lastSectionKey && state.isStarted) {
    showDistrictTitle('shinjuku', sec.label, sec.name);
  }
  lastSectionKey = sec.key;
}

// 街の窓口（js/cities.js の4都市で共通の形）
export function createShinjuku() {
  const city = buildShinjuku();
  return {
    group: city.group,
    pedestrians: city.pedestrians,
    // 3Dビジョン（visionBuilding・visionTex。長時間走行の検証でも見る）
    vision: city.vision,
    // 区間ごとの空気の色（districtGrade）に使う区間名
    sectionKey: lapD => shinjukuSectionAt(lapD).key,
    // 夜景（js/farCity.js・farTraffic.js・environment.js の空）：両側に高層の街、左奥に首都高
    skyGlow: 1.2,
    farSkyline: { sides: [-1, 1], near: 120, far: 430, minH: 35, maxH: 190, density: 1.2 },
    farTraffic: { roads: [{ x: -88, y: 12 }, { x: 150, y: 0.7 }] },
    // 走行中に差し替える材質（区間ごとの地名標識）。ロード中の下描きで一緒に用意する
    warmMaterials: city.streets.districtSignMats,
    // 3Dビジョンを今の時刻で描き直す（起動時・エリア切替時）
    redrawVision() { updateVision(city, 0, 0); },
    applyMood(m) { city.sidewalks.sidewalkMat.roughness = m.showRain ? 0.14 : 0.55; },
    leave() { lastSectionKey = null; },
    update(dt, elapsed, dz, beatEnergy, now) {
      updateSectionTitle(state.lapDistance);
      updateShinjuku(city, dt, elapsed, dz, beatEnergy, now);
    }
  };
}
