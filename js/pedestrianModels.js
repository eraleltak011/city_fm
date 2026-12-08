import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roundedBox, batchStaticModelParts } from './modelDetails.js';

// 歩行者：体型・服装・髪型・持ち物を「型」で作り分ける（index から決まる。乱数は使わない）
//   0 スーツのサラリーマン（ネクタイ・ブリーフケース） / 1 トレンチコート / 2 OL（ブラウスと膝丈スカート・ショルダーバッグ）
//   3 80sカジュアル（ブルゾンとジーンズ・白スニーカー） / 4 ボディコン（明るいワンピース・長いソバージュ） / 5 学ラン
//   関節（脚・膝・足・腕・肘・胴・頭）の構成は共通。batchPedestrians が1つの SkinnedMesh にまとめる。
const M = (color, roughness = 0.85, metalness = 0.02) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const skinMats = [0xd9ac8d, 0xe5bea0, 0xbc8f70, 0xf0cbb1].map(c => M(c, 0.8));
const hairMats = [0x1b1716, 0x2b211c, 0x3a2a20, 0x14110f].map(c => M(c, 0.95));
const suitMats = [0x232a3a, 0x3a3d44, 0x2a2622, 0x1c2230].map(c => M(c, 0.9));
const tieMats = [0x8a1f2c, 0x1f3f8a, 0x7a6a1f, 0x5a2a6e].map(c => M(c, 0.6));
const trenchMats = [0xb39a72, 0x8f7c5c, 0x5e5a52].map(c => M(c, 0.92));
const blouseMats = [0xf2efe6, 0xf3d6dc, 0xd8e6f2].map(c => M(c, 0.9));
const skirtMats = [0x2c3452, 0x5a2a3a, 0x3c4a3a, 0x7a6a58].map(c => M(c, 0.9));
const blousonMats = [0xc0283a, 0x1f8a8a, 0xe0a020, 0x3a3aa0].map(c => M(c, 0.75));
const dressMats = [0xff3d8e, 0x8a2be2, 0x00a6c8, 0xff7a1a].map(c => M(c, 0.55, 0.08));
const jeans = M(0x2f4a78, 0.92);
const slacks = M(0x22262e, 0.92);
const gakuran = M(0x0e0f14, 0.9);
const stockings = M(0x3a2c2a, 0.6);
const shirtMat = M(0xdedcd2, 0.92);
const shoeMat = M(0x1c1a1c, 0.4, 0.05);
const sneakerMat = M(0xeeeeea, 0.7);
const eyeMat = M(0x211e20, 0.5);
const goldMat = M(0xc9a447, 0.35, 0.8);
const metalMat = M(0x8e969c, 0.35, 0.8);
const leatherMats = [0x3b2b25, 0x1a1414, 0x6a3a22].map(c => M(c, 0.6));

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function ellipsoid(parent, material, x, y, z, sx, sy, sz, ws = 10, hs = 8) {
  const geometry = new THREE.SphereGeometry(1, ws, hs);
  geometry.scale(sx, sy, sz);
  return mesh(parent, geometry, material, x, y, z);
}

// 回転体（断面 [半径, 高さ] の列）を前後に潰した形。胴・スカート・コートの裾に使う
function lathe(parent, material, profile, depth, y = 0, segs = 12) {
  const geo = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segs);
  geo.scale(1, 1, depth);
  return mesh(parent, geo, material, 0, y, 0);
}

function limb(material, length, top, bottom, cap = top) {
  const group = new THREE.Group();
  mesh(group, new THREE.CylinderGeometry(top, bottom, length, 8), material, 0, -length / 2, 0);
  ellipsoid(group, material, 0, -0.02, 0, cap, cap, cap, 8, 6);
  batchStaticModelParts(group);
  return group;
}

const TYPES = ['suit', 'trench', 'office', 'casual', 'bodycon', 'student'];

