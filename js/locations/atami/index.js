// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { showDistrictTitle } from '../../districtGrade.js';
import { isMobileDevice, CONFIG } from '../../config.js';
import { buildAtamiMaterials } from './materials.js';
import { buildHillsideProfile } from './hillside.js';
import { buildGround } from './ground.js';
import { buildStreets } from './streets.js';
import { buildPalms } from './palms.js';
import { buildOmiyaPine } from './landmarks/omiyaPine.js';
import { buildShopFactory } from './buildings/shops.js';
import { buildHotelFactory } from './buildings/hotels.js';
import { buildRyokanFactory } from './buildings/ryokan.js';
import { updateAtamiDetail } from './mobileLod.js';
import { buildBuildings } from './buildings/slots.js';
import { buildSteam } from './steam.js';
import { buildCastle } from './landmarks/castle.js';
import { buildBreakwater } from './landmarks/breakwater.js';
import { buildYachts } from './sea/yachts.js';
import { buildHatsushima } from './sea/hatsushima.js';
import { buildIsaribi } from './sea/isaribi.js';
import { buildMoonRoad } from './sea/moonRoad.js';
import { buildAtamiDaylight } from './daylight.js';
import { buildShoreLife } from './shoreLife.js';
import { buildAtamiTerrain } from './terrain/index.js';
import { buildAtamiLandmarks } from './landmarks/index.js';
import { scene, camera } from '../../graphics.js';
import { retroSun } from '../../environment.js';
import { state } from '../../state.js';
import { atamiCourse, ATAMI_SECTIONS, ATAMI_LANDMARK_POS } from '../../atamiSections.js';
import { buildStreetLife, updateStreetLife } from '../streetLife.js';

