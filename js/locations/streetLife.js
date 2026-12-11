// 歩道ぞいの地上の明かり（全部の街で共用）
//   光る自販機（2〜3台並び）・店先の木の立て看板（熱海の街なか・思い出横丁の前だけ）・歩道に落ちる色の光だまり。
//   立て看板は店の前にしか置かない（列の boards(lapD) が true の区間だけ。車道ぎわには置かない）。
//   街ごとに「列」（歩道の x・向き・置いてよい区間）を渡して buildStreetLife(ctx, lanes) で作り、
//   毎フレーム updateStreetLife(parts, dz, lapD) で流す。列ごとに一定間隔のスロットを奥へ循環させ、
//   奥へ送り返したときに周回位置（lapD - z）で置いてよいか（allow）を決め直す。
//   描画は自販機の箱・自販機の正面・置き看板・光だまりの InstancedMesh 4つ（描画4回）。
//   生成は build の呼び出し時だけ。走行中は行列を書き換えるだけで new しない。
import * as THREE from 'three';
import { MOODS } from '../config.js';
import { state } from '../state.js';
import { hash01 } from './variety.js';

const SPAN = 480;
const SPACING = 21;
const FRONT = 40;
// 木の立て看板（板の色・文字の色・小さな添え書き）
const BOARD_WORDS = [
  ['御食事処', '#6b4528', '#fff3dc', '定食'], ['おでん', '#4a2e1c', '#ffe7b0', '熱燗'], ['甘味処', '#7a5530', '#2a1408', 'あんみつ'],
  ['干物', '#5c3c22', '#ffffff', '直売'], ['やきとり', '#3e2616', '#ffd9a0', '炭火'], ['純喫茶', '#6e4a2c', '#fff0d0', '珈琲'],
  ['温泉饅頭', '#5a3a20', '#fff7e6', '蒸したて'], ['地酒', '#352013', '#ffe2a8', '一献']];
const MACHINE_COLORS = [0xd8dde6, 0xc4262e, 0x2456b8, 0xe9e4d8, 0x1f7a4c];
const POOL_COLORS = [[1.0, 0.86, 0.62], [1.0, 0.5, 0.82], [0.55, 0.85, 1.0], [1.0, 0.95, 0.85]];

function vendingTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e8eef5'; g.fillRect(0, 0, 128, 256);
  // 上の看板帯
  g.fillStyle = '#1d4fa8'; g.fillRect(0, 0, 128, 34);
  g.fillStyle = '#ffffff'; g.fillRect(8, 12, 112, 6);
  // 見本の缶（3段）
  const cans = ['#d4202a', '#f2c230', '#1f7a3d', '#3a6fd8', '#f07a1a', '#8a3a1a', '#ffffff', '#e6458f'];
  for (let row = 0; row < 3; row++) {
    const y = 44 + row * 46;
    g.fillStyle = '#cfd8e3'; g.fillRect(4, y + 32, 120, 4);
    for (let k = 0; k < 7; k++) {
      g.fillStyle = cans[(k + row * 3) % cans.length];
      g.fillRect(8 + k * 16, y, 11, 30);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(9 + k * 16, y + 2, 3, 26);
      g.fillStyle = '#ff3355'; g.fillRect(9 + k * 16, y + 37, 9, 3);
    }
  }
  // 硬貨投入口と取り出し口
  g.fillStyle = '#2a3140'; g.fillRect(92, 186, 30, 28);
  g.fillStyle = '#4a5468'; g.fillRect(96, 192, 22, 6);
  g.fillStyle = '#1a1e28'; g.fillRect(10, 222, 108, 26);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 板目の木に墨・白で縦書き。上に小さな屋根の影、下に添え書きの札。