export function createPedestrian(index) {
  const type = TYPES[index % TYPES.length];
  const v = Math.floor(index / TYPES.length);
  const female = type === 'office' || type === 'bodycon';
  const person = new THREE.Group();
  const skin = skinMats[(index * 3) % skinMats.length];
  const hair = hairMats[(index + v) % hairMats.length];

  // 型ごとの材質
  const top = type === 'suit' ? suitMats[v % suitMats.length]
    : type === 'trench' ? trenchMats[v % trenchMats.length]
    : type === 'office' ? blouseMats[v % blouseMats.length]
    : type === 'casual' ? blousonMats[v % blousonMats.length]
    : type === 'bodycon' ? dressMats[v % dressMats.length] : gakuran;
  const legMat = female ? stockings : type === 'casual' ? jeans : type === 'student' ? gakuran
    : type === 'suit' ? top : slacks;
  const sleeve = top;
  const shoe = type === 'casual' ? sneakerMat : shoeMat;

  // 胴：腰→くびれ→胸→肩の回転体。女性はくびれを強く、肩を細く
  const torso = new THREE.Group();
  torso.position.y = 1.08;
  const sw = female ? 0.2 : 0.24; // 肩幅
  const prof = female
    ? [[0.0, -0.1], [0.17, -0.1], [0.155, 0.02], [0.135, 0.12], [0.165, 0.24], [0.17, 0.33], [0.12, 0.4], [0.05, 0.42]]
    : [[0.0, -0.1], [0.185, -0.1], [0.18, 0.04], [0.19, 0.18], [0.215, 0.3], [0.2, 0.36], [0.13, 0.41], [0.055, 0.43]];
  lathe(torso, top, prof, 0.62);
  // 肩の丸み
  for (const side of [-1, 1]) ellipsoid(torso, top, side * (sw - 0.02), 0.34, 0, 0.075, 0.07, 0.08, 8, 6);
  mesh(torso, new THREE.CylinderGeometry(0.058, 0.062, 0.1, 8), skin, 0, 0.45, 0);

  if (type === 'suit') {
    mesh(torso, roundedBox(0.1, 0.24, 0.02, 0.008), shirtMat, 0, 0.27, 0.115);
    mesh(torso, roundedBox(0.035, 0.22, 0.012, 0.004), tieMats[v % tieMats.length], 0, 0.25, 0.128);
    for (const side of [-1, 1]) {
      const lapel = mesh(torso, roundedBox(0.07, 0.2, 0.02, 0.006), top, side * 0.06, 0.27, 0.122);
      lapel.rotation.z = side * -0.32;
    }
  } else if (type === 'trench') {
    // 膝まである裾・ベルト・ダブルのボタン・大きな襟
    lathe(torso, top, [[0.0, -0.02], [0.19, -0.02], [0.215, -0.3], [0.24, -0.58], [0.0, -0.58]], 0.66);
    mesh(torso, new THREE.TorusGeometry(0.17, 0.018, 4, 16), leatherMats[1], 0, 0.02, 0).scale.set(1, 1, 0.62);
    for (let b = 0; b < 2; b++) for (const side of [-1, 1]) ellipsoid(torso, leatherMats[1], side * 0.05, 0.18 - b * 0.1, 0.12, 0.012, 0.012, 0.008, 6, 4);
    for (const side of [-1, 1]) {
      const collar = mesh(torso, roundedBox(0.1, 0.12, 0.025, 0.008), top, side * 0.08, 0.37, 0.09);
      collar.rotation.z = side * -0.5;
    }
  } else if (type === 'office') {
    // 膝丈のフレアスカート（胴と一緒に動く）
    lathe(torso, skirtMats[v % skirtMats.length], [[0.0, -0.08], [0.165, -0.08], [0.2, -0.3], [0.23, -0.5], [0.0, -0.5]], 0.72);
    mesh(torso, roundedBox(0.09, 0.05, 0.02, 0.006), top, 0, 0.4, 0.09);
  } else if (type === 'casual') {
    // 丈の短いブルゾン：裾のリブと肩のライン
    mesh(torso, new THREE.TorusGeometry(0.185, 0.03, 4, 16), top, 0, -0.08, 0).scale.set(1, 1, 0.62);
    mesh(torso, roundedBox(0.012, 0.42, 0.012, 0.004), metalMat, 0, 0.14, 0.125);
  } else if (type === 'bodycon') {
    // 体に沿った短いワンピース（太ももの上まで）・肩パッド
    lathe(torso, top, [[0.0, -0.06], [0.165, -0.06], [0.175, -0.22], [0.0, -0.22]], 0.66);
    for (const side of [-1, 1]) ellipsoid(torso, top, side * 0.19, 0.36, 0, 0.07, 0.035, 0.07, 8, 4);
    mesh(torso, new THREE.TorusGeometry(0.06, 0.008, 4, 12), goldMat, 0, 0.38, 0.03).rotation.x = Math.PI / 2;
  } else {
    // 学ラン：立て襟と金ボタン
    mesh(torso, new THREE.CylinderGeometry(0.075, 0.08, 0.06, 10), top, 0, 0.42, 0);
    for (let b = 0; b < 5; b++) ellipsoid(torso, goldMat, 0, 0.36 - b * 0.085, 0.118, 0.013, 0.013, 0.009, 6, 4);
  }
  batchStaticModelParts(torso);
  person.add(torso);

  // 頭
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0);
  ellipsoid(head, skin, 0, 0, 0, 0.1, 0.135, 0.11);
  ellipsoid(head, skin, 0, -0.065, 0.02, 0.08, 0.07, 0.08);
  for (const side of [-1, 1]) {
    ellipsoid(head, skin, side * 0.1, -0.01, 0, 0.018, 0.034, 0.024, 6, 4);
    ellipsoid(head, eyeMat, side * 0.036, 0.015, 0.098, 0.012, 0.007, 0.006, 6, 4);
    mesh(head, roundedBox(0.04, 0.008, 0.01, 0.003), hair, side * 0.037, 0.04, 0.1);
  }
  ellipsoid(head, skin, 0, -0.012, 0.104, 0.02, 0.03, 0.03, 6, 4);
  ellipsoid(head, M(female ? 0xb0384a : 0x9a6a5a, 0.6), 0, -0.07, 0.095, 0.026, 0.01, 0.01, 6, 4);
  // 髪型：短髪 / 七三 / 長い髪 / ソバージュ / 坊主刈りに学帽
  const cap = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const cp = cap.attributes.position;
  for (let i = 0; i < cp.count; i++) if (cp.getZ(i) > 0.2) cp.setY(i, Math.max(cp.getY(i), 0.38)); // 額を出す
  cap.computeVertexNormals();
  if (type === 'bodycon') {
    cap.scale(0.15, 0.17, 0.15);
    mesh(head, cap, hair, 0, 0.02, -0.01);
    // 肩まで広がるソバージュ
    ellipsoid(head, hair, 0, -0.1, -0.06, 0.17, 0.2, 0.12);
    for (const side of [-1, 1]) ellipsoid(head, hair, side * 0.12, -0.12, 0.0, 0.07, 0.15, 0.08, 8, 6);
  } else if (type === 'office') {
    cap.scale(0.12, 0.15, 0.125);
    mesh(head, cap, hair, 0, 0.015, -0.012);
    // 肩にかかるストレート
    mesh(head, roundedBox(0.23, 0.3, 0.08, 0.035), hair, 0, -0.12, -0.075);
  } else if (type === 'student') {
    cap.scale(0.108, 0.13, 0.115);
    mesh(head, cap, hair, 0, 0.012, -0.012);
    mesh(head, new THREE.CylinderGeometry(0.118, 0.118, 0.07, 14), gakuran, 0, 0.11, -0.005);
    mesh(head, roundedBox(0.2, 0.012, 0.09, 0.004), gakuran, 0, 0.08, 0.1);
  } else {
    cap.scale(0.114, type === 'casual' ? 0.17 : 0.145, 0.12);
    mesh(head, cap, hair, 0, 0.015, -0.015);
    if (type === 'casual') ellipsoid(head, hair, 0, 0.09, 0.04, 0.1, 0.05, 0.07, 8, 4); // 前髪のボリューム
  }
  if (type === 'suit' && v % 2 === 0) {
    for (const side of [-1, 1]) mesh(head, roundedBox(0.06, 0.028, 0.012, 0.005), eyeMat, side * 0.037, 0.015, 0.11);
  }
  batchStaticModelParts(head);
  torso.add(head);

  // 脚と腕
  const legs = [], knees = [], feet = [], arms = [], elbows = [];
  const thighR = female ? 0.072 : 0.086, shinR = female ? 0.052 : 0.064;
  for (const side of [-1, 1]) {
    const thigh = limb(legMat, 0.42, thighR, shinR + 0.008);
    thigh.position.set(side * (female ? 0.085 : 0.1), 0.89, 0);
    const shin = limb(legMat, 0.39, shinR, female ? 0.036 : 0.046);
    shin.position.y = -0.42;
    const foot = new THREE.Group();
    foot.position.y = -0.39;
    if (female) {
      // パンプス：細い甲とヒール
      mesh(foot, roundedBox(0.08, 0.06, 0.2, 0.025), shoeMat, 0, -0.02, 0.05);
      mesh(foot, new THREE.CylinderGeometry(0.012, 0.01, 0.07, 6), shoeMat, 0, -0.06, -0.04);
    } else {
      mesh(foot, roundedBox(0.115, 0.085, 0.235, 0.035), shoe, 0, -0.02, 0.054);
      mesh(foot, roundedBox(0.118, 0.022, 0.24, 0.008), type === 'casual' ? M(0xc8c8c0, 0.8) : eyeMat, 0, -0.063, 0.054);
    }
    batchStaticModelParts(foot);
    shin.add(foot); thigh.add(shin); person.add(thigh);
    legs.push(thigh); knees.push(shin); feet.push(foot);

    const upper = limb(sleeve, 0.27, female ? 0.058 : 0.07, female ? 0.048 : 0.056);
    upper.position.set(side * (sw + 0.01), 0.33, 0);
    upper.rotation.z = side * 0.06;
    const forearm = limb(type === 'bodycon' ? skin : sleeve, 0.25, female ? 0.047 : 0.056, female ? 0.036 : 0.044);
    forearm.position.y = -0.27;
    // 手（親指の膨らみつき）
    ellipsoid(forearm, skin, 0, -0.29, 0.005, 0.04, 0.062, 0.032, 8, 6);
    ellipsoid(forearm, skin, side * -0.03, -0.27, 0.02, 0.015, 0.03, 0.015, 6, 4);
    if (side === -1) {
      // 持ち物：鞄の種類は型で決まる
      if (type === 'suit') {
        mesh(forearm, roundedBox(0.09, 0.3, 0.4, 0.02), leatherMats[v % leatherMats.length], 0.02, -0.5, 0.02);
        mesh(forearm, new THREE.TorusGeometry(0.04, 0.009, 4, 8, Math.PI), metalMat, 0.02, -0.33, 0.02);
      } else if (type === 'casual' && v % 2 === 0) {
        // 紙のショッピングバッグ
        mesh(forearm, roundedBox(0.1, 0.32, 0.3, 0.01), M(v % 4 === 0 ? 0xf2e6cf : 0xd23a6a, 0.95), 0.02, -0.5, 0.02);
      } else if (type === 'bodycon') {
        mesh(forearm, roundedBox(0.04, 0.09, 0.17, 0.015), goldMat, 0.03, -0.33, 0.02);
      }
    } else if (type === 'office') {
      // 肩掛けのバッグ（腕の外側に沿う）
      mesh(upper, roundedBox(0.06, 0.2, 0.26, 0.02), leatherMats[(v + 1) % leatherMats.length], side * 0.06, -0.24, 0);
    }
    batchStaticModelParts(forearm);
    upper.add(forearm); torso.add(upper);
    arms.push(upper); elbows.push(forearm);
  }
  const umbrella = new THREE.Group();
  const canopy = new THREE.SphereGeometry(0.7, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.36);
  canopy.scale(1, 0.38, 1);
  const fabric = (female ? dressMats[v % dressMats.length] : suitMats[v % suitMats.length]).clone();
  fabric.side = THREE.DoubleSide;
  mesh(umbrella, canopy, fabric, 0, 1.92, 0);
  mesh(umbrella, new THREE.CylinderGeometry(0.009, 0.009, 1.12, 6), metalMat, 0, 1.53, 0);
  batchStaticModelParts(umbrella);
  umbrella.position.set(0.26, 0, 0.18); umbrella.visible = false;
  person.add(umbrella);
  const scale = (female ? 0.92 : 0.98) + (index % 5) * 0.025 - (type === 'student' ? 0.04 : 0);
  person.scale.setScalar(scale);
  person.userData = { dir: index % 3 === 0 ? 1 : -1, walkSpeed: (female ? 1.15 : 1.05) + index % 4 * 0.12,
    phase: index * 2.399, umbrella, legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1],
    knees, feet, elbows, torso, head, stride: (female ? 0.24 : 0.29) + index % 3 * 0.03, female };
  return person;
}

