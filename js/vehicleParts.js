// =========================================================================
// 乗用車（セダン・クーペ・タクシー・1BOX）の車体形状
//   側面の輪郭（ノーズ→ボンネット→ベルトライン→トランク）を押し出したボディに、
//   内側へ絞ったキャビン（ガラス）・ピラー・ルーフ・灯火類を載せる。
//   すべて「前 = -z」の向きで作り、対向車は呼び出し側で180°回す。
//   材質は持たず、部位ごとのジオメトリ配列を返す（他車・駐車車両で共用）。
//   形状は呼び出し時だけ生成する（読み込み時・走行中には作らない）。
// =========================================================================
import * as THREE from 'three';

const _up = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();

// 2点を結ぶ角材（ピラー・ステー・ワイパー等）
export function strutGeometry(ax, ay, az, bx, by, bz, sx, sz) {
  _a.set(ax, ay, az);
  _b.set(bx, by, bz).sub(_a);
  const len = _b.length();
  const geo = new THREE.BoxGeometry(sx, len, sz);
  geo.applyQuaternion(_q.setFromUnitVectors(_up, _b.normalize()));
  geo.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return geo;
}

function box(list, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  list.push(geo);
  return geo;
}

function cylinderZ(list, r, depth, seg, x, y, z) {
  const geo = new THREE.CylinderGeometry(r, r, depth, seg);
  geo.rotateX(Math.PI / 2);
  geo.translate(x, y, z);
  list.push(geo);
  return geo;
}

// 側面輪郭の押し出しボディ。下辺はタイヤの円に沿って切り欠く。
//   upper: 前下端→後下端の順の [u, v]（u は前が正、v は地面からの高さ）
export function profiledBody(width, length, upper, { bottom = 0.26, wheelU, archR = 0.43, wheelY = 0.34, bevel = 0.035 } = {}) {
  const half = length / 2;
  const dy = Math.max(-archR + 0.001, Math.min(archR - 0.001, bottom - wheelY));
  const dx = Math.sqrt(archR * archR - dy * dy);
  const angle = Math.asin(dy / archR);
  const shape = new THREE.Shape();
  shape.moveTo(-half + 0.06, bottom);
  for (const uc of [-wheelU, wheelU]) {
    shape.lineTo(uc - dx, bottom);
    shape.absarc(uc, wheelY, archR, Math.PI - angle, angle, true);
  }
  shape.lineTo(half - 0.06, bottom);
  for (const [u, v] of upper) shape.lineTo(u, v);
  shape.closePath();
  const depth = width - bevel * 2;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10, steps: 1
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(Math.PI / 2); // u（前）→ -z
  return geo;
}