function buildAtami() {
  // 海側の地形 → 区間ランドマーク（錦ヶ浦トンネルの tunnelFx への登録もここ）→ 街の本体の順に作る
  const { atamiTerrainGroup, surfFoamMat, setAtamiWet, updateAtamiTerrain } = buildAtamiTerrain({});
  const { atamiLandmarkGroup, updateAtamiLandmarks } = buildAtamiLandmarks({});
  const ctx = { atamiTerrainGroup, surfFoamMat, atamiLandmarkGroup };
  const atamiGroup = new THREE.Group();
  atamiGroup.visible = false;
  scene.add(atamiGroup);

  function wrapZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
    obj.position.z += dz;
    if (obj.position.z > frontLimit) obj.position.z -= span;
  }

  Object.assign(ctx, { atamiGroup }, buildAtamiMaterials(ctx));
  Object.assign(ctx, buildHillsideProfile(ctx));
  buildGround(ctx);
  const { atamiLamps, atamiSectionSignTexs } = buildStreets(ctx);
  const { atamiPalms } = buildPalms(ctx);
  const { omiyaPine } = buildOmiyaPine(ctx);
  const { createOnsenShop } = buildShopFactory(ctx);
  Object.assign(ctx, { createOnsenShop });
  const { createHotel } = buildHotelFactory(ctx);
  Object.assign(ctx, { createHotel });
  Object.assign(ctx, buildRyokanFactory(ctx));
  const { atamiBuildings } = buildBuildings(ctx);
  const { atamiSteams, STEAM_PUFFS } = buildSteam(ctx);
  const { castleHill, ropewayGondola, ropewayStart, ropewayEnd } = buildCastle(ctx);
  const { breakwater } = buildBreakwater(ctx);
  const { atamiYachts } = buildYachts(ctx);
  const { hatsushimaBeacon } = buildHatsushima(ctx);
  const { atamiIsaribi } = buildIsaribi(ctx);
  const { atamiMoonRoad, moonRoadTex, MOON_ROAD_LEN } = buildMoonRoad(ctx);
  const { fishingHuts, bathhouse } = buildShoreLife(ctx);
  const { lighthouseRedMat, lighthouseGreenMat, islandBeaconMat } = ctx;
  const setAtamiDaylight = buildAtamiDaylight({ atamiGroup, surfFoamMat });

  let currentSectionIndex = -1;

  const streetLife = buildAtamiStreetLife(atamiGroup);
  function updateAtami(dt, elapsed, dz) {
    const lapD = state.lapDistance;
    updateStreetLife(streetLife, dz, lapD);
    const P = ATAMI_LANDMARK_POS;
    const C = atamiCourse;

    updateAtamiTerrain(lapD);
    updateAtamiLandmarks(dt, elapsed, lapD);

    // 街灯ガントリー：トンネル内は出さない／案内標識は区間ごとに差し替え
    for (let i = 0; i < atamiLamps.length; i++) {
      const g = atamiLamps[i];
      wrapZ(g, dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
      const d = C.wrap(lapD - g.position.z);
      g.visible = d < P.tunnelStart - 6 || d > P.tunnelEnd + 6;
      if (g.userData.sign) {
        const si = C.sectionIndexAt(d);
        if (si !== g.userData.signSection) {
          g.userData.signSection = si;
          g.userData.sign.material.map = atamiSectionSignTexs[si][g.userData.signSlot];
        }
      }
    }
    // ヤシ並木（港・サンビーチのみ、お宮の松の周りは空ける）
    for (let i = 0; i < atamiPalms.length; i++) {
      const p = atamiPalms[i];
      wrapZ(p, dz, CONFIG.LOOP_DEPTH, 46);
      const d = C.wrap(lapD - p.position.z);
      p.visible = ATAMI_SECTIONS[C.sectionIndexAt(d)].palms && Math.abs(d - P.omiyaPine) > 9 && Math.abs(d - P.moonTerrace) > 18;
    }
    // 建物（沿道=town、斜面中腹=hillside、民家の灯り=常時）
    for (let i = 0; i < atamiBuildings.length; i++) {
      const b = atamiBuildings[i];
      wrapZ(b, dz, CONFIG.LOOP_DEPTH, 60);
      updateAtamiDetail(b);
      const kind = b.userData.kind;
      if (kind === 'houses') continue;
      const d = C.wrap(lapD - b.position.z);
      const sec = ATAMI_SECTIONS[C.sectionIndexAt(d)];
      b.visible = (kind === 'town' ? sec.town && Math.abs(d - P.bathhouse) > 24 : sec.hillside) && Math.abs(d - P.bayResort) > 48;
    }
    C.placeOnCourse(fishingHuts[0], P.fishingHut1, lapD, 45);
    C.placeOnCourse(fishingHuts[1], P.fishingHut2, lapD, 45);
    C.placeOnCourse(bathhouse, P.bathhouse, lapD, 45);
    // 小さな沿道風景はスマホでは遠方の描画を省く。配置は毎回復元される。
    if (isMobileDevice) {
      if (fishingHuts[0].position.z < -260) fishingHuts[0].visible = false;
      if (fishingHuts[1].position.z < -260) fishingHuts[1].visible = false;
      if (bathhouse.position.z < -260) bathhouse.visible = false;
    }
    C.placeOnCourse(omiyaPine, P.omiyaPine, lapD, 50);
    C.placeOnCourse(castleHill, P.castle, lapD, 120);
    C.placeOnCourse(breakwater, P.breakwater, lapD, 80);

    // 区間進入通知
    const secIdx = C.sectionIndexAt(lapD);
    if (secIdx !== currentSectionIndex) {
      const entered = currentSectionIndex !== -1;
      currentSectionIndex = secIdx;
      if (entered && state.isStarted && state.location === 'atami') showDistrictTitle('atami', ATAMI_SECTIONS[secIdx].label, ATAMI_SECTIONS[secIdx].name);
    }

    // 湯けむり：ゆっくり立ち昇りながら膨らんで消える
    for (let i = 0; i < atamiSteams.length; i++) {
      const g = atamiSteams[i];
      wrapZ(g, dz, CONFIG.LOOP_DEPTH, 55);
      g.visible = ATAMI_SECTIONS[C.sectionIndexAt(lapD - g.position.z)].steam;
      if (!g.visible) continue;
      const speed = g.userData.speed;
      for (let p = 0; p < STEAM_PUFFS; p++) {
        const puff = g.children[p];
        const t = (elapsed * speed + puff.userData.phase) % 1;
        const s = 2.2 + t * 7.5;
        puff.position.set(puff.userData.drift * t * 3.2 + Math.sin(elapsed * 0.7 + p) * 0.4, 1.2 + t * 13, 0);
        puff.scale.set(s, s, s);
        puff.quaternion.copy(camera.quaternion);
        puff.material.opacity = Math.sin(t * Math.PI) * 0.42;
      }
    }

    // ロープウェイのゴンドラ往復（両端で一旦停車）
    if (ropewayGondola) {
      const cycle = (elapsed * 0.035) % 2;
      let t = cycle < 1 ? cycle : 2 - cycle;
      t = Math.min(1, Math.max(0, (t - 0.06) / 0.88));
      t = t * t * (3 - 2 * t);
      ropewayGondola.position.lerpVectors(ropewayStart, ropewayEnd, t);
      ropewayGondola.rotation.z = Math.sin(elapsed * 1.3) * 0.03;
    }

    // ヨットの揺れ（ゆっくり沖を流れる）
    for (let i = 0; i < atamiYachts.length; i++) {
      const y = atamiYachts[i];
      y.position.z += dz * 0.85 + 1.2 * dt;
      if (y.position.z > 70) {
        y.position.z -= CONFIG.LOOP_DEPTH;
        // 再出現時に、ニューアカオの足元やトンネルの岩山と重なる位置なら隠す
        const d = C.wrap(lapD - y.position.z);
        y.visible = Math.abs(d - P.akao) > 130 && (d < P.tunnelStart - 40 || d > P.tunnelEnd + 40);
      }
      y.position.y = -3.1 + Math.sin(elapsed * 1.7 + i * 1.4) * 0.16;
      y.rotation.z = Math.sin(elapsed * 1.2 + i) * 0.05;
      y.rotation.x = Math.cos(elapsed * 0.9 + i * 0.7) * 0.02;
    }

    // 漁火：沖をゆっくり流れながら波に揺れる
    for (let i = 0; i < atamiIsaribi.length; i++) {
      const b = atamiIsaribi[i];
      b.position.z += dz * 0.9 + 0.6 * dt;
      if (b.position.z > 80) b.position.z -= CONFIG.LOOP_DEPTH;
      b.position.y = -3.2 + Math.sin(elapsed * 1.1 + b.userData.phase) * 0.25;
      b.rotation.z = Math.sin(elapsed * 0.8 + b.userData.phase) * 0.06;
    }

    // 月の道：カメラから月（夕焼けは太陽）へ向かう方向に、海面の上へ光の帯を敷く
    const road = atamiMoonRoad;
    const camX = camera.position.x;
    const dx = retroSun.position.x - camX;
    const dzSun = -retroSun.position.z;
    const t0 = 0.16;
    road.position.set(camX + dx * t0, -3.32, retroSun.position.z * t0);
    road.rotation.y = -Math.atan2(dx, dzSun);
    road.scale.z = (Math.hypot(dx, dzSun) * (1 - t0)) / MOON_ROAD_LEN;
    moonRoadTex.offset.y = (elapsed * 0.02) % 1;
    road.material.opacity = (state.mood === 'daylight' ? 0.22 : (state.mood === 'sunset' ? 0.48 : 1)) *
      (0.75 + 0.15 * Math.sin(elapsed * 2.3) + 0.08 * Math.sin(elapsed * 5.1));

    // 波打ち際の白波の明滅
    surfFoamMat.opacity = (state.mood === 'daylight' ? 0.45 : 0.22) +
      0.16 * (0.5 + 0.5 * Math.sin(elapsed * 1.4));

    // 防波堤灯台（赤：4秒1閃、緑：3秒1閃）＆初島灯台
    const redOn = (elapsed % 4.0) < 0.6 ? 3.2 : 0.12;
    lighthouseRedMat.color.setRGB(1.0 * redOn, 0.16 * redOn, 0.25 * redOn);
    const greenOn = ((elapsed + 1.3) % 3.0) < 0.6 ? 3.2 : 0.12;
    lighthouseGreenMat.color.setRGB(0.12 * greenOn, 1.0 * greenOn, 0.54 * greenOn);
    if (hatsushimaBeacon) {
      const w = Math.pow(Math.max(0, Math.sin(elapsed * 1.6)), 8) * 3.6 + 0.15;
      islandBeaconMat.color.setRGB(w, w, w);
    }
  }

  return { atamiGroup, atamiMoonRoad, updateAtami, setAtamiDaylight, setAtamiWet, atamiSectionSignTexs };
}

