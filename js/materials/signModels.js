// 看板のモデル（ただの板から立体の看板へ）。読み込み時には何も生成しない。
//   置き場所・大きさは呼ぶ側のまま、板1枚の代わりに次のどれかを組み立てる。
//   - lightbox : 厚みのある内照式の箱。アルミの縁取り枠と天板の庇
//   - neon     : 暗い金属の箱に絵を少し沈め、外周にネオン管（2本）を浮かせる。管は支持金具で留める
//   - marquee  : 内照式の箱の両側に電球の列（劇場・パチンコの電飾看板）
//   - stacked  : 文字ごとに分かれた箱を、壁側の背骨の柱に縦に積む（縦の袖看板だけ）
//   - gooseneck: 壁付けの横長看板。上から照らすグースネックの投光器（腕とかさ）付き（横長だけ）
// 部品は材質ごとに parts へ溜め、flushSignParts で材質ごとに1つへ結合する（描画は材質の数だけ）。
// 絵の面は createSignTexture の絵をそのまま使い、側面はその縁の線の画素を UV で引いて塗る。
import * as THREE from 'three';
import { mergeGeos } from './geometry.js';

export const SIGN_MODELS = ['lightbox', 'neon', 'marquee', 'stacked'];

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);

export function createSignParts() {
  return new Map(); // material → geometry[]
}

function push(parts, material, geo, matrix) {
  geo.applyMatrix4(matrix);
  if (!parts.has(material)) parts.set(material, []);
  parts.get(material).push(geo);
}

// 材質ごとに結合して group へ足す（位置・向きは組み立て時に焼き込み済み）
export function flushSignParts(parts, group) {
  const meshes = [];
  for (const [material, geos] of parts) {
    const geo = mergeGeos(geos);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, material);
    group.add(mesh);
    meshes.push(mesh);
  }
  parts.clear();
  return meshes;
}

// 面の UV を1点（縁の線の画素）へ寄せる
function paintUv(geo, faces, u, v) {
  const uv = geo.attributes.uv;
  for (const f of faces) {
    const g = geo.groups[f];
    for (let k = g.start; k < g.start + g.count; k++) uv.setXY(geo.index.getX(k), u, v);
  }
}

// 絵の箱：表裏（±z）に絵の v0〜v1 の帯、ほかの面は縁の色（litSides）か地の暗い色
function faceBox(w, h, d, vertical, v0 = 0, v1 = 1, litSides = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  for (const f of [4, 5]) {
    const g = geo.groups[f];
    for (let k = g.start; k < g.start + g.count; k++) {
      const i = geo.index.getX(k);
      uv.setY(i, v0 + uv.getY(i) * (v1 - v0));
    }
  }
  // 縁の線は外周 4〜20px、地は内側の枠と文字の間（縦書きは x=30px・横書きは y=34px あたり）
  if (litSides) paintUv(geo, [0, 1, 2, 3], 0.5, 1 - 12 / (vertical ? 1024 : 256));
  else if (vertical) paintUv(geo, [0, 1, 2, 3], 30 / 256, 0.5);
  else paintUv(geo, [0, 1, 2, 3], 0.04, 0.5);
  return geo;
}

// 枠：w×h の外周を太さ t・奥行き d の棒4本で囲む
function addFrame(parts, mat, w, h, t, d, base, dz = 0) {
  const bars = [[w + t * 2, t, 0, (h + t) / 2], [w + t * 2, t, 0, -(h + t) / 2], [t, h, (w + t) / 2, 0], [t, h, -(w + t) / 2, 0]];
  for (const [bw, bh, x, y] of bars) {
    push(parts, mat, new THREE.BoxGeometry(bw, bh, d), _m.makeTranslation(x, y, dz).premultiply(base));
  }
}

function addBulbs(parts, mat, w, h, d, base) {
  // 左右の縁に電球（表裏とも見えるよう、厚みの外へ少し出す）
  const n = Math.max(4, Math.round(h / 0.34));
  for (let k = 0; k < n; k++) {
    const y = -h / 2 + (k + 0.5) * (h / n);
    for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) {
      push(parts, mat, new THREE.OctahedronGeometry(0.1, 0), _m.makeTranslation(x, y, 0).premultiply(base));
    }
  }
  const m = Math.max(2, Math.round(w / 0.34));
  for (let k = 0; k < m; k++) {
    const x = -w / 2 + (k + 0.5) * (w / m);
    for (const y of [-h / 2 - 0.1, h / 2 + 0.1]) {
      push(parts, mat, new THREE.OctahedronGeometry(0.1, 0), _m.makeTranslation(x, y, 0).premultiply(base));
    }
  }
}

/**
 * 看板を1枚組み立てる。表の面は +z を向く板（PlaneGeometry と同じ向き）として作り、position / yaw で置く。
 * @param parts createSignParts() の入れ物
 * @param kind  SIGN_MODELS か 'gooseneck'
 * @param o { w, h, x, y, z, yaw, vertical, face（絵の材質）, frame（金属の材質）, neon（管の材質）, bulb（電球の材質）,
 *            chars, sub（stacked 用：createSignTexture に渡した文字数と英字の有無）, wallSide（stacked の背骨の側 -1/1）}
 */
