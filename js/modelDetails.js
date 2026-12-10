// 景観・人物・他車用。形状と材質は初期化時に生成し、走行中には生成しない。
import * as THREE from 'three';
import { useCityReflections } from './reflections.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createTreeCrownGeometry, createTreeTrunkGeometry } from './vegetationGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeGeos, addBoxToGeoList, addCylinderToGeoList } from './materials.js';

const roundedGeometries = new Map();
export function roundedBox(width, height, depth, radius = 0.08) {
  const r = Math.min(radius, Math.min(width, height, depth) * 0.45);
  const key = `${width}/${height}/${depth}/${r}`;
  if (!roundedGeometries.has(key)) {
    const source = new RoundedBoxGeometry(width, height, depth, 1, r);
    const geometry = mergeVertices(source);
    source.dispose();
    geometry.userData.modelShared = true;
    roundedGeometries.set(key, geometry);
  }
  return roundedGeometries.get(key);
}

function surfaceTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = kind === 'leaves' ? '#99b78b' : '#a9a398';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 1989;
  for (let i = 0; i < 900; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = seed % 128;
    const y = (seed >>> 9) % 128;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(20, 30, 12, .21)' : 'rgba(240, 235, 192, .12)';
    ctx.fillRect(x, y, kind === 'leaves' ? 3 : 1, kind === 'leaves' ? 2 : 9);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

const barkColor = surfaceTexture('bark');
const barkHeight = barkColor.clone();
barkHeight.colorSpace = THREE.NoColorSpace;

export const modelMats = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x182e40, roughness: 0.12,
    metalness: 0.5, clearcoat: 0.65, clearcoatRoughness: 0.15, envMapIntensity: 1.8 }),
  boothGlass: new THREE.MeshStandardMaterial({ color: 0x95c5cd, roughness: 0.15,
    metalness: 0.1, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
  foliage: new THREE.MeshStandardMaterial({ color: 0x416b40, map: surfaceTexture('leaves'),
    roughness: 0.94, metalness: 0, flatShading: false }),
  bark: new THREE.MeshStandardMaterial({ color: 0x624833, map: barkColor, bumpMap: barkHeight, bumpScale: 0.025, roughness: 0.98 }),
  coachPaint: new THREE.MeshPhysicalMaterial({ color: 0xe4e5e0, roughness: 0.28,
    metalness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.22 }),
  cargo: new THREE.MeshStandardMaterial({ color: 0xaebbc5, roughness: 0.43, metalness: 0.8,
    envMapIntensity: 1.3 }),
  displayShell: new THREE.MeshStandardMaterial({ color: 0x302823, roughness: 0.6, metalness: 0.3 }),
  displayObjects: new THREE.MeshStandardMaterial({ color: 0xd2b48e, roughness: 0.55,
    emissive: 0x613a1b, emissiveIntensity: 0.45 }),
  displayLight: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd39b).multiplyScalar(1.5), toneMapped: false })
};
useCityReflections(modelMats.glass);
useCityReflections(modelMats.coachPaint);

// 車の塗装：メタリックの「フロップ」（正面を向く面は明るく、斜めに逃げる面は暗く沈む）と、
// 車体の下ほど暗くなる陰影で、単色の箱に見えないようにする（車体の座標の y を使う）。
const PAINT_SHADE_VERT = `
  vPaintY = position.y;`;
const PAINT_SHADE_FRAG = `
  {
    float pFacing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
    float pFlop = mix(0.42, 1.12, pow(pFacing, 0.65));
    float pLow = mix(0.55, 1.0, smoothstep(0.25, 0.95, vPaintY));
    diffuseColor.rgb *= pFlop * pLow;
  }
`;
function addPaintShading(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying float vPaintY;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + PAINT_SHADE_VERT);
    shader.fragmentShader = 'varying float vPaintY;\n' + shader.fragmentShader.replace('#include <lights_physical_fragment>', PAINT_SHADE_FRAG + '#include <lights_physical_fragment>');
  };
  material.customProgramCacheKey = () => 'vehicle_paint_v1';
  return material;
}