function boardAtlas() {
  const n = BOARD_WORDS.length;
  const c = document.createElement('canvas');
  c.width = 96 * n; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    const [word, wood, ink, note] = BOARD_WORDS[i];
    const x0 = i * 96;
    g.fillStyle = wood; g.fillRect(x0, 0, 96, 256);
    // 板目（縦の筋と節）
    for (let k = 0; k < 14; k++) {
      const gx = x0 + 4 + ((k * 37 + i * 11) % 88);
      g.fillStyle = `rgba(0,0,0,${0.08 + ((k * 7) % 5) * 0.03})`;
      g.fillRect(gx, 0, 1 + (k % 2), 256);
    }
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(x0 + 22 + (i * 13) % 50, 60 + (i * 41) % 140, 3, 6, 0, 0, Math.PI * 2); g.fill();
    // 枠（濃い木）と上の影
    g.strokeStyle = 'rgba(25,12,4,0.85)'; g.lineWidth = 8; g.strokeRect(x0 + 4, 4, 88, 248);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0 + 8, 8, 80, 10);
    // 縦書き
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    const chars = [...word];
    const size = chars.length > 3 ? 38 : 46;
    g.font = `900 ${size}px "Noto Serif JP", "Hiragino Mincho ProN", serif`;
    const top = 34, span = 166;
    chars.forEach((ch, k) => g.fillText(ch, x0 + 48, top + (k + 0.5) * span / chars.length));
    // 添え書きの札（赤地に白）
    g.fillStyle = '#a3241a'; g.fillRect(x0 + 16, 208, 64, 34);
    g.fillStyle = '#fff4e0'; g.font = `700 ${note.length > 3 ? 13 : 16}px "Noto Sans JP", sans-serif`;
    g.fillText(note, x0 + 48, 226);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function poolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * @param ctx { group }
 * @param lanes [{ x: 自販機を置く x（歩道の奥側）, boardX: 立て看板の x（店先）, y: 歩道の天端, side: -1 左 / 1 右,
 *                 allow(lapD): その周回位置に置いてよいか, boards(lapD): 立て看板を置く区間か（省略で置かない）, seed }]
 */
export function buildStreetLife(ctx, lanes) {
  const perLane = Math.round(SPAN / SPACING);
  const maxSlots = perLane * lanes.length;
  const bodyGeo = new THREE.BoxGeometry(0.95, 1.85, 0.72);
  bodyGeo.translate(0, 0.925, 0);
  const bodies = new THREE.InstancedMesh(bodyGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.3, emissive: 0x0c1018 }), maxSlots * 3);
  const fronts = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 1.6),
    new THREE.MeshBasicMaterial({ map: vendingTexture(), color: new THREE.Color(1.25, 1.25, 1.25), toneMapped: false }), maxSlots * 3);

  // 立て看板：細長い板（正面だけ絵、側面と裏は板の縁の色）。地面から少し浮かせて脚の代わり
  const boardGeo = new THREE.BoxGeometry(0.46, 1.25, 0.1);
  boardGeo.translate(0, 0.8, 0);
  {
    const uv = boardGeo.attributes.uv;
    // 面の順は +x, -x, +y, -y, +z, -z（各4頂点）。+z（正面）と -z（裏）以外は縁の色の1点を引く
    for (let v = 0; v < 24; v++) if (v < 16 || v >= 20) uv.setXY(v, 0.03, 0.5);
  }
  const tiles = new Float32Array(maxSlots);
  boardGeo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 1));
  // 木の看板は光らせない（店先の明かりで照らされた程度の明るさ）
  const boardMat = new THREE.MeshBasicMaterial({ map: boardAtlas(), color: new THREE.Color(0.85, 0.8, 0.72) });
  boardMat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float aTile;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      `#include <uv_vertex>\n vMapUv.x = (vMapUv.x + aTile) / ${BOARD_WORDS.length}.0;`);
  };
  boardMat.customProgramCacheKey = () => 'street_board_wood';
  const boards = new THREE.InstancedMesh(boardGeo, boardMat, maxSlots);

  const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolGeo, new THREE.MeshBasicMaterial({
    map: poolTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false
  }), maxSlots);
  pools.renderOrder = 2;

  const meshes = [bodies, fronts, boards, pools];
  const tmp = new THREE.Color();
  for (const m of meshes) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; // 毎フレーム全スロットを置き直すので境界球は使えない
    ctx.group.add(m);
  }

  // スロット：列・z・種類（0 なし / 1 自販機 / 2 置き看板）・台数・色
  const slots = [];
  lanes.forEach((lane, li) => {
    for (let i = 0; i < perLane; i++) {
      const h = hash01(i, li * 131 + (lane.seed ?? 0));
      const kind = h < 0.42 ? 1 : (h < 0.78 ? 2 : 0);
      const slot = {
        lane, z: FRONT - (i + hash01(i, 31 + li) * 0.5) * SPACING, kind,
        count: 2 + (hash01(i, 77 + li) < 0.35 ? 1 : 0),
        colorA: MACHINE_COLORS[i % MACHINE_COLORS.length],
        colorB: MACHINE_COLORS[(i * 3 + 1) % MACHINE_COLORS.length],
        tile: (i * 5 + li * 3) % BOARD_WORDS.length,
        pool: POOL_COLORS[(i + li) % POOL_COLORS.length],
        shown: false, index: slots.length
      };
      tiles[slot.index] = slot.tile;
      slots.push(slot);
    }
  });
  slots.forEach((s, i) => {
    for (let k = 0; k < 3; k++) bodies.setColorAt(i * 3 + k, tmp.setHex(k === 1 ? s.colorB : s.colorA));
    pools.setColorAt(i, tmp.setRGB(0, 0, 0));
  });
  return { meshes, bodies, fronts, boards, pools, slots, primed: false };
}

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();

