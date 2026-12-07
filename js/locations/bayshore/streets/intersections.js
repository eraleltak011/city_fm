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
    const vgeo = { cream: [], coral: [], teal: [], window: [], steel: [], roof: [], kit: [] };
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
    //   窓は帯ではなく1枚ずつの開口＋水切り。階の境に胴蛇腹、屋上は濃色の防水面＋四周のパラペット、
    //   塔屋・室外機・高架水槽で俯瞰したときの屋根の輪郭を崩す。
    // 面に沿って窓を並べる（axis 'z' は z=plane の面で x 方向に並ぶ、'x' は x=plane の面で z 方向）
    const punchRow = (axis, plane, n, c, span, y, ww = 1.5, wh = 1.3, pitch = 2.4) => {
      const cols = Math.max(1, Math.floor((span - 0.8) / pitch));
      const start = c - (cols - 1) * pitch / 2;
      for (let k = 0; k < cols; k++) {
        const t = start + k * pitch;
        if (axis === 'z') {
          vbox('window', ww, wh, 0.12, t, y, plane + n * 0.03);
          vbox('steel', ww + 0.24, 0.1, 0.22, t, y - wh / 2 - 0.06, plane + n * 0.1);
        } else {
          vbox('window', 0.12, wh, ww, plane + n * 0.03, y, t);
          vbox('steel', 0.22, 0.1, ww + 0.24, plane + n * 0.1, y - wh / 2 - 0.06, t);
        }
      }
    };
    for (const bank of [-1, 1]) {
      for (let b = 0; b < BANK_BLOCKS.length; b++) {
        // 位置は固定し、幅・高さ・色だけを交差点と岸ごとに回す
        const x = BANK_BLOCKS[b][0];
        const [, rw, h, color] = BANK_BLOCKS[(b + idx + (bank > 0 ? 2 : 0)) % BANK_BLOCKS.length];
        const w = Math.min(rw, 10);
        const d = 10;
        const zc = bank * (CROSS_HALF + 3.4 + d / 2);
        const zFace = bank * (CROSS_HALF + 3.4);
        const zBack = zFace + bank * d;
        const roofY = h - 0.3;
        const style = (b + idx + (bank > 0 ? 1 : 0)) % 3; // 0 ポツ窓 / 1 連窓＋縦桟 / 2 バルコニー
        vbox(color, w, h, d, x, h / 2 - 0.3, zc);
        // 階の境の胴蛇腹（四周を少し張り出す）
        for (let y = 2.95; y < roofY - 1.2; y += 3.1) vbox(color, w + 0.22, 0.2, d + 0.22, x, y, zc);
        // 横道を向く面：様式ごとの窓
        for (let y = 3.6 + 0.35; y < roofY - 1; y += 3.1) {
          if (style === 1) {
            vbox('window', w * 0.82, 1.3, 0.12, x, y, zFace - bank * 0.04);
            for (let mx = -w * 0.41; mx <= w * 0.41 + 0.01; mx += w * 0.82 / 5) vbox('steel', 0.1, 1.34, 0.18, x + mx, y, zFace - bank * 0.1);
            vbox('steel', w * 0.86, 0.1, 0.24, x, y - 0.71, zFace - bank * 0.12);
          } else if (style === 2) {
            punchRow('z', zFace, -bank, x, w, y, 1.9, 1.7, 3.0);
            // バルコニーの床・手すり・仕切り板
            vbox(color, w * 0.92, 0.16, 1.1, x, y - 1.0, zFace - bank * 0.55);
            vbox('steel', w * 0.92, 0.06, 0.06, x, y - 0.0, zFace - bank * 1.08);
            vbox(color, w * 0.92, 0.55, 0.06, x, y - 0.66, zFace - bank * 1.08);
            for (let mx = -w * 0.46; mx <= w * 0.46 + 0.01; mx += w * 0.92 / 3) vbox('steel', 0.06, 1.0, 1.1, x + mx, y - 0.45, zFace - bank * 0.55);
          } else {
            punchRow('z', zFace, -bank, x, w, y);
          }
        }
        // 1階のショーウィンドウと縦桟、店先の庇
        vbox('window', w * 0.86, 2.0, 0.14, x, 1.2, zFace - bank * 0.05);
        for (let mx = -w * 0.43; mx <= w * 0.43 + 0.01; mx += w * 0.86 / 4) vbox('steel', 0.12, 2.1, 0.2, x + mx, 1.2, zFace - bank * 0.1);
        vbox(b % 2 ? 'teal' : 'coral', w * 0.9, 0.16, 1.6, x, 2.7, zFace - bank * 0.8);
        // 裏面・両側面のポツ窓（俯瞰や斜めから見える面）
        for (let y = 3.6 + 0.35; y < roofY - 1; y += 3.1) {
          punchRow('z', zBack, bank, x, w, y);
          punchRow('x', x - w / 2, -1, zc, d, y);
          punchRow('x', x + w / 2, 1, zc, d, y);
        }
        if (b === 0) { // 本線に面した角の店：側面にもショーウィンドウ
          vbox('window', 0.14, 2.0, d * 0.7, x - w / 2 - 0.05, 1.2, zc - bank * 0.6);
        }
        // 本線側の角の柱・屋上の軒（コーニス）
        vbox('steel', 0.5, h, 0.5, x - w / 2 - 0.05, h / 2 - 0.3, zFace - bank * 0.05);
        vbox('steel', w + 0.3, 0.22, d + 0.3, x, roofY - 0.11, zc);
        // 屋上：濃色の防水面、四周のパラペット、塔屋、室外機、高架水槽、アンテナ
        vbox('roof', w - 0.5, 0.06, d - 0.5, x, roofY + 0.03, zc);
        for (const s of [-1, 1]) {
          vbox(color, w + 0.1, 0.7, 0.25, x, roofY + 0.35, zc + s * (d / 2 - 0.08));
          vbox(color, 0.25, 0.7, d - 0.3, x + s * (w / 2 - 0.08), roofY + 0.35, zc);
        }
        const phX = x - w * 0.22, phZ = zc + bank * d * 0.18;
        vbox(color, 2.6, 2.5, 2.8, phX, roofY + 1.25, phZ);
        vbox('roof', 2.9, 0.12, 3.1, phX, roofY + 2.56, phZ);
        vbox('kit', 0.9, 2.0, 0.08, phX + 0.5, roofY + 1.0, phZ - bank * 1.42);
        for (let k = 0; k < 3; k++) vbox('kit', 0.85, 0.65, 0.5, x + w * 0.12 + k * 1.05, roofY + 0.38, zc - bank * (d / 2 - 1.2));
        if (h >= 9) {
          addCylinderToGeoList(vgeo.kit, 0.85, 0.85, 1.5, 10, x + w * 0.22, roofY + 1.75, zc + bank * 1.6);
          for (const [dx, dz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
            vbox('steel', 0.08, 1.0, 0.08, x + w * 0.22 + dx, roofY + 0.5, zc + bank * 1.6 + dz);
          }
        }
        vbox('steel', 0.12, 3.4, 0.12, phX, roofY + 4.2, phZ);
        vbox('steel', 1.3, 0.08, 0.08, phX, roofY + 5.4, phZ);
      }
    }
    const endH = 22 + (idx % 3) * 5;
    const endX = CROSS_END_X + 8;
    vbox('cream', 12, endH, 26, endX, endH / 2 - 0.3, 0);
    vbox('teal', 12.4, 0.6, 26.4, endX, endH, 0);
    vbox('roof', 11.4, 0.06, 25.4, endX, endH + 0.32, 0);
    // 横道を向く面：ポツ窓のグリッドと縦の付け柱、1階のガラスのロビー
    for (let y = 4.4; y < endH - 7; y += 3.2) punchRow('x', CROSS_END_X + 2, -1, 0, 26, y, 1.6, 1.4, 2.6);
    for (let z = -12; z <= 12.01; z += 5.2) vbox('teal', 0.4, endH - 9.6, 0.5, CROSS_END_X + 1.85, 3.0 + (endH - 9.6) / 2, z);
    for (let y = 3.0; y < endH - 6.5; y += 3.2) vbox('cream', 0.3, 0.2, 26.2, CROSS_END_X + 1.9, y, 0);
    vbox('window', 0.14, 2.4, 20, CROSS_END_X + 1.95, 1.3, 0);
    vbox('teal', 2.6, 0.2, 10, CROSS_END_X + 0.8, 2.85, 0);
    vbox('steel', 0.2, 4.4, 16.5, CROSS_END_X + 1.62, endH - 4.2, 0); // 看板の背板
    // 両側面（本線から斜めに見える）
    for (let y = 4.4; y < endH - 2; y += 3.2) for (const s of [-1, 1]) punchRow('z', s * 13, s, endX, 12, y, 1.6, 1.4, 2.6);
    // 屋上設備
    vbox('kit', 4.5, 3.0, 6, endX + 1.5, endH + 1.8, -5);
    for (let k = 0; k < 4; k++) vbox('kit', 1.0, 0.7, 0.7, endX - 2.5, endH + 0.7, 4 + k * 1.4);
    const [vt, vbg, vfg, vborder] = VISTA_SIGNS[idx % VISTA_SIGNS.length];
    const vistaSign = signPlane(createSignTexture(vt, vbg, vfg, vborder, false), 16, 4);
    vistaSign.position.set(CROSS_END_X + 1.5, endH - 4.2, 0);
    vistaSign.rotation.y = -Math.PI / 2;
    vista.add(vistaSign);
    addRoadLight(vista, CROSS_END_X + 1.5, endH - 4.2, 0, vborder, { edge: true, strength: 0.6 });

    const mats = {
      asphalt: pal.asphalt, walk: pal.walk, white: sharedMat.neonWhite, line: pal.centerLine,
      steel: sharedMat.steel, concrete: sharedMat.concrete, cream: pal.cream, coral: pal.coral, teal: pal.teal,
      window: pal.window, lamp: pal.lamp, bark: modelMats.bark, leaf: modelMats.foliage
    };
    const vistaMats = { steel: sharedMat.silverMetal, roof: sharedMat.roofFloor, kit: sharedMat.hvacBox };
    for (const [k, list] of Object.entries(geo)) addMerged(g, list, mats[k]);
    for (const [k, list] of Object.entries(vgeo)) addMerged(vista, list, vistaMats[k] || mats[k]);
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