export function createVehiclePaint(color) {
  return useCityReflections(addPaintShading(new THREE.MeshPhysicalMaterial({ color, roughness: 0.24, metalness: 0.6,
    clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1.6 })));
}

// 太い幹から複数の葉塊へ分かれたシルエット。低分割の形状を共有する。
export const treeCrownGeometry = createTreeCrownGeometry();
export const treeTrunkGeometry = createTreeTrunkGeometry();
treeCrownGeometry.userData.modelShared = true;
treeTrunkGeometry.userData.modelShared = true;

export function addTreeCrown(list, x, y, z, size, seed = 0) {
  const geo = treeCrownGeometry.clone();
  geo.scale(size, size * (1.05 + (seed % 3) * 0.09), size);
  geo.rotateY(seed * 1.7);
  geo.translate(x, y, z);
  list.push(geo);
}

// 既存の建物の材質別リストに追加するので、部品を増やしてもメッシュは増えない。
// frames = false：実寸貼りの窓テクスチャ（applyFacadeMapping）の面では窓枠を作らない（窓の格子とずれるため）
export function addFacadeRelief(concrete, metal, width, depth, height, side = 1, seed = 0, frames = true) {
  const face = -side * (width / 2 + 0.04);
  // 道路に面した窓の出窓枠・水切り。薄い凹凸に環境光が当たる。
  for (let y = 6; frames && y < height - 1; y += 3.2) {
    for (let z = -depth * 0.33; z <= depth * 0.34; z += depth / 3) {
      addBoxToGeoList(concrete, 0.34, 0.16, depth * 0.25, face, y, z);
      addBoxToGeoList(metal, 0.1, 1.65, 0.06, face - side * 0.12, y + 0.9, z - depth * 0.12);
      addBoxToGeoList(metal, 0.1, 1.65, 0.06, face - side * 0.12, y + 0.9, z + depth * 0.12);
    }
  }
  // 雨樋・取り付けバンド。
  const drainZ = depth * 0.46;
  addCylinderToGeoList(metal, 0.07, 0.07, height - 0.8, 6, face - side * 0.15, height / 2, drainZ);
  for (let y = 1; y < height; y += 4) {
    addBoxToGeoList(metal, 0.25, 0.08, 0.2, face - side * 0.09, y, drainZ);
  }
  // 室外機は壁面に突き出し、ルーバーに実際の凹凸を持たせる。
  const unitY = 4.8 + seed % 2;
  const unitZ = -depth * 0.34;
  const casing = roundedBox(0.48, 0.75, 1.15, 0.05).clone();
  casing.translate(face - side * 0.28, unitY, unitZ);
  concrete.push(casing);
  for (let i = 0; i < 5; i++) {
    addBoxToGeoList(metal, 0.08, 0.035, 0.92, face - side * 0.55, unitY - 0.23 + i * 0.11, unitZ);
  }
  // 足元の巾木とエントランスの段差。
  addBoxToGeoList(concrete, 0.18, 0.45, depth * 0.94, face, 0.23, 0);
  addBoxToGeoList(concrete, 0.6, 0.12, 2.4, face - side * 0.22, 0.06, depth * 0.18);
}