export function animatePedestrian(person, elapsed) {
  const rig = person.userData;
  const phase = elapsed * rig.walkSpeed * 5.2 + rig.phase;
  const swing = Math.sin(phase);
  rig.legL.rotation.x = -swing * rig.stride;
  rig.legR.rotation.x = swing * rig.stride;
  rig.knees[0].rotation.x = 0.08 + Math.max(0, -swing) * 0.6;
  rig.knees[1].rotation.x = 0.08 + Math.max(0, swing) * 0.6;
  rig.feet[0].rotation.x = -rig.knees[0].rotation.x * 0.45;
  rig.feet[1].rotation.x = -rig.knees[1].rotation.x * 0.45;
  rig.armL.rotation.x = swing * 0.24;
  rig.armR.rotation.x = rig.umbrella.visible ? -0.2 : -swing * 0.21;
  rig.elbows[0].rotation.x = -0.16 - Math.max(0, swing) * 0.12;
  rig.elbows[1].rotation.x = rig.umbrella.visible ? -1.1 : -0.18 - Math.max(0, -swing) * 0.1;
  rig.torso.rotation.y = -swing * (rig.female ? 0.07 : 0.05);
  rig.torso.rotation.z = Math.cos(phase) * (rig.female ? 0.03 : 0.015);
  rig.torso.rotation.x = 0.03;
  rig.head.rotation.y = swing * 0.018;
  person.position.y = 0.31 + Math.cos(phase * 2) * 0.012;
  person.rotation.z = swing * 0.008;
}

