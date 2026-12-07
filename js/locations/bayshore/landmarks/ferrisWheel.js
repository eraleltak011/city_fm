// =========================================================================
// お台場遠景：大観覧車（左の海辺にそびえる。パレットタウンの大観覧車をモチーフに作り込んだモデル）
//   - 前後2枚のリム（外輪・内輪をジグザグのトラスでつないだ輪）。外輪・内輪は虹色に光る
//   - ハブ（車軸の筒・フランジ）から両側のリムへ張ったケーブルのスポーク
//   - 丸いカプセル形のゴンドラ（円柱の軸が回転軸と平行なので、輪と一緒に回しても向きが変わらない）
//   - 前後のA形の脚と筋交い、足元の乗り場の建物と階段
//   ゴンドラは InstancedMesh（色を毎フレーム流す）、静的な構造は材質ごとに結合する。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { addBeam, addTaperBeam, placeGeo } from './common.js';

const R_OUT = 28;      // 外輪
const R_IN = 25.6;     // 内輪
const RIM_Z = 1.3;     // 前後のリムの間隔（半分）
const HUB_Y = 40;
const GONDOLAS = 36;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildFerrisWheel({ group }) {
  const ferrisRimOuterMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const ferrisRimInnerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ee, roughness: 0.45, metalness: 0.5,
    emissive: 0x4a556c, emissiveIntensity: 0.5 });
  const cableMat = makeHDRNeonMat(0xe8f0ff, 0.9);
  const _fwColor = new THREE.Color();
  const ferrisWheel = new THREE.Group();
  const ferrisRotor = new THREE.Group();

  // 1. 回転部：前後のリム（外輪・内輪は光る輪、間をジグザグのトラス）
  const truss = [], cables = [], hub = [];
  for (const z of [-RIM_Z, RIM_Z]) {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(R_OUT, 0.42, 8, 96), ferrisRimOuterMat);
    outer.position.z = z;
    const inner = new THREE.Mesh(new THREE.TorusGeometry(R_IN, 0.3, 6, 96), ferrisRimInnerMat);
    inner.position.z = z;
    ferrisRotor.add(outer, inner);
    const N = 72;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      const rA = i % 2 ? R_IN : R_OUT, rB = i % 2 ? R_OUT : R_IN;
      addBeam(truss, V(Math.cos(a0) * rA, Math.sin(a0) * rA, z), V(Math.cos(a1) * rB, Math.sin(a1) * rB, z), 0.09, 4);
    }
  }
  // 前後のリムをつなぐ横材（ゴンドラの取り付け位置ごと）
  for (let i = 0; i < GONDOLAS; i++) {
    const a = (i / GONDOLAS) * Math.PI * 2;
    for (const r of [R_OUT, R_IN]) addBeam(truss, V(Math.cos(a) * r, Math.sin(a) * r, -RIM_Z), V(Math.cos(a) * r, Math.sin(a) * r, RIM_Z), 0.1, 4);
    // ゴンドラを吊る腕（外輪から外へ）
    addBeam(truss, V(Math.cos(a) * R_OUT, Math.sin(a) * R_OUT, 0), V(Math.cos(a) * (R_OUT + 1.3), Math.sin(a) * (R_OUT + 1.3), 0), 0.12, 4);
  }
  // 2. ケーブルのスポーク：ハブの両端から反対側のリムへ交差させて張る（自転車の車輪と同じ）
  const SPOKES = 32;
  for (let i = 0; i < SPOKES; i++) {
    const a = (i / SPOKES) * Math.PI * 2;
    for (const side of [-1, 1]) {
      const aa = a + side * 0.035;
      addBeam(cables, V(Math.cos(a) * 1.6, Math.sin(a) * 1.6, side * 2.4), V(Math.cos(aa) * R_IN, Math.sin(aa) * R_IN, -side * RIM_Z), 0.05, 3);
    }
  }
  // 3. ハブ：車軸の筒・両端のフランジ・中央の光るリング
  addCylinderToGeoList(hub, 1.7, 1.7, 5.2, 16, 0, 0, 0, Math.PI / 2, 0, 0);
  for (const z of [-2.4, 2.4]) addCylinderToGeoList(hub, 2.4, 2.4, 0.4, 16, 0, 0, z, Math.PI / 2, 0, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    addBoxToGeoList(hub, 0.3, 3.4, 0.3, Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0, 0, 0, a);
  }
  ferrisRotor.add(new THREE.Mesh(mergeGeos(truss), steelMat), new THREE.Mesh(mergeGeos(cables), cableMat),
    new THREE.Mesh(mergeGeos(hub), steelMat));
  const hubLight = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.18, 6, 24), sharedMat.neonPink);
  hubLight.position.z = 2.65;
  ferrisRotor.add(hubLight);

  // 4. ゴンドラ：丸いカプセル（ガラスの胴と上下の帽子を1つの形に）
  const capsule = [];
  addCylinderToGeoList(capsule, 1.15, 1.15, 1.9, 14, 0, 0, 0, Math.PI / 2, 0, 0);
  placeGeo(capsule, new THREE.SphereGeometry(1.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0.95, Math.PI / 2, 0, 0, 1, 0.45, 1);
  placeGeo(capsule, new THREE.SphereGeometry(1.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, -0.95, -Math.PI / 2, 0, 0, 1, 0.45, 1);
  const gondolaInst = new THREE.InstancedMesh(mergeGeos(capsule),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), GONDOLAS);
  const ferrisGondolas = gondolaInst;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < GONDOLAS; i++) {
    const ang = (i / GONDOLAS) * Math.PI * 2;
    dummy.position.set(Math.cos(ang) * (R_OUT + 2.4), Math.sin(ang) * (R_OUT + 2.4), 0);
    dummy.updateMatrix();
    gondolaInst.setMatrixAt(i, dummy.matrix);
    gondolaInst.setColorAt(i, _fwColor.setRGB(1, 1, 1));
  }
  ferrisRotor.add(gondolaInst);
  ferrisRotor.position.y = HUB_Y;
  ferrisWheel.add(ferrisRotor);

  // 5. 支柱：前後のA形の脚（先細り）・筋交い・車軸受け
  const legs = [], station = [], glass = [];
  for (const z of [-1, 1]) {
    const top = V(0, HUB_Y, z * 3.0);
    const footL = V(-15, -1, z * 7.5), footR = V(15, -1, z * 7.5);
    addTaperBeam(legs, footL, top, 1.15, 0.6, 10);
    addTaperBeam(legs, footR, top, 1.15, 0.6, 10);
    // 脚のあいだの水平材と斜めの筋交い
    for (const t of [0.28, 0.55]) {
      const a = footL.clone().lerp(top, t), b = footR.clone().lerp(top, t);
      addBeam(legs, a, b, 0.32, 6);
      if (t === 0.28) {
        addBeam(legs, footL.clone().lerp(top, 0.05), b, 0.2, 6);
        addBeam(legs, footR.clone().lerp(top, 0.05), a, 0.2, 6);
      }
    }
    addCylinderToGeoList(legs, 1.4, 1.4, 1.6, 12, 0, HUB_Y, z * 3.1, Math.PI / 2, 0, 0); // 軸受け
  }
  // 前後のA形をつなぐ桁
  for (const t of [0.28, 0.55]) {
    for (const sx of [-1, 1]) {
      const p0 = V(sx * 15, -1, -7.5).lerp(V(0, HUB_Y, -3), t), p1 = V(sx * 15, -1, 7.5).lerp(V(0, HUB_Y, 3), t);
      addBeam(legs, p0, p1, 0.28, 6);
    }
  }
  // 6. 足元の乗り場（ガラス張りの2階建て・ゴンドラの最下点へ上がる階段）
  addBoxToGeoList(station, 22, 0.6, 12, 0, 0.3, 0);
  addBoxToGeoList(station, 18, 0.5, 9, 0, 5.4, 0);
  addBoxToGeoList(station, 20, 0.4, 11, 0, 8.4, 0);   // 乗り場の屋根
  for (const x of [-8.6, -3, 3, 8.6]) for (const z of [-4.2, 4.2]) addBoxToGeoList(station, 0.35, 8.0, 0.35, x, 4.4, z);
  addBoxToGeoList(glass, 17.2, 4.4, 8.4, 0, 2.8, 0);
  addBoxToGeoList(glass, 17.2, 2.4, 8.4, 0, 6.8, 0);
  for (let s = 0; s < 12; s++) addBoxToGeoList(station, 2.6, 0.45, 0.8, -11.5, 0.45 + s * 0.45, 5.6 - s * 0.8);
  const stationMat = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.6, metalness: 0.15,
    emissive: 0x3c3830, emissiveIntensity: 0.5 });
  ferrisWheel.add(new THREE.Mesh(mergeGeos(legs), steelMat), new THREE.Mesh(mergeGeos(station), stationMat),
    new THREE.Mesh(mergeGeos(glass), makeHDRNeonMat(0xffd6a0, 0.9)));
  const stationNeon = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.25, 11.2), sharedMat.neonPink);
  stationNeon.position.y = 8.15;
  ferrisWheel.add(stationNeon);

  ferrisWheel.rotation.y = 0.38;
  ferrisWheel.position.set(-68, -2, -255);
  group.add(ferrisWheel);

  return { ferrisWheel, ferrisRotor, ferrisRimOuterMat, ferrisRimInnerMat, ferrisGondolas, _fwColor };
}