// 新宿のピロティの奥に、棚・商品・照明を持つ小さなショーウィンドウを置く。
export function addShopShowcase(parent, width, depth, side, seed) {
  const shell = [], products = [], lights = [];
  const face = -side * (width / 2 - 0.5);
  const centerZ = depth * 0.19;
  const span = depth * 0.26;
  addBoxToGeoList(shell, 0.08, 2.4, span, face + side * 0.5, 1.6, centerZ);
  for (const z of [centerZ - span / 2, centerZ + span / 2]) {
    addBoxToGeoList(shell, 0.6, 2.4, 0.08, face + side * 0.23, 1.6, z);
  }
  for (const y of [0.4, 1.2, 2.0, 2.8]) {
    addBoxToGeoList(shell, 0.6, 0.06, span, face + side * 0.23, y, centerZ);
    if (y > 0.4) addBoxToGeoList(lights, 0.04, 0.025, span * 0.9, face + side * 0.02, y - 0.05, centerZ);
  }
  for (let row = 0; row < 3; row++) {
    for (let item = 0; item < 5; item++) {
      const h = 0.22 + ((item + seed + row) % 3) * 0.1;
      const geo = roundedBox(0.2, h, 0.25, 0.025).clone();
      geo.rotateY((item % 2) * 0.2);
      geo.translate(face + side * 0.2, 0.47 + row * 0.8 + h / 2,
        centerZ - span * 0.34 + item * span * 0.17);
      products.push(geo);
    }
  }
  parent.add(new THREE.Mesh(mergeGeos(shell), modelMats.displayShell),
    new THREE.Mesh(mergeGeos(products), modelMats.displayObjects),
    new THREE.Mesh(mergeGeos(lights), modelMats.displayLight));
  const window = new THREE.Mesh(new THREE.PlaneGeometry(span, 2.4), modelMats.boothGlass);
  window.rotation.y = -side * Math.PI / 2;
  window.position.set(face - side * 0.09, 1.6, centerZ);
  parent.add(window);
}

// バス・トラックの車体の細部（乗用車は vehicleParts.js でボディと一緒に作る）
export function addVehicleCoachwork(group, width, length, type, direction, chrome, rubber) {
  if (type < 4) return;
  const metal = [], dark = [];
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.025);
    // バスの窓柱／トラック荷台の波板リブ。
    const count = type === 4 ? 7 : 12;
    for (let i = 0; i < count; i++) {
      const z = type === 4 ? -length * 0.34 + i * length * 0.68 / (count - 1)
        : -direction * length / 2 + direction * (0.6 + i * 0.4);
      addBoxToGeoList(type === 4 ? dark : metal, 0.035, type === 4 ? 0.94 : 2.1,
        type === 4 ? 0.1 : 0.035, x, type === 4 ? 2.22 : 1.96, z);
    }
  }
  // ワイパーはフロントガラスの下端に。対向・同方向で正しい前後へ向ける。
  const front = direction * (length / 2 + (type === 4 ? 0.08 : 0.08));
  for (const x of [-width * 0.2, width * 0.2]) {
    addBoxToGeoList(dark, width * 0.24, 0.025, 0.025, x, type === 4 ? 1.55 : 1.6, front, 0, 0, -0.12);
  }
  const mergedMetal = mergeGeos(metal);
  const mergedDark = mergeGeos(dark);
  if (mergedMetal) group.add(new THREE.Mesh(mergedMetal, chrome));
  if (mergedDark) group.add(new THREE.Mesh(mergedDark, rubber));
}

// 可動グループを保持し、静止している部品を同じ材質ごとにまとめる。
// マテリアルの参照を保つのでウインカー・ブレーキ発光はそのまま更新できる。
export function batchStaticModelParts(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const transform = new THREE.Matrix4();
  const buckets = new Map();
  const originalGeometries = new Set();
  const articulated = group.children.filter(child => child.userData.modelArticulated);
  group.traverse(object => {
    if (!object.isMesh) return;
    for (let ancestor = object; ancestor && ancestor !== group; ancestor = ancestor.parent) {
      if (ancestor.userData.modelArticulated) return;
    }
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    transform.multiplyMatrices(inverse, object.matrixWorld);
    geometry.applyMatrix4(transform);
    if (!buckets.has(object.material)) buckets.set(object.material, []);
    buckets.get(object.material).push(geometry);
    originalGeometries.add(object.geometry);
  });
  group.clear();
  if (articulated.length) group.add(...articulated);
  for (const [material, geometries] of buckets) {
    group.add(new THREE.Mesh(mergeGeos(geometries), material));
  }
  for (const geometry of originalGeometries) {
    if (!geometry.userData.modelShared) geometry.dispose();
  }
}