export function addSignModel(parts, kind, o) {
  const { w, h, face, frame, vertical = true } = o;
  const base = new THREE.Matrix4().compose(_p.set(o.x, o.y, o.z), _q.setFromAxisAngle(_up, o.yaw || 0), _s);
  const box = (geo, mat, x = 0, y = 0, z = 0) => push(parts, mat, geo, _m.makeTranslation(x, y, z).premultiply(base));

  if (kind === 'neon') {
    // 暗い箱（絵は両面に少し沈める）＋外周から浮いた2本のネオン管と、管を留める金具
    const d = 0.26;
    box(new THREE.BoxGeometry(w + 0.16, h + 0.16, d), frame);
    for (const sz of [1, -1]) {
      const plane = new THREE.PlaneGeometry(w - 0.12, h - 0.12);
      if (sz < 0) plane.rotateY(Math.PI);
      box(plane, face, 0, 0, sz * (d / 2 + 0.005));
      for (const inset of [0.02, 0.17]) {
        addFrame(parts, o.neon, w - inset * 2, h - inset * 2, 0.045, 0.045, base, sz * (d / 2 + 0.09));
      }
      for (const [x, y] of [[-w / 2, h / 2], [w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, 0], [w / 2, 0]]) {
        box(new THREE.BoxGeometry(0.04, 0.04, 0.1), frame, x * 0.96, y * 0.96, sz * (d / 2 + 0.05));
      }
    }
    return;
  }

  if (kind === 'stacked' && vertical && o.chars) {
    // 文字ごとの箱を背骨の柱に積む。絵の割り付けは createSignTexture の縦書きと同じ
    const hasSub = !!o.sub;
    const top = hasSub ? 110 : 80, bottom = hasSub ? 70 : 80;
    const step = (1024 - top - bottom) / o.chars;
    const cuts = [0];
    if (hasSub) cuts.push(top - 14);
    for (let k = 1; k < o.chars; k++) cuts.push(top + k * step);
    cuts.push(1024);
    const gap = 0.32, d = 0.46;
    const usable = h - gap * (cuts.length - 2);
    let y = h / 2;
    for (let k = 0; k < cuts.length - 1; k++) {
      const segH = usable * (cuts[k + 1] - cuts[k]) / 1024;
      const segW = k === 0 && hasSub ? w * 0.8 : w * 0.94;
      box(faceBox(segW, segH, d, true, 1 - cuts[k + 1] / 1024, 1 - cuts[k] / 1024), face, 0, y - segH / 2, 0);
      // 箱どうしをつなぐ短い腕（背骨から出る）
      if (k < cuts.length - 2) box(new THREE.BoxGeometry(segW * 0.5, gap, 0.08), frame, (o.wallSide || 1) * segW * 0.25, y - segH - gap / 2, 0);
      y -= segH + gap;
    }
    // 壁側の背骨（箱の間をつなぐ角柱）
    const sx = (o.wallSide || 1) * (w / 2 + 0.09);
    box(new THREE.BoxGeometry(0.16, h + 0.3, 0.16), frame, sx, 0, 0);
    return;
  }

  if (kind === 'gooseneck' && !vertical) {
    // 壁付けの横長看板：薄い箱＋枠、上の縁から壁側へ曲がる腕とかさ（投光器）
    const d = 0.18;
    box(faceBox(w, h, d, false), face, 0, 0, 0);
    addFrame(parts, frame, w, h, 0.07, d + 0.04, base);
    const n = Math.max(2, Math.round(w / 2.6));
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + (k + 0.5) * (w / n);
      // 腕：壁（-z）から上へ立ち上がり、前へ倒れる（2本の棒）
      box(new THREE.BoxGeometry(0.05, 0.5, 0.05), frame, x, h / 2 + 0.25, -d / 2);
      const arm = new THREE.BoxGeometry(0.05, 0.05, 0.7);
      arm.rotateX(-0.45);
      box(arm, frame, x, h / 2 + 0.62, 0.24);
      // かさ（下を向いた台形）と、中の電球（どの向きからも光って見える）
      box(new THREE.CylinderGeometry(0.1, 0.24, 0.24, 8, 1, false, 0, Math.PI * 2), frame, x, h / 2 + 0.7, 0.56);
      box(new THREE.OctahedronGeometry(0.13, 0), o.bulb, x, h / 2 + 0.56, 0.56);
    }
    return;
  }

  // lightbox / marquee（と、形の合わない指定の受け皿）
  const d = kind === 'marquee' ? 0.34 : 0.3;
  box(faceBox(w, h, d, vertical, 0, 1, false), face, 0, 0, 0);
  addFrame(parts, frame, w, h, 0.07, d + 0.06, base);
  // 天板の庇（雨よけ）
  box(new THREE.BoxGeometry(w + 0.3, 0.06, d + 0.24), frame, 0, h / 2 + 0.1, 0);
  if (kind === 'marquee') addBulbs(parts, o.bulb, w, h, d, base);
}
