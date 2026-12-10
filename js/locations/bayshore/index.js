// =========================================================================
// 湾岸お台場（Bayshore）の組み立てと毎フレーム更新
//   左＝海＆観覧車＆メカスタチュー／右＝フジテレビ＆湾岸ビル＆女神像＆吊り橋＆モノレール
//   buildBayshore() の呼び出し列が、そのまま生成順（Object3D / 材質 / テクスチャの id 順）。
//   新しい部品は既存の呼び出しの「後ろ」に足すこと（README.md 参照）。
//   js/cities.js がこの街を初めて表示するときに createBayshore() を1回だけ呼ぶ。
//   区間ランドマーク → 道路形式の構造 → 遠景スカイラインを先に組み立ててから、街の本体を作る。
// =========================================================================
import * as THREE from 'three';
import { showDistrictTitle } from '../../districtGrade.js';
import { scene } from '../../graphics.js';
import { waterPlane } from '../../environment.js';
import { getTunnelProgress } from '../../tunnelFx.js';
import { state } from '../../state.js';
import { BAYSHORE_SECTIONS, LANDMARK_COURSE_POS, sectionIndexAt, placeOnCourse } from '../../bayshoreSections.js';
import { buildViaduct, updateViaduct } from './viaduct.js';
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
import { buildSectionLandmarks, updateSectionLandmarks } from './landmarks/index.js';
import { buildRoad, updateRoad } from './road/index.js';
import { buildSkyline, updateSkyline } from './skyline.js';
import { buildStreetLife, updateStreetLife } from '../streetLife.js';
import { nearBayshoreStreet } from './streets/layout.js';

function buildBayshore() {
  // 0. 区間ランドマーク（東京港トンネルの tunnelFx への登録もここ）→ 道路形式の構造 → 対岸のスカイライン
  const landmarks = buildSectionLandmarks();
  const road = buildRoad();
  const skyline = buildSkyline();

  // 1. 街のルート（先に組み立てた遠景・区間ランドマーク・道路構造をこの順で入れる）
  const group = new THREE.Group();
  scene.add(group);
  group.add(skyline.group);
  group.add(landmarks.group);
  group.add(road.group);
  // 遠景スカイラインと湾の上の物は曲率シェーダーの対象外（bayLife もこの配列へ足す）
  const ctx = { group, noCurveMeshes: skyline.skylineNoCurveMeshes };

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
  // 8. 地上区間（台場〜有明）の右の歩道の明かり（自販機・置き看板・光だまり）。交差点・デッキの前後は避ける
  const streetLife = buildStreetLife(ctx, [
    { x: 14.2, boardX: 11.4, y: 0, side: 1, seed: 5, allow: lap => lap > 1560 && lap < 3040 && !nearBayshoreStreet(lap, 8) }
  ]);

  return {
    group, skyline, landmarks, road,
    viaduct, gantries, bridge, monorail, hotels,
    fuji, liberty, mecha, ferris, tower, boats, waterfront, streetscape, buoys, streets, bayLife, streetLife
  };
}

// 区間進入トースト用（街を切り替えても保持される）
let currentSectionIndex = -1;

// 湾岸お台場アニメーション更新（呼び出し順は元の updateBayshore と同じ）
function updateBayshore(city, dt, elapsed, dz) {
  updateGantries(city.gantries, dz, state.lapDistance);
  const lapD = state.lapDistance;
  updateStreetLife(city.streetLife, dz, lapD);
  updateViaduct(city.viaduct, dz);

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
  updateSectionLandmarks(city.landmarks, dt, elapsed, lapD);
  updateRoad(city.road, dt, elapsed, lapD);
  updateSkyline(city.skyline, dt, elapsed, dz, lapD);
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

// 街の窓口（js/cities.js の4都市で共通の形）
export function createBayshore() {
  const city = buildBayshore();
  return {
    group: city.group,
    // 曲率シェーダーの対象外にするメッシュ（main.js が applyWorldCurvature へ渡す）
    noCurveMeshes: city.skyline.skylineNoCurveMeshes,
    // 走行中に差し替える区間ごとの標識テクスチャ（ロード中の下描きで先に送る）
    warmTextures: city.gantries.sectionSignTexs.flat(),
    // 雨・雪で傘を開く歩行者
    pedestrians: city.streets.pedestrians.people,
    // 区間ごとの空気の色（districtGrade）に使う区間名
    sectionKey: lapD => BAYSHORE_SECTIONS[sectionIndexAt(lapD)].key,
    // 夜景（js/farCity.js・farTraffic.js・environment.js の空）：右の埋立地の奥に街と道路
    skyGlow: 1.0,
    farSkyline: { sides: [1], near: 190, far: 520, minH: 22, maxH: 150, density: 1.1 },
    farTraffic: { roads: [{ x: 96, y: 0.7 }, { x: 230, y: 9 }] },
    update(dt, elapsed, dz) {
      updateBayshore(city, dt, elapsed, dz);
      // 東京港トンネル：V字の下り区間は水面を隠す
      const tunnelP = getTunnelProgress();
      waterPlane.visible = !(tunnelP >= 0 && tunnelP < 0.6);
    }
  };
}