// 温泉街側（右）の歩道の明かり。駅前・港・サンビーチの区間だけ
const ATAMI_TOWN_KEYS = new Set(['station', 'port', 'beach']);
function buildAtamiStreetLife(group) {
  return buildStreetLife({ group }, [
    { x: 13.0, boardX: 13.2, y: 0.2, side: 1, seed: 9,
      allow: lap => ATAMI_TOWN_KEYS.has(ATAMI_SECTIONS[atamiCourse.sectionIndexAt(lap)].key),
      boards: () => true }
  ]);
}

// 街の窓口（js/cities.js の4都市で共通の形）
export function createAtami() {
  const city = buildAtami();
  return {
    group: city.atamiGroup,
    // 月の道（曲率シェーダーの対象外。ムードで色を変える）
    moonRoad: city.atamiMoonRoad,
    // 走行中に差し替える区間ごとの標識テクスチャ（ロード中の下描きで先に送る）
    warmTextures: city.atamiSectionSignTexs.flat(),
    setDaylight: city.setAtamiDaylight,
    // 夜景：右の山肌に旅館・ホテルの灯（奥ほど高い）。海側は出さない。左のガードレールに視線誘導標
    skyGlow: 0.45,
    farSkyline: { sides: [1], near: 150, far: 420, minH: 10, maxH: 46, density: 0.55, rise: 0.22 },
    roadReflectors: { x: [-10.15], y: 1.08 },
    applyMood(m) { city.setAtamiWet(m.showRain); },
    update(dt, elapsed, dz) { city.updateAtami(dt, elapsed, dz); }
  };
}