// 歩行者全員を1つの SkinnedMesh（描画1回）にまとめる。
// 各部品の頂点を、動かす関節（Group）のローカル座標のまま1本の骨に重み1で割り当て、
// 関節の Group をそのまま骨として使う。アニメーション（animatePedestrian）は従来どおり Group を回すだけ。
// 色は材質の色を頂点カラーに移す。非表示（person.visible / umbrella.visible）は描画では効かないので、
// syncPedestrianVisibility で関節のスケールを 0 にして隠す。
export function batchPedestrians(people, parent) {
  const bones = [];
  const boneIndex = new Map();
  const geometries = [];
  const tmpColor = new THREE.Color();
  for (const person of people) {
    person.userData.baseScale = person.scale.x;
    const meshes = [];
    person.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (const m of meshes) {
      const joint = m.parent;
      if (!boneIndex.has(joint)) { boneIndex.set(joint, bones.length); bones.push(joint); }
      m.updateMatrix();
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      if (m.material.side === THREE.DoubleSide) g = withBackFaces(g);
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      const skinIndex = new Uint16Array(n * 4);
      const skinWeight = new Float32Array(n * 4);
      tmpColor.copy(m.material.color);
      const bi = boneIndex.get(joint);
      for (let v = 0; v < n; v++) {
        colors[v * 3] = tmpColor.r; colors[v * 3 + 1] = tmpColor.g; colors[v * 3 + 2] = tmpColor.b;
        skinIndex[v * 4] = bi; skinWeight[v * 4] = 1;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
      geometries.push(g);
      joint.remove(m);
    }
  }
  const geometry = mergeGeometries(geometries);
  geometries.forEach(g => g.dispose());
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.frustumCulled = false; // 歩行者は街区を周回するので、起動時の境界球では判定できない
  const identity = bones.map(() => new THREE.Matrix4());
  mesh.bind(new THREE.Skeleton(bones, identity), new THREE.Matrix4());
  parent.add(mesh);
  people.forEach(syncPedestrianVisibility);
  return mesh;
}

function withBackFaces(g) {
  const pos = g.attributes.position.array;
  const nor = g.attributes.normal.array;
  const n = pos.length / 3;
  const outP = new Float32Array(pos.length * 2);
  const outN = new Float32Array(nor.length * 2);
  outP.set(pos); outN.set(nor);
  for (let t = 0; t < n; t += 3) {
    for (let k = 0; k < 3; k++) {
      const src = t + (2 - k), dst = n + t + k; // 頂点順を反転して裏面を作る
      for (let c = 0; c < 3; c++) {
        outP[dst * 3 + c] = pos[src * 3 + c];
        outN[dst * 3 + c] = -nor[src * 3 + c];
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(outP, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(outN, 3));
  return out;
}

export function syncPedestrianVisibility(person) {
  const s = person.visible ? person.userData.baseScale : 0;
  if (person.scale.x !== s) person.scale.setScalar(s);
  const u = person.userData.umbrella;
  const us = u.visible ? 1 : 0;
  if (u.scale.x !== us) u.scale.setScalar(us);
}