export function updateStreetLife(parts, dz, lapD) {
  const { bodies, fronts, boards, pools, slots } = parts;
  const night = MOODS[state.mood].daylight ? 0 : 1;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    s.z += dz;
    let recheck = !parts.primed;
    if (s.z > FRONT) { s.z -= SPAN; recheck = true; }
    if (recheck) {
      const lap = lapD - s.z;
      s.shown = s.kind !== 0 && s.lane.allow(lap) && (s.kind !== 2 || (s.lane.boards ? s.lane.boards(lap) : false));
    }
    const side = s.lane.side;
    for (let k = 0; k < 3; k++) {
      const idx = i * 3 + k;
      if (!s.shown || s.kind !== 1 || k >= s.count) {
        bodies.setMatrixAt(idx, _hidden); fronts.setMatrixAt(idx, _hidden);
        continue;
      }
      const z = s.z - k * 1.0;
      // 正面は車道へ向ける（左の列は +x、右の列は -x）
      _q.setFromAxisAngle(_up, side < 0 ? Math.PI / 2 : -Math.PI / 2);
      _p.set(s.lane.x, s.lane.y, z);
      bodies.setMatrixAt(idx, _m.compose(_p, _q, _s.set(1, 1, 1)));
      _p.set(s.lane.x - side * 0.37, s.lane.y + 1.02, z);
      fronts.setMatrixAt(idx, _m.compose(_p, _q, _s));
    }
    if (s.shown && s.kind === 2) {
      // 正面を手前（走ってくる車）へ向け、少し車道側へ振る
      _q.setFromAxisAngle(_up, side * -0.45);
      _p.set(s.lane.boardX, s.lane.y, s.z);
      boards.setMatrixAt(i, _m.compose(_p, _q, _s.set(1, 1, 1)));
    } else boards.setMatrixAt(i, _hidden);
    if (s.shown && night) {
      _q.identity();
      const px = s.kind === 1 ? s.lane.x - side * 1.4 : s.lane.boardX;
      _p.set(px, s.lane.y + 0.03, s.kind === 1 ? s.z - (s.count - 1) * 0.5 : s.z);
      pools.setMatrixAt(i, _m.compose(_p, _q, _s.set(s.kind === 1 ? 3.6 : 2.4, 1, s.kind === 1 ? 4.2 : 2.4)));
      const lv = s.kind === 1 ? 0.55 : 0.4;
      const c = s.kind === 1 ? POOL_COLORS[3] : POOL_COLORS[0];
      pools.setColorAt(i, _c.setRGB(c[0] * lv, c[1] * lv, c[2] * lv));
    } else pools.setMatrixAt(i, _hidden);
  }
  parts.primed = true;
  bodies.instanceMatrix.needsUpdate = true;
  fronts.instanceMatrix.needsUpdate = true;
  boards.instanceMatrix.needsUpdate = true;
  pools.instanceMatrix.needsUpdate = true;
  pools.instanceColor.needsUpdate = true;
}
