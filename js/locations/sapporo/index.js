// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { showDistrictTitle } from '../../districtGrade.js';
import { buildSapporoMaterials } from './materials.js';
import { buildGround } from './ground.js';
import { buildStreets } from './streets.js';
import { buildOfficeFactory } from './buildings/office.js';
import { buildNeonFactory } from './buildings/susukino.js';
import { buildHouseFactory } from './buildings/houses.js';
import { buildSlots } from './buildings/slots.js';
import { buildIllumination } from './illumination.js';
import { buildGinkgo } from './ginkgo.js';
import { buildSapporoLandmarks } from './landmarks/index.js';
import { CONFIG } from '../../config.js';
import { scene } from '../../graphics.js';
import { state } from '../../state.js';
import { sapporoCourse, SAPPORO_SECTIONS, SAPPORO_LANDMARK_POS } from '../../sapporoSections.js';
import { buildStreetLife, updateStreetLife } from '../streetLife.js';


function buildSapporo() {
  // 区間ランドマーク（雪の材質 snowMat もここで作る）→ 街の本体の順に作る
  const { sapporoLandmarkGroup, snowMat, updateSapporoLandmarks } = buildSapporoLandmarks({});
  const ctx = { snowMat };
  const sapporoGroup = new THREE.Group();
  sapporoGroup.visible = false;
  scene.add(sapporoGroup);
  sapporoGroup.add(sapporoLandmarkGroup);

  function wrapZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
    obj.position.z += dz;
    if (obj.position.z > frontLimit) obj.position.z -= span;
  }

  // 簡易な決定的乱数（毎回同じ街並みになるように）
  let seed = 1989;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }


  Object.assign(ctx, { sapporoGroup, rand }, buildSapporoMaterials(ctx));
  const { groundRuns } = buildGround(ctx);
  const { sapporoLamps, sapporoSignTexs } = buildStreets(ctx);
  Object.assign(ctx, buildOfficeFactory(ctx));
  Object.assign(ctx, buildNeonFactory(ctx));
  Object.assign(ctx, buildHouseFactory(ctx));
  const { sapporoSlots } = buildSlots(ctx);
  const { sapporoIllumTrees, sapporoIllumArches } = buildIllumination(ctx);
  const { sapporoGinkgos } = buildGinkgo(ctx);
  const { illumWarmMat, illumBlueMat } = ctx;

  let currentSectionIndex = -1;

  // 歩道の明かり（雪山の奥の歩道に自販機・置き看板）。地盤があり、その側に街並みがある区間だけ
  const townSide = (lap, key) => {
    const sec = SAPPORO_SECTIONS[sapporoCourse.sectionIndexAt(lap)];
    return sec.ground && (sec[key] === 'office' || sec[key] === 'neon' || sec[key] === 'house');
  };
  const streetLife = buildStreetLife({ group: sapporoGroup }, [
    { x: -12.8, boardX: -12.0, y: 0.2, side: -1, seed: 13, allow: lap => townSide(lap, 'left') },
    { x: 12.8, boardX: 12.0, y: 0.2, side: 1, seed: 17, allow: lap => townSide(lap, 'right') }
  ]);
  function updateSapporo(dt, elapsed, dz) {
    const lapD = state.lapDistance;
    updateStreetLife(streetLife, dz, lapD);
    const P = SAPPORO_LANDMARK_POS;
    const C = sapporoCourse;

    for (let i = 0; i < groundRuns.length; i++) {
      const r = groundRuns[i];
      C.placeOnCourse(r.group, r.start, lapD, r.len + 60);
    }
    updateSapporoLandmarks(dt, elapsed, lapD);

    // 街灯ガントリー：案内標識は区間ごとに差し替え
    for (let i = 0; i < sapporoLamps.length; i++) {
      const g = sapporoLamps[i];
      wrapZ(g, dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
      if (g.userData.sign) {
        const si = C.sectionIndexAt(lapD - g.position.z);
        if (si !== g.userData.signSection) {
          g.userData.signSection = si;
          g.userData.sign.material.map = sapporoSignTexs[si][g.userData.signSlot];
        }
      }
    }

    // 建物スロット：区間の街並み種別に合わせて表示を切替（ランドマークの敷地は空ける）
    for (let i = 0; i < sapporoSlots.length; i++) {
      const slot = sapporoSlots[i];
      wrapZ(slot, dz, CONFIG.LOOP_DEPTH, 60);
      const d = C.wrap(lapD - slot.position.z);
      const sec = SAPPORO_SECTIONS[C.sectionIndexAt(d)];
      const ud = slot.userData;
      let key = ud.side < 0 ? sec.left : sec.right;
      if (ud.side > 0 && (Math.abs(d - P.clockTower) < 30 || Math.abs(d - P.akarenga) < 80)) key = 'none';
      if (ud.side < 0 && Math.abs(d - P.whiskyCorner) < 22) key = 'none';
      // 川岸の斜面に建物がはみ出さないよう、地盤のない区間の前後は空ける
      if (!SAPPORO_SECTIONS[C.sectionIndexAt(d - 16)].ground || !SAPPORO_SECTIONS[C.sectionIndexAt(d + 16)].ground) key = 'none';
      if (key !== ud.current) {
        if (ud.current && ud.variants[ud.current]) ud.variants[ud.current].visible = false;
        if (ud.variants[key]) ud.variants[key].visible = true;
        ud.current = key;
      }
    }

    // 大通公園のイルミネーション（雪像の周りは空ける）
    for (let i = 0; i < sapporoIllumTrees.length; i++) {
      const t = sapporoIllumTrees[i];
      wrapZ(t, dz, CONFIG.LOOP_DEPTH, 46);
      const d = C.wrap(lapD - t.position.z);
      t.visible = SAPPORO_SECTIONS[C.sectionIndexAt(d)].left === 'park' &&
        Math.abs(d - P.tvTower) > 22 && Math.abs(d - P.snowCastle) > 34 &&
        Math.abs(d - P.snowDaruma) > 22 && Math.abs(d - P.snowSlide) > 26;
    }
    for (let i = 0; i < sapporoIllumArches.length; i++) {
      const a = sapporoIllumArches[i];
      wrapZ(a, dz, CONFIG.LOOP_DEPTH, 46);
      const d = C.wrap(lapD - a.position.z);
      a.visible = SAPPORO_SECTIONS[C.sectionIndexAt(d)].left === 'park' &&
        Math.abs(d - P.tvTower) > 20 && Math.abs(d - P.snowCastle) > 34 && Math.abs(d - P.snowDaruma) > 30 && Math.abs(d - P.snowSlide) > 26;
    }
    // 電飾のきらめき（色ごとにゆっくり明滅）
    const tw = 0.75 + 0.25 * Math.sin(elapsed * 2.1);
    illumWarmMat.color.setRGB(2.6 * tw, 2.26 * tw, 1.6 * tw);
    const tw2 = 0.75 + 0.25 * Math.sin(elapsed * 1.7 + 2.0);
    illumBlueMat.color.setRGB(1.25 * tw2, 1.88 * tw2, 2.6 * tw2);

    // イチョウ並木
    for (let i = 0; i < sapporoGinkgos.length; i++) {
      const t = sapporoGinkgos[i];
      wrapZ(t, dz, CONFIG.LOOP_DEPTH, 46);
      const d = C.wrap(lapD - t.position.z);
      t.visible = SAPPORO_SECTIONS[C.sectionIndexAt(d)].ginkgo &&
        !(t.userData.side > 0 && Math.abs(d - P.akarenga) < 40);
    }

    // 区間進入通知
    const secIdx = C.sectionIndexAt(lapD);
    if (secIdx !== currentSectionIndex) {
      const entered = currentSectionIndex !== -1;
      currentSectionIndex = secIdx;
      if (entered && state.isStarted && state.location === 'sapporo') showDistrictTitle('sapporo', SAPPORO_SECTIONS[secIdx].label, SAPPORO_SECTIONS[secIdx].name);
    }
  }

  return { sapporoGroup, updateSapporo, sapporoSignTexs };
}

// 街の窓口（js/cities.js の4都市で共通の形）
export function createSapporo() {
  const city = buildSapporo();
  return {
    group: city.sapporoGroup,
    // 走行中に差し替える区間ごとの標識テクスチャ（ロード中の下描きで先に送る）
    warmTextures: city.sapporoSignTexs.flat(),
    // 夜景：両側に雪の街、奥にもう1本の通り
    skyGlow: 0.9,
    farSkyline: { sides: [-1, 1], near: 120, far: 400, minH: 18, maxH: 90, density: 0.85 },
    farTraffic: { roads: [{ x: 120, y: 0.7 }] },
    update(dt, elapsed, dz) { city.updateSapporo(dt, elapsed, dz); }
  };
}