// 静止した Group の中身を材質ごとに1メッシュへ結合する（描画コール削減）。
// keepSets: 結合後も個別に操作する部品の組（例: 同じ位相で材質を差し替える信号灯の左右）。
//   組ごとに1メッシュへまとめて返す（戻り値の配列の並びは keepSets と同じ）。組の部品は同じ材質であること。
// 非表示の部品・メッシュ以外（ライト等）・Instanced/Skinned・複数材質のメッシュはそのまま残す。
export function mergeStaticGroup(group, keepSets = []) {
  group.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const local = new THREE.Matrix4();
  const keepIndex = new Map();
  keepSets.forEach((set, i) => set.forEach(o => keepIndex.set(o, i)));
  const keepGeos = keepSets.map(() => []);
  const keepMats = keepSets.map(set => set[0].material);
  const buckets = new Map();
  const untouched = [];
  const collect = (object) => {
    for (const child of object.children) {
      const isKept = keepIndex.has(child);
      const mergeable = child.isMesh && !child.isInstancedMesh && !child.isSkinnedMesh
        && !Array.isArray(child.material) && child.visible && child.children.length === 0;
      if (!isKept && !mergeable) {
        if (!child.isMesh && child.visible && child.children.length && child.type === 'Group') collect(child);
        else untouched.push(child);
        continue;
      }
      local.multiplyMatrices(inverse, child.matrixWorld);
      const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
      geometry.applyMatrix4(local);
      if (local.determinant() < 0) flipWinding(geometry);
      if (isKept) { keepGeos[keepIndex.get(child)].push(geometry); continue; }
      const key = child.material.uuid + '|' + child.renderOrder + '|' + Object.keys(geometry.attributes).sort().join(',');
      if (!buckets.has(key)) buckets.set(key, { material: child.material, renderOrder: child.renderOrder, geos: [] });
      buckets.get(key).geos.push(geometry);
    }
  };
  collect(group);
  for (const object of untouched) {
    local.multiplyMatrices(inverse, object.matrixWorld);
    local.decompose(object.position, object.quaternion, object.scale);
  }
  group.clear();
  for (const { material, renderOrder, geos } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeos(geos), material);
    mesh.renderOrder = renderOrder;
    group.add(mesh);
  }
  if (untouched.length) group.add(...untouched);
  return keepGeos.map((geos, i) => {
    const mesh = new THREE.Mesh(mergeGeos(geos), keepMats[i]);
    group.add(mesh);
    return mesh;
  });
}

function flipWinding(geometry) {
  for (const attr of Object.values(geometry.attributes)) {
    const a = attr.array, s = attr.itemSize;
    for (let t = 0; t < attr.count; t += 3) {
      for (let c = 0; c < s; c++) {
        const i1 = (t + 1) * s + c, i2 = (t + 2) * s + c;
        const tmp = a[i1]; a[i1] = a[i2]; a[i2] = tmp;
      }
    }
  }
}

