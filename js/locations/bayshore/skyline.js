// 生成は buildSkyline() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreSkyline.js から行範囲ごとに移した。
// 湾岸お台場：対岸の東京スカイライン（熱海の「開けた夜の海」と対になる、光の洪水の大都会）
//   ・湾の向こう（左手遠方）に連なる超高層ビル群＋屋上の赤い航空障害灯（全塔同調で明滅）
//   ・夜空を振り回すバブル期のサーチライト
// 遠景は曲率シェーダーの対象外にし、クラスターごとに道路のカーブ分だけ横へずらして追従させる
// （水面と同じ高さに立たせたまま、曲がる道路と向きを合わせるため）。
// =========================================================================


import * as THREE from 'three';
import {
  createOfficeTowerMaterial,
  createBayshoreBuildingMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from '../../materials.js';
import { courseUniforms } from '../../curvature.js';
import { BAYSHORE_SECTIONS } from '../../bayshoreSections.js';
import { isMobileDevice } from '../../config.js';
import { batchSkyline, updateSkylineBounds, skylineFadeAt } from './skylineBatches.js';

const BEAM_LEN = 260;
const CLUSTER_COUNT = 6;
const CLUSTER_SPAN = 110;                  // 1クラスターの奥行き
const SKYLINE_WRAP = CLUSTER_COUNT * CLUSTER_SPAN;
const SKYLINE_CUTOFF = 60;
// 視差で0.35倍速になるため、短い距離でも表示まで車は約3倍進む。
const SKYLINE_FADE_IN = isMobileDevice ? 12 : 30;
const SKYLINE_FADE_OUT = isMobileDevice ? 10 : 20;
const WATER_Y = -3.4;
const tunnelSec = BAYSHORE_SECTIONS.find(s => s.key === 'tunnel');

export function buildSkyline() {
  const group = new THREE.Group();
  // 曲率シェーダーの対象外にするメッシュ（main.js の applyWorldCurvature で除外）
  const skylineNoCurveMeshes = [];

  function addMesh(parent, geo, mat) {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    skylineNoCurveMeshes.push(m);
    return m;
  }

  // 遠景専用のマテリアル（近景と共有すると曲率が掛かってしまうので専用に作る）
  const towerMats = [
    createOfficeTowerMaterial('#9fd4ff', { scale: 1.8 }),
    createOfficeTowerMaterial('#ff9ad8', { scale: 1.8 }),
    createBayshoreBuildingMaterial('#7ae7ff', { scale: 1.8 })
  ];
  // 遠い街明かりは霞に沈みすぎないよう霧を切る（暗い躯体は空に黒く抜けるシルエットになる）
  towerMats.forEach(m => { m.emissiveIntensity = 1.05; m.fog = false; });
  const crownMats = [makeHDRNeonMat(0xff4fc6, 2.4), makeHDRNeonMat(0x00e5ff, 2.4), makeHDRNeonMat(0xffc040, 2.2)];
  crownMats.forEach(m => { m.fog = false; });
  const beaconMat = aviationBeaconMat.clone();   // 色は毎フレーム共有マテリアルから写す
  beaconMat.fog = false;
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0a0b18, roughness: 0.8, metalness: 0.3 });

  // サーチライトの光芒（根元が明るく先端へ消える）
  const beamTex = (() => {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0.8)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const beamMats = [0x9fefff, 0xff8ad8, 0xffffff].map(hex => new THREE.MeshBasicMaterial({
    map: beamTex, color: hex, transparent: true, opacity: 0.16, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false
  }));
  const beamGeo = new THREE.CylinderGeometry(6, 0.6, BEAM_LEN, 16, 1, true);
  beamGeo.translate(0, BEAM_LEN / 2, 0);

  // -------------------------------------------------------------------------
  // スカイラインのクラスター（湾の向こうの超高層ビル群）
  // -------------------------------------------------------------------------
  let seed = 4242;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }
  const skylineClusters = [];

  for (let c = 0; c < CLUSTER_COUNT; c++) {
    const g = new THREE.Group();
    const facadeGeos = [[], [], []];
    const crownGeos = [[], [], []];
    const darkGeos = [];
    const beaconGeos = [];
    const towers = 9 + Math.floor(rand() * 4);
    for (let k = 0; k < towers; k++) {
      const w = 10 + rand() * 14;
      const d = 10 + rand() * 12;
      const tall = rand();
      const h = tall > 0.85 ? 120 + rand() * 50 : 30 + rand() * 70;
      const x = -340 - rand() * 130;
      const z = -rand() * CLUSTER_SPAN;
      const mi = Math.floor(rand() * 3);
      addBoxToGeoList(facadeGeos[mi], w, h, d, x, WATER_Y + h / 2, z);
      // 頂部：セットバック＋ネオンの王冠ライン
      if (h > 75) {
        addBoxToGeoList(darkGeos, w * 0.7, 6, d * 0.7, x, WATER_Y + h + 3, z);
        addBoxToGeoList(crownGeos[k % 3], w * 0.74, 0.5, 0.5, x, WATER_Y + h + 5.6, z + d * 0.35);
        addBoxToGeoList(crownGeos[k % 3], w * 0.74, 0.5, 0.5, x, WATER_Y + h + 5.6, z - d * 0.35);
        addBoxToGeoList(crownGeos[k % 3], 0.5, 0.5, d * 0.7, x + w * 0.37, WATER_Y + h + 5.6, z);
        // アンテナマスト＋航空障害灯
        addCylinderToGeoList(darkGeos, 0.3, 0.6, 14, 6, x, WATER_Y + h + 13, z);
        addBoxToGeoList(beaconGeos, 1.6, 1.6, 1.6, x, WATER_Y + h + 20.5, z);
      }
      addBoxToGeoList(beaconGeos, 1.3, 1.3, 1.3, x + w * 0.45, WATER_Y + h + 0.8, z + d * 0.45);
      addBoxToGeoList(beaconGeos, 1.3, 1.3, 1.3, x - w * 0.45, WATER_Y + h + 0.8, z - d * 0.45);
    }
    facadeGeos.forEach((geos, i) => addMesh(g, mergeGeos(geos), towerMats[i]));
    crownGeos.forEach((geos, i) => addMesh(g, mergeGeos(geos), crownMats[i]));
    addMesh(g, mergeGeos(darkGeos), darkMat);
    addMesh(g, mergeGeos(beaconGeos), beaconMat);

    // サーチライト（クラスターおきに2本）
    g.userData.beams = [];
    if (c % 2 === 0) {
      for (let b = 0; b < 2; b++) {
        // クラスターごとにフェードするため、光芒の材質は個別に持つ。
        const beam = new THREE.Mesh(beamGeo, beamMats[(c / 2 + b) % beamMats.length].clone());
        beam.position.set(-360 - b * 40, WATER_Y + 30, -30 - b * 50);
        beam.userData.phase = c * 1.3 + b * 2.1;
        g.add(beam);
        g.userData.beams.push(beam);
        skylineNoCurveMeshes.push(beam);
      }
    }
    g.position.z = -c * CLUSTER_SPAN + 40;
    group.add(g);
    skylineClusters.push(g);
  }

  const skylineBatchState = batchSkyline(group, skylineClusters, skylineNoCurveMeshes,
    SKYLINE_WRAP, SKYLINE_CUTOFF, SKYLINE_FADE_IN, SKYLINE_FADE_OUT);
  const skylineOffsets = skylineBatchState.offsets;
  return { group, skylineNoCurveMeshes, skylineClusters, beaconMat, skylineOffsets, skylineBatchState };
}

