// =========================================================================
// お台場の信号交差点（新宿の交差点を参考にした、埋立地の広いT字路）
//   右（埋立地側）へ交差道路が伸び、横道の奥に低層の店・街路樹・街灯・突き当たりの看板ビルが続く。
//   左は護岸プロムナードなので、本線の横断歩道と歩行者信号だけを置く（海の眺めは塞がない）。
//   運転席からは、遠くから青い交差点名の看板と3灯信号が近づき、横道の奥行きが流れていく。
//   静的部品は交差点ごとに材質単位で結合し、信号灯は灯ごとに1メッシュにまとめる。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, signalMats, createSignTexture, makeHDRNeonMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { modelMats, addTreeCrown } from '../../../modelDetails.js';
import { placeOnCourse } from '../../../bayshoreSections.js';
import { addRoadLight } from '../../../roadGlow.js';
import { addMerged, signPlane } from '../landmarks/common.js';
import { BAYSHORE_INTERSECTIONS, CROSS_HALF, CROSS_END_X } from './layout.js';
import { MOBILE_LOD, markDetail, updateDetail } from '../../shinjuku/mobileLod.js';

const ROAD_EDGE = 10.6;          // 本線の路肩（地上区間の歩道・護岸の内側）
const SIGNAL_Y = 6.4;
const VISTA_DIST = 220;          // スマホでは横道の奥（建物・看板）をこの距離より近いときだけ描く

// 横道の両岸に並ぶ低層の建物（[x中心, 幅, 高さ, 色キー]）。交差点ごとに順番をずらして使う
const BANK_BLOCKS = [
  [24, 9, 7, 'cream'], [35, 11, 12, 'coral'], [47, 8, 9, 'teal'], [58, 12, 15, 'cream'], [71, 10, 8, 'coral']
];
// 横道の突き当たりの看板（昼でも読める配色）
const VISTA_SIGNS = [
  ['BAYSIDE 89', '#0a1a3a', '#e8fbff', '#00d9ff'],
  ['AQUA CITY', '#071c2a', '#e6fffb', '#4fe3d0'],
  ['TOKYO BAY', '#1c0624', '#fff0ff', '#ff4fc6'],
  ['ARIAKE HALL', '#1c1002', '#fff6cc', '#ffb300'],
  ['MARINE WAVE', '#04122a', '#e6ffff', '#64d8dc']
];

function buildPalette() {
  const surface = (color, roughness = 0.75, metalness = 0.08) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    asphalt: surface(0x15161f, 0.82, 0.12),
    walk: surface(0x4a4d5c, 0.66, 0.1),
    cream: surface(0xe6dcc4),
    coral: surface(0xc9806b, 0.72),
    teal: surface(0x2f7882, 0.55, 0.2),
    window: new THREE.MeshStandardMaterial({ color: 0x4f86a0, emissive: 0xffd08a, emissiveIntensity: 0.55,
      roughness: 0.35, metalness: 0.35 }),
    centerLine: makeHDRNeonMat(0xffb830, 1.1),
    lamp: makeHDRNeonMat(0xffe2a8, 2.2)
  };
}

// 点いている灯の色を濡れた路面に映す
function signalColor(lamps, out) {
  if (lamps.g[0].material !== signalMats.off) out.setHex(0x00ffaa);
  else if (lamps.y[0].material !== signalMats.off) out.setHex(0xffcc22);
  else out.setHex(0xff2244);
  return 1;
}