// 三角形を立体の重心から外へ向くように並べ替える（凸な多面体用）
function outwardTriangles(verts, quads) {
  const center = new THREE.Vector3();
  verts.forEach(v => center.add(_a.set(v[0], v[1], v[2])));
  center.divideScalar(verts.length);
  const pos = [];
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  const n = new THREE.Vector3(), c = new THREE.Vector3();
  const push = (i, j, k) => {
    p0.fromArray(verts[i]); p1.fromArray(verts[j]); p2.fromArray(verts[k]);
    n.subVectors(p1, p0).cross(c.subVectors(p2, p0));
    c.copy(p0).add(p1).add(p2).divideScalar(3).sub(center);
    if (n.dot(c) < 0) pos.push(...verts[i], ...verts[k], ...verts[j]);
    else pos.push(...verts[i], ...verts[j], ...verts[k]);
  };
  for (const [a, b, cc, d] of quads) { push(a, b, cc); push(a, cc, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv = new Float32Array(pos.length / 3 * 2);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// 内側へ絞ったキャビン（ガラス）。底面は車体に埋まるので作らない。
export function greenhouseGeometry({ wB, wT, vB, vT, uFB, uFT, uRT, uRB }) {
  const v = [
    [-wB / 2, vB, -uFB], [wB / 2, vB, -uFB], [-wB / 2, vB, -uRB], [wB / 2, vB, -uRB],
    [-wT / 2, vT, -uFT], [wT / 2, vT, -uFT], [-wT / 2, vT, -uRT], [wT / 2, vT, -uRT]
  ];
  return outwardTriangles(v, [[0, 1, 5, 4], [2, 3, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [4, 5, 7, 6]]);
}

// キャビン側面に貼る板（Cピラー・Bピラー等）。uB0..uB1 が下辺、uT0..uT1 が上辺の範囲。
function sidePanel(list, gh, side, uB0, uB1, uT0, uT1, offset = 0.012, vB = gh.vB, vT = gh.vT) {
  const t0 = (vB - gh.vB) / (gh.vT - gh.vB), t1 = (vT - gh.vB) / (gh.vT - gh.vB);
  const xB = side * (gh.wB / 2 + (gh.wT - gh.wB) / 2 * t0 + offset);
  const xT = side * (gh.wB / 2 + (gh.wT - gh.wB) / 2 * t1 + offset);
  const q = [[xB, vB, -uB0], [xB, vB, -uB1], [xT, vT, -uT1], [xT, vT, -uT0]];
  const pos = [];
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
    pos.push(...q[a], ...q[b], ...q[c]);
    pos.push(...q[a], ...q[c], ...q[b]); // 両面
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  geo.computeVertexNormals();
  list.push(geo);
}

// 車種ごとの寸法。u は車体中心から前向き、v は地面からの高さ（m）。
export const PASSENGER_SPECS = {
  // 0: 4ドアセダン（角張った80sの3ボックス）
  0: {
    width: 2.0, length: 4.75,
    upper: [[2.375, 0.30], [2.375, 0.64], [2.33, 0.71], [0.95, 0.80], [-1.30, 0.82], [-2.31, 0.81], [-2.375, 0.76], [-2.375, 0.30]],
    gh: { wB: 1.82, wT: 1.5, vB: 0.8, vT: 1.33, uFB: 0.95, uFT: 0.22, uRT: -0.88, uRB: -1.32 },
    doors: [0.8, -0.16, -0.84], bPillar: -0.18, cPillar: [0.42, 0.16],
    chromeBumper: true, lamps: 'quad'
  },
  // 1: 2ドアクーペ（ロングノーズ・リトラクタブルライト・ファストバック）
  1: {
    width: 1.96, length: 4.58,
    upper: [[2.29, 0.30], [2.29, 0.55], [2.22, 0.61], [0.62, 0.74], [-1.55, 0.77], [-2.22, 0.8], [-2.29, 0.75], [-2.29, 0.30]],
    gh: { wB: 1.76, wT: 1.42, vB: 0.74, vT: 1.2, uFB: 0.62, uFT: -0.18, uRT: -0.8, uRB: -1.62 },
    doors: [0.74, -0.7], bPillar: null, cPillar: [0.62, 0.14], quarterSplit: -0.5,
    chromeBumper: false, lamps: 'popup'
  },
  // 2: タクシー（背の高いセダン・フェンダーミラー・行灯）
  2: {
    width: 2.0, length: 4.8,
    upper: [[2.4, 0.30], [2.4, 0.66], [2.35, 0.72], [1.0, 0.8], [-1.3, 0.82], [-2.32, 0.82], [-2.4, 0.77], [-2.4, 0.30]],
    gh: { wB: 1.82, wT: 1.52, vB: 0.8, vT: 1.36, uFB: 1.0, uFT: 0.36, uRT: -0.92, uRB: -1.3 },
    doors: [0.84, -0.12, -0.86], bPillar: -0.14, cPillar: [0.36, 0.16],
    chromeBumper: true, lamps: 'quad'
  },
  // 3: 1BOXバン（短いノーズ・大きな窓・ルーフレール・スライドドア）
  3: {
    width: 2.04, length: 4.88,
    upper: [[2.44, 0.30], [2.44, 0.8], [2.38, 0.95], [1.98, 1.06], [-2.4, 1.08], [-2.44, 1.02], [-2.44, 0.30]],
    gh: { wB: 1.98, wT: 1.84, vB: 1.04, vT: 1.98, uFB: 2.02, uFT: 1.38, uRT: -2.34, uRB: -2.42 },
    doors: [1.62, 0.55, -0.85], bPillar: 0.95, extraPillars: [-0.45], cPillar: [0.24, 0.2],
    chromeBumper: true, lamps: 'van'
  }
};

// 部位ごとのジオメトリを返す。
//   paint 車体色 / glass 窓 / dark 黒い樹脂・ゴム / chrome メッキ / amber 橙の灯火 /
//   head ヘッドライト / grille グリル / plate ナンバー / stripe タクシー帯 / lantern 行灯 /
//   tail テール（赤）/ blinkL・blinkR 後ろの左右ウインカー
//   info: ライト位置（路面の光束・映り込み用）
export function buildPassengerParts(type, { parked = false } = {}) {
  const S = PASSENGER_SPECS[type];
  const { width: W, length: L, gh } = S;
  const half = L / 2;
  const wheelU = half - 1.07;
  const P = { paint: [], glass: [], dark: [], chrome: [], amber: [], head: [], grille: [],
    plate: [], stripe: [], lantern: [], tail: [], blinkL: [], blinkR: [], cabin: [] };
  const front = -(half + 0.035); // 押し出しの面取りぶん外側
  const rear = half + 0.035;
  const vRoofFront = gh.vT;

  // ---- 1. ボディとキャビン ----
  P.paint.push(profiledBody(W, L, S.upper, { wheelU }));
  P.glass.push(greenhouseGeometry(gh));
  // ルーフ（ガラスより一回り大きい薄板）と雨どい
  const roofLen = gh.uFT - gh.uRT + 0.04;
  box(P.paint, gh.wT + 0.05, 0.05, roofLen, 0, gh.vT + 0.012, -(gh.uFT + gh.uRT) / 2);
  for (const s of [-1, 1]) {
    // Aピラー
    P.paint.push(strutGeometry(s * gh.wB / 2, gh.vB, -gh.uFB, s * gh.wT / 2, vRoofFront, -gh.uFT, 0.075, 0.075));
    // Cピラー（太い面）
    const [cB, cT] = S.cPillar;
    sidePanel(P.paint, gh, s, gh.uRB, gh.uRB + cB, gh.uRT, gh.uRT + cT);
    // Bピラー・窓の仕切り（黒）
    const pillars = [];
    if (S.bPillar !== null) pillars.push(S.bPillar);
    if (S.extraPillars) pillars.push(...S.extraPillars);
    for (const u of pillars) sidePanel(P.dark, gh, s, u + 0.06, u - 0.06, u + 0.04, u - 0.08);
    if (S.quarterSplit !== undefined) {
      const u = S.quarterSplit;
      sidePanel(P.dark, gh, s, u + 0.025, u - 0.025, u - 0.08, u - 0.13);
    }
    // ベルトラインのメッキモール・ルーフの雨どい
    P.chrome.push(strutGeometry(s * (gh.wB / 2 + 0.012), gh.vB + 0.012, -gh.uFB + 0.02, s * (gh.wB / 2 + 0.012), gh.vB + 0.012, -gh.uRB - 0.02, 0.025, 0.025));
    P.dark.push(strutGeometry(s * (gh.wT / 2 + 0.018), gh.vT - 0.01, -gh.uFT - 0.02, s * (gh.wT / 2 + 0.018), gh.vT - 0.01, -gh.uRT + 0.02, 0.03, 0.03));
  }

  // ---- 2. 側面：ドアの継ぎ目・ハンドル・プロテクトモール・サイドマーカー ----
  const sideX = W / 2 + 0.004;
  const seamTop = gh.vB - 0.03;
  for (const s of [-1, 1]) {
    for (let k = 0; k < S.doors.length; k++) {
      const u = S.doors[k];
      // バンのスライドドアは左側（-x）だけ。右側は運転席ドアのみ。
      if (type === 3 && s > 0 && k === 2) continue;
      // タイヤハウスの上にかかる継ぎ目は、アーチの上から始める
      const overArch = Math.abs(Math.abs(u) - wheelU) < 0.45;
      const seamBottom = overArch ? 0.79 : 0.32;
      box(P.dark, 0.012, seamTop - seamBottom, 0.014, s * sideX, (seamTop + seamBottom) / 2, -u);
      if (k < S.doors.length - 1) box(P.chrome, 0.03, 0.035, 0.17, s * (sideX + 0.012), seamTop - 0.1, -(u - (u - S.doors[k + 1]) * 0.78));
    }
    const mU0 = wheelU - 0.45, mU1 = -wheelU + 0.45;
    box(P.dark, 0.03, 0.065, mU0 - mU1, s * (sideX + 0.01), 0.5, -(mU0 + mU1) / 2);
    box(P.amber, 0.02, 0.05, 0.14, s * (sideX + 0.008), 0.56, -(half - 0.32));
    if (type === 2) box(P.stripe, 0.014, 0.07, mU0 - mU1 + 0.5, s * (sideX + 0.012), 0.64, -(mU0 + mU1) / 2);
  }
  if (type === 3) {
    // 左のスライドドアのレール・ルーフレール
    box(P.dark, 0.03, 0.04, 1.5, -(sideX + 0.01), gh.vB - 0.08, -(-0.95 + 0.6));
    for (const s of [-1, 1]) {
      P.dark.push(strutGeometry(s * (gh.wT / 2 - 0.12), gh.vT + 0.1, -(gh.uFT - 0.3), s * (gh.wT / 2 - 0.12), gh.vT + 0.1, -(gh.uRT + 0.25), 0.045, 0.045));
      for (const u of [gh.uFT - 0.35, (gh.uFT + gh.uRT) / 2, gh.uRT + 0.3]) box(P.dark, 0.06, 0.08, 0.08, s * (gh.wT / 2 - 0.12), gh.vT + 0.06, -u);
    }
  }

  // ---- 3. ミラー・ワイパー ----
  for (const s of [-1, 1]) {
    if (type === 2) {
      // フェンダーミラー（ボンネット前寄りに細い支柱）
      const u = half - 0.55, y0 = 0.73;
      P.dark.push(strutGeometry(s * (W / 2 - 0.14), y0, -u, s * (W / 2 - 0.1), y0 + 0.2, -u - 0.04, 0.025, 0.025));
      box(P.dark, 0.1, 0.085, 0.06, s * (W / 2 - 0.08), y0 + 0.24, -u - 0.05);
    } else {
      const u = gh.uFB - 0.14;
      box(P.dark, 0.12, 0.035, 0.06, s * (gh.wB / 2 + 0.07), gh.vB + 0.06, -u);
      box(P.dark, 0.13, 0.11, 0.2, s * (gh.wB / 2 + 0.17), gh.vB + 0.09, -u + 0.02, 0, s * 0.12, 0);
      box(P.chrome, 0.09, 0.08, 0.02, s * (gh.wB / 2 + 0.17), gh.vB + 0.09, -u + 0.13, 0, s * 0.12, 0); // 鏡面
    }
  }
  const wiperY = gh.vB + 0.03;
  const wiperZ = -gh.uFB + 0.06;
  for (const x of [-W * 0.2, W * 0.16]) box(P.dark, W * 0.36, 0.02, 0.025, x, wiperY, wiperZ, 0, 0, 0.1);

  // ---- 4. フロント（ライト・グリル・バンパー・ナンバー） ----
  const bumperMat = S.chromeBumper ? P.chrome : P.dark;
  const frontFaceZ = front;
  let hlY = 0.57, hlX = 0.62;
  if (S.lamps === 'quad') {
    // 角形4灯：メッキの縁取り・中央グリル・角のアンバー
    for (const s of [-1, 1]) {
      box(P.chrome, 0.46, 0.19, 0.03, s * 0.62, 0.57, frontFaceZ - 0.005);
      box(P.head, 0.19, 0.14, 0.05, s * 0.52, 0.57, frontFaceZ - 0.02);
      box(P.head, 0.19, 0.14, 0.05, s * 0.73, 0.57, frontFaceZ - 0.02);
      box(P.amber, 0.13, 0.13, 0.05, s * 0.92, 0.57, frontFaceZ - 0.015);
      box(P.amber, 0.03, 0.13, 0.16, s * (W / 2 + 0.012), 0.57, frontFaceZ + 0.1);
    }
    box(P.grille, 0.72, 0.17, 0.05, 0, 0.57, frontFaceZ - 0.015);
    box(P.chrome, 0.76, 0.025, 0.06, 0, 0.665, frontFaceZ - 0.01);
  } else if (S.lamps === 'popup') {
    // リトラクタブル（走行中は点灯して起きた状態、駐車中は閉じたふた）
    hlY = 0.705; hlX = 0.58;
    for (const s of [-1, 1]) {
      const podZ = -(half - 0.42);
      if (parked) {
        box(P.paint, 0.46, 0.04, 0.38, s * 0.58, 0.665, podZ, -0.08, 0, 0);
        box(P.amber, 0.24, 0.06, 0.04, s * 0.68, 0.43, frontFaceZ - 0.17);
        continue;
      }
      box(P.paint, 0.46, 0.17, 0.36, s * 0.58, 0.69, podZ, -0.08, 0, 0);
      box(P.dark, 0.44, 0.13, 0.02, s * 0.58, 0.705, podZ - 0.185);
      box(P.head, 0.18, 0.1, 0.03, s * 0.48, 0.705, podZ - 0.2);
      box(P.head, 0.18, 0.1, 0.03, s * 0.68, 0.705, podZ - 0.2);
      // バンパー内のウインカーとフォグ
      box(P.amber, 0.24, 0.06, 0.04, s * 0.68, 0.43, frontFaceZ - 0.17);
    }
    box(P.grille, 0.9, 0.05, 0.04, 0, 0.5, frontFaceZ - 0.01);
  } else {
    // バン：高い位置の角形ライトとメッキグリル
    hlY = 0.8; hlX = 0.68;
    for (const s of [-1, 1]) {
      box(P.chrome, 0.42, 0.24, 0.03, s * 0.68, 0.8, frontFaceZ - 0.005);
      box(P.head, 0.36, 0.18, 0.05, s * 0.68, 0.8, frontFaceZ - 0.02);
      box(P.amber, 0.36, 0.07, 0.05, s * 0.68, 0.64, frontFaceZ - 0.02);
    }
    box(P.grille, 0.86, 0.24, 0.05, 0, 0.8, frontFaceZ - 0.015);
    box(P.chrome, 0.92, 0.03, 0.06, 0, 0.935, frontFaceZ - 0.01);
  }
  // バンパー（角まで回り込む）と下のリップ
  box(bumperMat, W + 0.06, 0.16, 0.2, 0, 0.37, frontFaceZ - 0.06);
  for (const s of [-1, 1]) box(bumperMat, 0.06, 0.16, 0.42, s * (W / 2 + 0.01), 0.37, frontFaceZ + 0.14);
  box(P.dark, W * 0.9, 0.06, 0.18, 0, 0.27, frontFaceZ - 0.02);
  box(P.plate, 0.44, 0.2, 0.03, 0, 0.36, frontFaceZ - 0.175);

  // ---- 5. リア（ガーニッシュ・テールクラスタ・ナンバー・バンパー） ----
  const rearFaceZ = rear;
  let tailY = 0.66, tailX = 0.6;
  if (S.lamps === 'van') {
    // 縦長テールを両角に。上にウインカー。
    tailY = 0.75; tailX = W / 2 - 0.13;
    for (const s of [-1, 1]) {
      box(P.dark, 0.24, 0.5, 0.03, s * (W / 2 - 0.13), 0.8, rearFaceZ + 0.005);
      box(P.tail, 0.18, 0.26, 0.05, s * (W / 2 - 0.13), 0.75, rearFaceZ + 0.02);
      box(s < 0 ? P.blinkL : P.blinkR, 0.18, 0.11, 0.05, s * (W / 2 - 0.13), 0.95, rearFaceZ + 0.02);
    }
    box(P.chrome, 0.5, 0.04, 0.04, 0, 0.92, rearFaceZ + 0.02); // ハッチのハンドル
  } else if (S.lamps === 'popup') {
    // 黒いガーニッシュに丸目4灯
    tailY = 0.62; tailX = 0.46;
    box(P.dark, W * 0.9, 0.2, 0.03, 0, 0.62, rearFaceZ + 0.005);
    for (const s of [-1, 1]) {
      for (const x of [0.34, 0.59]) {
        cylinderZ(P.chrome, 0.105, 0.03, 14, s * x, 0.62, rearFaceZ + 0.015);
        cylinderZ(P.tail, 0.088, 0.05, 14, s * x, 0.62, rearFaceZ + 0.025);
      }
      box(s < 0 ? P.blinkL : P.blinkR, 0.12, 0.12, 0.05, s * 0.83, 0.62, rearFaceZ + 0.02);
    }
  } else {
    // 横長の黒ガーニッシュに左右のテールクラスタ（赤＋外側ウインカー＋内側バックランプ）
    box(P.dark, W * 0.9, 0.17, 0.03, 0, 0.66, rearFaceZ + 0.005);
    for (const s of [-1, 1]) {
      box(P.tail, 0.48, 0.15, 0.05, s * 0.58, 0.66, rearFaceZ + 0.02);
      box(s < 0 ? P.blinkL : P.blinkR, 0.15, 0.15, 0.05, s * 0.9, 0.66, rearFaceZ + 0.02);
      box(P.chrome, 0.11, 0.1, 0.04, s * 0.27, 0.66, rearFaceZ + 0.02);
      // テールのリブ（横の黒い筋）
      for (const y of [0.63, 0.69]) box(P.dark, 0.48, 0.012, 0.012, s * 0.58, y, rearFaceZ + 0.05);
    }
  }
  box(bumperMat, W + 0.06, 0.16, 0.2, 0, 0.37, rearFaceZ + 0.06);
  for (const s of [-1, 1]) box(bumperMat, 0.06, 0.16, 0.4, s * (W / 2 + 0.01), 0.37, rearFaceZ - 0.13);
  box(P.plate, 0.46, 0.2, 0.03, 0, 0.5, rearFaceZ + 0.03);

  // ---- 6. 車種別 ----
  if (type === 1) {
    // リアスポイラー（2本のステー）
    box(P.paint, W * 0.86, 0.04, 0.26, 0, 0.94, rear - 0.2, -0.06, 0, 0);
    for (const s of [-1, 1]) box(P.paint, 0.05, 0.14, 0.09, s * 0.62, 0.86, rear - 0.2);
  } else if (type === 2) {
    box(P.lantern, 0.55, 0.2, 0.3, 0, gh.vT + 0.13, -(gh.uFT + gh.uRT) / 2 - 0.05);
  }

  // ---- 7. 車内（透けるガラス越しに見える分だけ）----
  if (!parked) addInterior(P, type, S, gh);

  return { parts: P, info: { hlY, hlX, tailY, tailX, wheelU, roofY: gh.vT } };
}

// ベルトラインより上に見える車内：床（内張り）・シートの背もたれとヘッドレスト・ダッシュボードと
// メーターの灯り・ステアリング・リアトレイ、右ハンドルの運転手。cabin はシート地、dark は樹脂・人影。
function addInterior(P, type, S, gh) {
  const belt = gh.vB;
  const inner = gh.wB - 0.12;
  // ベルト高さの内張り（ボディ上面の車体色を隠す）。キャビンの範囲でいちばん高い上面に合わせる
  const upperAt = u => {
    const pts = S.upper;
    for (let k = 0; k < pts.length - 1; k++) {
      const [u0, v0] = pts[k], [u1, v1] = pts[k + 1];
      if (u <= u0 && u >= u1 && u0 !== u1) return v0 + (v1 - v0) * (u - u0) / (u1 - u0);
    }
    return belt;
  };
  let floorY = Math.max(belt, upperAt(gh.uFB - 0.06), upperAt(gh.uRB + 0.06));
  for (const [u, v] of S.upper) if (u < gh.uFB && u > gh.uRB) floorY = Math.max(floorY, v);
  box(P.cabin, inner, 0.02, gh.uFB - gh.uRB - 0.12, 0, floorY + 0.012, -(gh.uFB + gh.uRB) / 2);
  // ダッシュボード（フロントガラスの根元）とメーターフードの灯り
  // 傾いたフロントガラスから前端が突き出ないよう、ガラスの勾配から奥行き位置を決める
  const slope = (gh.uFB - gh.uFT) / (gh.vT - gh.vB);
  const dashU = gh.uFB - slope * 0.17 - 0.03 - 0.21;
  box(P.dark, inner, 0.16, 0.42, 0, belt + 0.08, -dashU);
  const drvX = gh.wB * 0.24; // 右ハンドル
  box(P.dark, 0.42, 0.1, 0.18, drvX, belt + 0.2, -(dashU - 0.18));
  box(P.amber, 0.3, 0.035, 0.01, drvX, belt + 0.19, -(dashU - 0.275));
  // ステアリング（運転手側に傾けた輪）とコラム
  const wheelU = dashU - 0.42;
  const wheelY = belt + 0.16;
  const ring = new THREE.TorusGeometry(0.17, 0.022, 4, 14);
  ring.rotateX(-0.45);
  ring.translate(drvX, wheelY, -wheelU);
  P.dark.push(ring);
  P.dark.push(strutGeometry(drvX, wheelY - 0.02, -wheelU, drvX, belt + 0.02, -(dashU - 0.1), 0.05, 0.05));

  // シート：背もたれ（後ろへ寝かせる）とヘッドレスト。屋根に当たらないよう高さを抑える
  const headTop = gh.vT - 0.07;
  const backTop = Math.min(belt + 0.42, headTop - 0.2);
  const seat = (x, u, w, rest = true) => {
    const h = backTop - belt + 0.25;
    box(P.cabin, w, h, 0.14, x, belt - 0.25 + h / 2, -u, 0.16, 0, 0);
    if (rest) box(P.cabin, Math.min(0.28, w * 0.6), headTop - backTop - 0.04, 0.11, x, (backTop + headTop) / 2 + 0.02, -(u - 0.06), 0.1, 0, 0);
  };
  const frontU = gh.uFT - 0.55;
  for (const s of [-1, 1]) seat(s * gh.wB * 0.24, frontU, 0.5);
  if (type === 1) {
    // 2+2 の小さな後席（ヘッドレストなし）とトノカバー
    seat(0, gh.uRB + 0.5, inner * 0.8, false);
    box(P.dark, inner, 0.02, 0.5, 0, belt + 0.03, -(gh.uRB + 0.22));
  } else if (type === 3) {
    // 1BOX：2列目と3列目のベンチ
    seat(0, frontU - 1.25, inner * 0.92);
    seat(0, gh.uRB + 0.45, inner * 0.92);
  } else {
    // セダン・タクシー：後席のベンチとリアトレイ
    const rearU = gh.uRB + 0.36;
    seat(0, rearU, inner * 0.92);
    box(P.dark, inner, 0.03, Math.max(0.1, rearU - gh.uRB - 0.12), 0, belt + 0.05, -(rearU + gh.uRB) / 2 - 0.04);
    if (type === 2) box(P.chrome, inner, 0.02, 0.02, 0, belt + 0.3, -(frontU - 0.12)); // 防犯仕切りの棒
  }

  // 運転手（人影）：胴・頭・ステアリングへ伸ばした腕
  const hipU = frontU + 0.18;
  const shoulderY = Math.min(belt + 0.36, headTop - 0.3);
  P.dark.push(strutGeometry(drvX, belt - 0.1, -(hipU + 0.05), drvX, shoulderY, -(hipU - 0.02), 0.38, 0.22));
  const head = new THREE.SphereGeometry(0.1, 8, 6);
  head.scale(0.9, 1.1, 1.0);
  head.translate(drvX, Math.min(shoulderY + 0.17, headTop - 0.1), -(hipU + 0.02));
  P.dark.push(head);
  for (const s of [-1, 1]) {
    P.dark.push(strutGeometry(drvX + s * 0.17, shoulderY - 0.04, -(hipU + 0.02), drvX + s * 0.14, wheelY, -(wheelU + 0.04), 0.07, 0.07));
  }
}

// 対向車など、後ろ向きにするときに全部位を180°回す
export function rotatePartsHalfTurn(parts) {
  for (const list of Object.values(parts)) for (const g of list) g.rotateY(Math.PI);
}

// 駐車車両（灯火は消えた状態）。部位を push(role, geometry) で呼び出し側の材質別リストへ渡す。
//   role: 'paint' 車体 / 'glass' 窓 / 'dark' 樹脂・タイヤ / 'chrome' メッキ / 'lens' ライト・ナンバー / 'tail' テール
//   (x, z) に置き、rotY で向ける（0 で前が -z）。景観の乱数列を崩さないよう Math.random は使わない。
const PARKED_ROLES = {
  paint: 'paint', stripe: 'paint', glass: 'glass', dark: 'dark', grille: 'dark', lantern: 'dark',
  chrome: 'chrome', head: 'lens', plate: 'lens', amber: 'lens', tail: 'tail', blinkL: 'tail', blinkR: 'tail', cabin: 'dark'
};
export function addParkedCar(push, x, z, rotY = 0, type = 0) {
  const { parts, info } = buildPassengerParts(type, { parked: true });
  const W = PASSENGER_SPECS[type].width;
  for (const u of [info.wheelU, -info.wheelU]) {
    for (const s of [-1, 1]) {
      const tire = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14);
      tire.rotateZ(Math.PI / 2);
      tire.translate(s * (W / 2 - 0.06), 0.33, -u);
      parts.dark.push(tire);
      const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12);
      hub.rotateZ(Math.PI / 2);
      hub.translate(s * (W / 2 + 0.05), 0.33, -u);
      parts.chrome.push(hub);
    }
  }
  const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
  for (const [key, list] of Object.entries(parts)) {
    for (const geo of list) {
      geo.applyMatrix4(m);
      push(PARKED_ROLES[key], geo);
    }
  }
}