// -------------------------------------------------------------------------
// 毎フレーム更新
// -------------------------------------------------------------------------
export function updateSkyline(parts, dt, elapsed, dz, lapD) {
  const { group, skylineClusters, beaconMat } = parts;
  // 海底トンネル内は出さない
  const inTunnel = lapD > tunnelSec.start + 30 && lapD < tunnelSec.end - 20;
  group.visible = !inTunnel;
  if (inTunnel) return;

  const curveX = courseUniforms.uCurveX.value;
  for (let c = 0; c < skylineClusters.length; c++) {
    const g = skylineClusters[c];
    // 遠景なので手前の景色よりゆっくり流れる（視差）
    g.position.z += dz * 0.35;
    if (g.position.z > SKYLINE_CUTOFF) g.position.z -= SKYLINE_WRAP;
    // 曲率シェーダーと同じ式で、クラスター中心の位置だけ横にずらす
    const distAhead = Math.max(0, 12 - (g.position.z - CLUSTER_SPAN / 2));
    g.position.x = curveX * distAhead * distAhead;
    parts.skylineOffsets[c].copy(g.position);

    const beams = g.userData.beams;
    const fade = skylineFadeAt(g.position.z, SKYLINE_WRAP, SKYLINE_CUTOFF, SKYLINE_FADE_IN, SKYLINE_FADE_OUT);
    for (let b = 0; b < beams.length; b++) {
      const beam = beams[b];
      beam.material.opacity = 0.16 * fade;
      beam.visible = fade > 0;
      const ph = beam.userData.phase;
      beam.rotation.z = Math.sin(elapsed * 0.35 + ph) * 0.55 - 0.1;
      beam.rotation.x = Math.cos(elapsed * 0.27 + ph * 1.7) * 0.35;
    }
  }
  updateSkylineBounds(parts.skylineBatchState);
  // 航空障害灯は近景の共有マテリアルと同調
  beaconMat.color.copy(aviationBeaconMat.color);
}