export function updateFerrisLights(parts, elapsed) {
  const { ferrisRimOuterMat, ferrisRimInnerMat, ferrisGondolas, _fwColor } = parts;
  const cycle = elapsed % 24;
  const mode = cycle < 9 ? 0 : cycle < 16 ? 1 : 2;
  const hueBase = (elapsed * 0.05) % 1;
  ferrisRimOuterMat.color.setHSL(hueBase, 0.9, 0.6).multiplyScalar(2.0);
  ferrisRimInnerMat.color.setHSL((hueBase + 0.33) % 1, 0.9, 0.6).multiplyScalar(2.0);
  if (!ferrisGondolas) return;
  const n = ferrisGondolas.count;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if (mode === 0) {
      // 虹が回転
      _fwColor.setHSL((u + elapsed * 0.08) % 1, 1.0, 0.6).multiplyScalar(2.0);
    } else if (mode === 1) {
      // 光の粒が周回（チェイス）
      const head = (elapsed * 0.45) % 1;
      const dist = Math.min(Math.abs(u - head), 1 - Math.abs(u - head));
      const k = Math.max(0, 1 - dist * 7);
      _fwColor.setRGB(0.25 + k * 1.9, 0.12 + k * 1.2, 0.5 + k * 1.6);
    } else {
      // 全体が同色でゆっくり呼吸
      const k = 0.55 + 0.45 * Math.sin(elapsed * 3.0);
      _fwColor.setHSL(hueBase, 0.95, 0.55).multiplyScalar(0.6 + k * 1.6);
    }
    ferrisGondolas.setColorAt(i, _fwColor);
  }
  ferrisGondolas.instanceColor.needsUpdate = true;
}

// 観覧車の回転
export function spinFerrisWheel({ ferrisRotor }, dt) {
  ferrisRotor.rotation.z += dt * 0.14;
}