export function buildIntersections({ group }) {
  const pal = buildPalette();
  const intersections = BAYSHORE_INTERSECTIONS.map((def, idx) => {
    const g = new THREE.Group();
    g.name = `bayshore-intersection-${idx}`;
    const geo = { asphalt: [], walk: [], white: [], line: [], steel: [], concrete: [], cream: [], coral: [], teal: [],
      window: [], lamp: [], bark: [], leaf: [] };
    const box = (k, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => addBoxToGeoList(geo[k], w, h, d, x, y, z, rx, ry, rz);
    const vista = new THREE.Group();
    const vgeo = { cream: [], coral: [], teal: [], window: [], steel: [] };
    const vbox = (k, w, h, d, x, y, z) => addBoxToGeoList(vgeo[k], w, h, d, x, y, z);

    // 1. 交差道路（右へ）と中央線・両側の歩道
    const crossLen = CROSS_END_X - ROAD_EDGE + 8;
    box('asphalt', crossLen, 0.06, CROSS_HALF * 2, ROAD_EDGE + crossLen / 2, 0.02, 0);
    box('line', crossLen - 18, 0.02, 0.22, ROAD_EDGE + 12 + (crossLen - 18) / 2, 0.06, 0.2);
    box('line', crossLen - 18, 0.02, 0.22, ROAD_EDGE + 12 + (crossLen - 18) / 2, 0.06, -0.2);
    for (const s of [-1, 1]) {
      box('walk', crossLen - 4.4, 0.3, 3.2, ROAD_EDGE + 4.4 + (crossLen - 4.4) / 2, 0.15, s * (CROSS_HALF + 1.6));
      box('concrete', crossLen - 4.4, 0.34, 0.25, ROAD_EDGE + 4.4 + (crossLen - 4.4) / 2, 0.17, s * (CROSS_HALF + 0.1));
    }

    // 2. 横断歩道：本線（手前側）と交差道路の入口
    for (let x = -9.2; x <= 9.3; x += 1.85) box('white', 0.95, 0.02, 4.2, x, 0.05, CROSS_HALF + 4.4);
    for (let z = -CROSS_HALF + 1; z <= CROSS_HALF - 1; z += 1.8) box('white', 3.6, 0.02, 0.9, ROAD_EDGE + 3.4, 0.08, z);
    // 停止線（左側通行の自車線は手前、対向車線は奥）
    box('white', ROAD_EDGE - 0.6, 0.02, 0.5, -ROAD_EDGE / 2, 0.05, CROSS_HALF + 7.6);
    box('white', ROAD_EDGE - 0.6, 0.02, 0.5, ROAD_EDGE / 2, 0.05, -CROSS_HALF - 1.2);
    // 交差点内の右折待ちの目安線（点線）
    for (let z = -CROSS_HALF + 0.8; z < CROSS_HALF; z += 2.4) box('white', 0.16, 0.02, 1.2, -0.6, 0.05, z);

    // 3. 信号：手前左と奥右に腕木式の3灯（どちらも接近する車に向く）・歩行者信号
    const lamps = { g: [], y: [], r: [] };
    const peds = { r: [], g: [] };
    const signalPos = [[-1, CROSS_HALF + 6.2], [1, -CROSS_HALF - 2.4]];
    for (const [s, z] of signalPos) {
      const px = s * (ROAD_EDGE + 0.9);
      addCylinderToGeoList(geo.steel, 0.17, 0.21, SIGNAL_Y + 0.6, 8, px, (SIGNAL_Y + 0.6) / 2, z);
      const armLen = 7.2;
      const armX = px - s * armLen / 2;
      box('steel', armLen, 0.16, 0.16, armX, SIGNAL_Y + 0.05, z);
      const hx = px - s * (armLen - 1.4);
      box('concrete', 2.0, 0.66, 0.42, hx, SIGNAL_Y, z);
      box('concrete', 2.2, 0.08, 0.5, hx, SIGNAL_Y + 0.38, z + 0.05); // 庇
      for (const [k, dx] of [['g', -0.6], ['y', 0], ['r', 0.6]]) {
        const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.21, 14), k === 'g' ? signalMats.green : signalMats.off);
        lamp.position.set(hx + dx, SIGNAL_Y, z + 0.22);
        g.add(lamp);
        lamps[k].push(lamp);
      }
      // 歩行者用（横断歩道を渡る人に向く縦型）
      const pz = z + (s < 0 ? -0.5 : 0.5);
      box('steel', 0.36, 0.72, 0.24, px, 2.6, pz);
      const pr = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), signalMats.red);
      const pg = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), signalMats.off);
      pr.position.set(px, 2.78, pz + 0.13);
      pg.position.set(px, 2.42, pz + 0.13);
      g.add(pr, pg);
      peds.r.push(pr); peds.g.push(pg);
      addRoadLight(g, hx, SIGNAL_Y, z + 0.2, 0xffffff, { strength: 0.85, colorFn: out => signalColor(lamps, out) });
    }

    // 4. 交差点名の青看板（手前の信号の腕に吊る）
    const signTex = createSignTexture(def.name, '#0c3f8a', '#ffffff', '#ffffff', false, { subText: def.sub });
    const sign = signPlane(signTex, 6.2, 1.5);
    const sx = -(ROAD_EDGE + 0.9) + 2.4;
    sign.position.set(sx, SIGNAL_Y + 1.25, CROSS_HALF + 6.42);
    box('steel', 6.3, 1.58, 0.12, sx, SIGNAL_Y + 1.25, CROSS_HALF + 6.32);
    g.add(sign);

    // 5. 角のストリートファニチャー：照明柱・植え込み・ボラード
    for (const z of [CROSS_HALF + 2.2, -CROSS_HALF - 2.2]) {
      addCylinderToGeoList(geo.steel, 0.12, 0.16, 8.2, 6, ROAD_EDGE + 2.8, 4.1, z);
      box('steel', 2.2, 0.14, 0.14, ROAD_EDGE + 1.8, 8.1, z);
      box('lamp', 1.3, 0.2, 0.45, ROAD_EDGE + 0.9, 8.0, z);
      for (let b = 0; b < 4; b++) addCylinderToGeoList(geo.concrete, 0.13, 0.15, 0.8, 8, ROAD_EDGE + 0.6, 0.4, z + Math.sign(z) * (0.8 + b * 1.1));
    }
    addRoadLight(g, ROAD_EDGE + 0.9, 8.0, CROSS_HALF + 2.2, 0xffe2a8, { pool: true, poolSize: 9, strength: 0.8 });

    // 6. 横道の街路樹と街灯
    for (let x = ROAD_EDGE + 9; x < CROSS_END_X - 2; x += 9) {
      for (const s of [-1, 1]) {
        const z = s * (CROSS_HALF + 1.4);
        addCylinderToGeoList(geo.bark, 0.14, 0.2, 2.6, 6, x, 1.45, z);
        addTreeCrown(geo.leaf, x, 3.5, z, 1.25, idx * 7 + x);
      }
    }
    for (let x = ROAD_EDGE + 13.5; x < CROSS_END_X; x += 18) {
      for (const s of [-1, 1]) {
        const z = s * (CROSS_HALF + 0.6);
        addCylinderToGeoList(geo.steel, 0.09, 0.12, 6.2, 6, x, 3.1, z);
        box('lamp', 0.9, 0.16, 0.36, x, 6.2, z - s * 0.4);
      }
    }

    // 7. 横道の両岸の低層建物（奥へ続く店並み）と、突き当たりの看板ビル
    for (const bank of [-1, 1]) {
      for (let b = 0; b < BANK_BLOCKS.length; b++) {
        // 位置は固定し、幅・高さ・色だけを交差点と岸ごとに回す
        const x = BANK_BLOCKS[b][0];
        const [, rw, h, color] = BANK_BLOCKS[(b + idx + (bank > 0 ? 2 : 0)) % BANK_BLOCKS.length];
        const w = Math.min(rw, 10);
        const d = 10;
        const zc = bank * (CROSS_HALF + 3.4 + d / 2);
        const zFace = bank * (CROSS_HALF + 3.4);
        vbox(color, w, h, d, x, h / 2 - 0.3, zc);
        vbox('steel', w + 0.3, 0.3, d + 0.3, x, h - 0.15, zc);
        // 横道を向く窓（階ごとの帯）と1階のショーウィンドウ
        for (let y = 3.6; y < h - 1; y += 3.1) vbox('window', w * 0.8, 1.3, 0.12, x, y, zFace - bank * 0.04);
        vbox('window', w * 0.86, 2.0, 0.14, x, 1.2, zFace - bank * 0.05);
        // 本線側（x負）を向く側面の窓：運転席から斜めに見える
        for (let y = 3.6; y < h - 1; y += 3.1) vbox('window', 0.12, 1.3, d * 0.7, x - w / 2 - 0.04, y, zc);
        // 店先の庇
        vbox(b % 2 ? 'teal' : 'coral', w * 0.9, 0.16, 1.6, x, 2.7, zFace - bank * 0.8);
        // 窓の縦桟・屋上のパラペットと設備・本線側の角の柱
        for (let mx = -w * 0.4 + w * 0.2; mx < w * 0.4 - 0.1; mx += w * 0.2) {
          vbox('steel', 0.14, h - 4.2, 0.18, x + mx, 3.4 + (h - 4.2) / 2 - 0.4, zFace - bank * 0.1);
        }
        vbox('steel', 0.5, h, 0.5, x - w / 2 - 0.05, h / 2 - 0.3, zFace - bank * 0.05);
        vbox(color, w + 0.1, 0.6, 0.25, x, h + 0.3, zFace);
        vbox('steel', 2.2, 1.2, 1.8, x + w * 0.15, h + 0.6, zc + bank * 1.5);
        vbox('steel', 0.12, 3.4, 0.12, x - w * 0.25, h + 1.7, zc);
        vbox('steel', 1.3, 0.08, 0.08, x - w * 0.25, h + 2.9, zc);
      }
    }
    const endH = 22 + (idx % 3) * 5;
    vbox('cream', 12, endH, 26, CROSS_END_X + 8, endH / 2 - 0.3, 0);
    vbox('teal', 12.4, 0.6, 26.4, CROSS_END_X + 8, endH, 0);
    for (let y = 3; y < endH - 2; y += 3.2) vbox('window', 0.14, 1.4, 22, CROSS_END_X + 1.95, y, 0);
    const [vt, vbg, vfg, vborder] = VISTA_SIGNS[idx % VISTA_SIGNS.length];
    const vistaSign = signPlane(createSignTexture(vt, vbg, vfg, vborder, false), 16, 4);
    vistaSign.position.set(CROSS_END_X + 1.8, endH - 4.2, 0);
    vistaSign.rotation.y = -Math.PI / 2;
    vista.add(vistaSign);
    addRoadLight(vista, CROSS_END_X + 1.8, endH - 4.2, 0, vborder, { edge: true, strength: 0.6 });

    const mats = {
      asphalt: pal.asphalt, walk: pal.walk, white: sharedMat.neonWhite, line: pal.centerLine,
      steel: sharedMat.steel, concrete: sharedMat.concrete, cream: pal.cream, coral: pal.coral, teal: pal.teal,
      window: pal.window, lamp: pal.lamp, bark: modelMats.bark, leaf: modelMats.foliage
    };
    for (const [k, list] of Object.entries(geo)) addMerged(g, list, mats[k]);
    for (const [k, list] of Object.entries(vgeo)) addMerged(vista, list, k === 'steel' ? sharedMat.silverMetal : mats[k]);
    g.add(vista);

    // スマホで遠いときは、路面・横断歩道・信号灯だけ残す
    markDetail(g, [pal.asphalt, pal.walk, sharedMat.neonWhite, pal.centerLine],
      [...lamps.g, ...lamps.y, ...lamps.r, ...peds.r, ...peds.g, sign]);
    group.add(g);
    return { object: g, vista, coursePos: def.coursePos, lamps, peds, phaseOffset: idx * 3.1, vistaShown: true };
  });
  return { intersections };
}

