// =========================================================================
// 湾岸お台場（Bayshore）の組み立てと毎フレーム更新
//   左＝海＆観覧車＆メカスタチュー／右＝フジテレビ＆湾岸ビル＆女神像＆吊り橋＆モノレール
//   buildBayshore() の呼び出し列が、そのまま生成順（Object3D / 材質 / テクスチャの id 順）。
//   新しい部品は既存の呼び出しの「後ろ」に足すこと（README.md 参照）。
//   互換窓口 js/bayshore.js が元の評価タイミングでこれを1回だけ呼ぶ。
//   遠景スカイライン・区間ランドマーク・道路形式の構造は、それぞれの互換窓口が先に組み立てて渡す。
// =========================================================================
import * as THREE from 'three';
import { showDistrictTitle } from '../../districtGrade.js';
import { scene } from '../../graphics.js';
import { state, showToast } from '../../state.js';
import { BAYSHORE_SECTIONS, LANDMARK_COURSE_POS, sectionIndexAt, placeOnCourse } from '../../bayshoreSections.js';
import { buildViaduct } from './viaduct.js';
import { buildGantries, updateGantries } from './gantries.js';
import { buildRainbowBridge, updateRainbowLights } from './landmarks/rainbowBridge.js';
import { buildMonorail, updateMonorail } from './monorail.js';
import { buildHotels, updateHotels } from './buildings/hotels.js';
import { buildFujiBuilding } from './landmarks/fuji.js';
import { buildLibertyStatue, updateLibertyStatue } from './landmarks/liberty.js';
import { buildMechaStatue, updateMechaStatue } from './landmarks/mecha.js';
import { buildFerrisWheel, updateFerrisLights, spinFerrisWheel } from './landmarks/ferrisWheel.js';
import { buildTokyoTower, placeTokyoTower } from './landmarks/tokyoTower.js';
import { buildBoats, updateBoats } from './sea/boats.js';
import { buildWaterfront, updateWaterfront } from './landmarks/waterfront.js';
import { buildStreetscape, updateStreetscape } from './streetscape/index.js';
import { buildBuoys, updateBuoys } from './streetscape/buoys.js';
import { buildStreets, updateStreets } from './streets/index.js';
import { buildBayLife, updateBayLife } from './bayLife.js';

// skyline / landmarks / road: { group, update(dt, elapsed, …) }（互換窓口で組み立て済み）
export function buildBayshore({ skyline, landmarks, road }) {
  // 1. 街のルート（先に組み立て済みの遠景・区間ランドマーク・道路構造をこの順で入れる）
  const group = new THREE.Group();
  scene.add(group);
  group.add(skyline.group);
  group.add(landmarks.group);
  group.add(road.group);
  const ctx = { group };

  // 2. 高架・ガントリー・吊り橋・モノレール
  const viaduct = buildViaduct(ctx);
  const gantries = buildGantries(ctx);
  const bridge = buildRainbowBridge(ctx);
  const monorail = buildMonorail(ctx);

  // 3. 沿道ホテル群
  const hotels = buildHotels(ctx);

  // 4. 主役ランドマーク
  const fuji = buildFujiBuilding(ctx);
  const liberty = buildLibertyStatue(ctx);
  const mecha = buildMechaStatue(ctx);
  const ferris = buildFerrisWheel(ctx);
  const tower = buildTokyoTower(ctx);

  // 5. 東京湾の船
  const boats = buildBoats(ctx);
  const waterfront = buildWaterfront(ctx);
  const streetscape = buildStreetscape(ctx);
  const buoys = buildBuoys(ctx);

  // 6. 地上区間の街路（新宿の街路を参考にした信号交差点・ペデストリアンデッキ・歩行者）
  const streets = buildStreets(ctx);

  // 7. 湾の上で動くもの・遠景（旅客機・花火・吊り橋の遠景・湾岸線のトラス橋とコンテナ船）
  const bayLife = buildBayLife(ctx);

  return {
    group, skyline, landmarks, road,
    viaduct, gantries, bridge, monorail, hotels,
    fuji, liberty, mecha, ferris, tower, boats, waterfront, streetscape, buoys, streets, bayLife
  };
}

export function getBayshoreSectionLabel() {
  return BAYSHORE_SECTIONS[sectionIndexAt(state.lapDistance)].label;
}

// 区間進入トースト用（街を切り替えても保持される）
let currentSectionIndex = -1;

// 湾岸お台場アニメーション更新（呼び出し順は元の updateBayshore と同じ）
export function updateBayshore(city, dt, elapsed, dz) {
  updateGantries(city.gantries, dz, state.lapDistance);
  const lapD = state.lapDistance;

  // ランドマーク：周回距離上の固定位置に配置（1周で1回だけ登場）
  placeOnCourse(city.bridge.bridges[0], LANDMARK_COURSE_POS.bridge, lapD, 100);
  placeOnCourse(city.fuji.fujiBuilding, LANDMARK_COURSE_POS.fuji, lapD, 80);
  placeOnCourse(city.liberty.libertyStatue, LANDMARK_COURSE_POS.liberty, lapD, 70);
  placeOnCourse(city.mecha.mechaStatue, LANDMARK_COURSE_POS.mecha, lapD, 70);
  placeOnCourse(city.ferris.ferrisWheel, LANDMARK_COURSE_POS.ferris, lapD, 110);
  placeTokyoTower(city.tower.tokyoTower, lapD);
  updateWaterfront(city.waterfront, lapD);
  updateStreetscape(city.streetscape, lapD);
  updateBuoys(city.buoys, lapD);
  updateStreets(city.streets, lapD, elapsed);
  city.landmarks.update(dt, elapsed, lapD);
  city.road.update(dt, elapsed, lapD);
  city.skyline.update(dt, elapsed, dz);
  if (city.bridge.bridges[0].visible) updateRainbowLights(city.bridge, elapsed);
  if (city.ferris.ferrisWheel.visible) updateFerrisLights(city.ferris, elapsed);

  // 沿道ホテル群（フィラー）：480mでループしつつ、セクションとランドマーク周辺で出し分け
  updateHotels(city.hotels, dz, lapD);

  // セクション進入通知
  const secIdx = sectionIndexAt(lapD);
  if (secIdx !== currentSectionIndex) {
    const entered = currentSectionIndex !== -1;
    currentSectionIndex = secIdx;
    if (entered && state.isStarted && state.location === 'bayshore') {
      showDistrictTitle('bayshore', BAYSHORE_SECTIONS[secIdx].label, BAYSHORE_SECTIONS[secIdx].name);
    }
  }

  spinFerrisWheel(city.ferris, dt);
  updateLibertyStatue(city.liberty, elapsed);
  updateMechaStatue(city.mecha, elapsed);
  updateMonorail(city.monorail, dt, dz);
  updateBoats(city.boats, dt, elapsed, dz);
  updateBayLife(city.bayLife, elapsed, lapD);
}