// 屋上の輪郭を崩す設備（アンテナ・室外機の列・ダクト）。道路から空を背にして見える
// シルエットを増やす。既存の材質別リストへ足すので、メッシュ（描画コール）は増えない。
// 景観の乱数列（窓の点灯など）をずらさないよう Math.random は使わず seed から決める。
export function addRooftopSilhouette(list, width, depth, roofY, seed = 0, offsetX = 0) {
  const rnd = k => {
    const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  // 室外機の列（上面にファン）
  const units = 2 + Math.floor(rnd(1) * 3);
  const rowX = offsetX + (rnd(2) > 0.5 ? 1 : -1) * width * 0.3;
  const rowZ0 = -depth * 0.32;
  for (let k = 0; k < units; k++) {
    const z = rowZ0 + k * 1.5;
    if (z > depth * 0.4) break;
    addBoxToGeoList(list, 1.1, 0.85, 1.2, rowX, roofY + 0.43, z);
    addCylinderToGeoList(list, 0.38, 0.38, 0.08, 10, rowX, roofY + 0.9, z);
  }
  // 室外機からペントハウスへ這うダクト
  addBoxToGeoList(list, 0.45, 0.45, depth * 0.38, (rowX + offsetX) * 0.5, roofY + 0.3, depth * 0.05);
  // アンテナ（1〜2本）：細いマストに八木アンテナの横棒
  const masts = rnd(3) > 0.45 ? 2 : 1;
  for (let m = 0; m < masts; m++) {
    const mx = offsetX + (rnd(4 + m) - 0.5) * width * 0.6;
    const mz = (rnd(6 + m) - 0.5) * depth * 0.6;
    const mh = 3.2 + rnd(8 + m) * 3.2;
    addCylinderToGeoList(list, 0.05, 0.08, mh, 6, mx, roofY + mh / 2, mz);
    for (let b = 0; b < 3; b++) {
      const by = roofY + mh * (0.62 + b * 0.14);
      const len = 1.2 - b * 0.25;
      addBoxToGeoList(list, len, 0.05, 0.05, mx, by, mz, 0, rnd(10 + m) * Math.PI, 0);
    }
  }
}

// 高層ビルの低層部（基壇・ポディウム）の面に、明かりの点いたロビーのガラス、柱型、
// ガラスの上の張り出した胴帯と軒下の照明、玄関の庇を付ける。のっぺりした箱に見えないように。
// lists = { conc, glass, metal, light }（材質別のジオメトリリスト）。faces は外向き法線 [nx, nz] の配列。
// 中心 (cx, cz)、幅 w（x 方向）・奥行き d（z 方向）・高さ h。entrance は玄関を付ける面の番号。
export function addPodiumFacade(lists, { cx = 0, cz = 0, w, d, h, faces, entrance = 0, bay = 3.4 }) {
  const box = (k, sx, sy, sz, x, y, z) => addBoxToGeoList(lists[k], sx, sy, sz, x, y, z);
  const gH = Math.min(h - 1.4, 4.4); // ガラスの高さ
  faces.forEach(([nx, nz], fi) => {
    const alongX = nz !== 0; // 面が x 方向に伸びる
    const n = nx || nz;
    const span = alongX ? w : d;
    const plane = alongX ? cz + nz * d / 2 : cx + nx * w / 2;
    const c = alongX ? cx : cz;
    // 面に沿った箱：u = 面に沿う位置、off = 面からの張り出し、len/dep = 沿う長さ/厚み
    const fb = (k, u, y, len, hgt, off, dep) => alongX
      ? box(k, len, hgt, dep, u, y, plane + n * off)
      : box(k, dep, hgt, len, plane + n * off, y, u);
    fb('glass', c, 0.25 + (gH - 0.25) / 2, span - 1.0, gH - 0.25, 0.04, 0.1);
    fb('metal', c, 2.95, span - 1.0, 0.08, 0.1, 0.08);           // 欄間の横桟
    fb('conc', c, 0.12, span + 0.4, 0.24, 0.3, 0.6);              // 足元の幅木
    const bays = Math.max(2, Math.round(span / bay));
    for (let k = 0; k <= bays; k++) {
      const u = c - span / 2 + 0.35 + k * (span - 0.7) / bays;
      if (!(fi === entrance && Math.abs(u - c) < 1.7)) fb('conc', u, gH / 2, 0.7, gH, 0.18, 0.46); // 柱型（玄関の前は抜く）
      if (k < bays) fb('metal', u + (span - 0.7) / bays / 2, gH / 2 + 0.12, 0.07, gH - 0.24, 0.1, 0.08); // 方立
    }
    fb('conc', c, gH + (h - gH) / 2, span + 0.5, h - gH, 0.22, 0.5); // 張り出した胴帯
    fb('light', c, gH - 0.04, span - 1.2, 0.06, 0.42, 0.08);       // 軒下の帯照明
    fb('metal', c, h + 0.06, span + 0.6, 0.12, 0.25, 0.62);         // 笠木
    if (fi === entrance) {
      fb('metal', c, 3.3, 6.4, 0.24, 1.3, 2.6);                     // 玄関庇
      fb('light', c, 3.16, 5.8, 0.04, 2.3, 0.1);
      fb('light', c, 1.3, 2.4, 2.3, 0.1, 0.06);                     // 明るい自動ドア
      fb('metal', c, 2.5, 2.7, 0.14, 0.14, 0.12);
    }
  });
}

// ロビーのガラス（中の照明が透けて暖かく光る）。読み込み時に1回だけ作る共有材質
// （街の組み立て中に作ると、その街を捨てたときに一緒に解放されてしまう。js/cities.js の disposeCity）
const lobbyGlassMat = new THREE.MeshStandardMaterial({ color: 0x23323f, emissive: 0xffe2bc, emissiveIntensity: 0.24,
  roughness: 0.18, metalness: 0.55, envMapIntensity: 1.4 });
export function getLobbyGlassMat() {
  return lobbyGlassMat;
}

// 窓テクスチャ（applyFacadeMapping）の柱間・階高。外壁の凹凸をそれに合わせて置く
export function facadeGrid(mat) {
  const m = mat && mat.userData && mat.userData.facadeMapping;
  return m ? { bay: m.tileW / m.bays, floor: m.tileH / m.floors } : { bay: 3.0, floor: 3.6 };
}

// 窓の面に奥行きを付ける：方立のフィン（柱間の境目＝物体座標で bay の倍数の位置）、
// 階ごとの庇（ワールドの高さで floor の倍数のすぐ上）、角の柱。faces は外向き法線 [nx, nz] の配列。
//   (cx, cz) は面を持つ箱の中心（窓の材質を貼ったメッシュの物体座標と同じ座標系で渡す）。
//   fins / ledges / corners は材質別のジオメトリリスト（null なら作らない）。ledgeEvery 階ごとに庇。
export function addFacadeRelief2({ fins = null, ledges = null, corners = null }, {
  cx = 0, cz = 0, w, d, y0, y1, faces, bay = 3.0, floor = 3.6, ledgeEvery = 1,
  finDepth = 0.32, finW = 0.16, ledgeDepth = 0.4, ledgeH = 0.16, cornerSize = 0.8, baseY = 0
}) {
  const H = y1 - y0;
  for (const [nx, nz] of faces) {
    const alongX = nz !== 0;
    const n = nx || nz;
    const half = (alongX ? w : d) / 2;
    const c = alongX ? cx : cz;
    const plane = alongX ? cz + nz * d / 2 : cx + nx * w / 2;
    const at = (list, u, y, len, hgt, off, dep) => alongX
      ? addBoxToGeoList(list, len, hgt, dep, u, y, plane + n * off)
      : addBoxToGeoList(list, dep, hgt, len, plane + n * off, y, u);
    if (fins) {
      for (let k = Math.ceil((c - half + 0.5) / bay); k * bay < c + half - 0.5; k++) {
        at(fins, k * bay, y0 + H / 2, finW, H, finDepth / 2, finDepth);
      }
    }
    if (ledges) {
      const step = floor * ledgeEvery;
      for (let y = baseY + Math.ceil((y0 - baseY + 0.8) / step) * step; y < y1 - 0.8; y += step) {
        at(ledges, c, y + 0.3, half * 2 + 0.1, ledgeH, ledgeDepth / 2, ledgeDepth);
      }
    }
  }
  if (corners) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBoxToGeoList(corners, cornerSize, H, cornerSize, cx + sx * (w / 2 - cornerSize * 0.3), y0 + H / 2, cz + sz * (d / 2 - cornerSize * 0.3));
    }
  }
}