export function updateIntersections({ intersections }, lapD, elapsed) {
  for (let i = 0; i < intersections.length; i++) {
    const it = intersections[i];
    placeOnCourse(it.object, it.coursePos, lapD, 70);
    if (!it.object.visible) continue;
    const ahead = -it.object.position.z;
    updateDetail(it.object, ahead);
    if (MOBILE_LOD) {
      const show = ahead < VISTA_DIST;
      if (show !== it.vistaShown) { it.vistaShown = show; it.vista.visible = show; }
    }
    // 12秒周期：青 6.5s → 黄 1.5s → 赤 4s（赤の間は歩行者が青）
    const cyc = (elapsed + it.phaseOffset) % 12;
    const phase = cyc < 6.5 ? 'g' : (cyc < 8 ? 'y' : 'r');
    for (const L of it.lamps.g) L.material = phase === 'g' ? signalMats.green : signalMats.off;
    for (const L of it.lamps.y) L.material = phase === 'y' ? signalMats.yellow : signalMats.off;
    for (const L of it.lamps.r) L.material = phase === 'r' ? signalMats.red : signalMats.off;
    for (const P of it.peds.g) P.material = phase === 'r' ? signalMats.green : signalMats.off;
    for (const P of it.peds.r) P.material = phase === 'r' ? signalMats.off : signalMats.red;
  }
}
