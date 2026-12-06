// 区間専用景観。生成は起動時のみ、構造材はマテリアルごとに結合する。
import * as THREE from 'three';
import { sharedMat, officeTowerMats, createSignTexture, makeHDRNeonMat,
  mergeGeos, addBoxToGeoList, addCylinderToGeoList } from './materials.js';
import { addBranch } from './vegetationGeometry.js';
import { modelMats, addTreeCrown } from './modelDetails.js';
import { placeInShinjuku, SHINJUKU_STREET_LANDMARKS } from './shinjukuSections.js';

export const shinjukuLandmarks = new THREE.Group();
const fixtures = [];
const warm = makeHDRNeonMat(0xffc479, 1.8);
const green = makeHDRNeonMat(0x71de92, 1.4);
const foliage = modelMats.foliage;

function merged(parent, geos, material) {
  const geometry = mergeGeos(geos);
  if (geometry) parent.add(new THREE.Mesh(geometry, material));
}

function sign(parent, text, width, height, x, y, z, materialColor = '#133748') {
  const texture = createSignTexture(text, materialColor, '#fff4d4', '#86e7b3', false);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function fixture(group, distance, behind = 180) {
  fixtures.push({ group, distance, behind });
  shinjukuLandmarks.add(group);
}

// 西新宿のオフィス群。沿道を開けても高層街の奥行きが続く。
for (let i = 0; i < 8; i++) {
  const group = new THREE.Group();
  const concrete = [], windows = [];
  for (const side of [-1, 1]) {
    const h = 48 + (i % 3) * 19;
    const x = side * (33 + (i % 2) * 16);
    addBoxToGeoList(windows, 19, h, 27, x, h / 2, 0);
    addBoxToGeoList(concrete, 23, 5, 30, x, 2.5, 0);
    for (let offset = -8; offset <= 8; offset += 4) {
      addBoxToGeoList(concrete, 0.35, h, 27.5, x + offset, h / 2, 0);
    }
  }
  merged(group, concrete, sharedMat.concrete);
  merged(group, windows, officeTowerMats[i % officeTowerMats.length]);
  fixture(group, 90 + i * 120, 100);
}

// 中央公園：街路の左側に低い生垣、樹冠、暖色の園路照明。
for (let i = 0; i < 8; i++) {
  const group = new THREE.Group();
  const trunks = [], crowns = [], lamps = [], lampPoles = [];
  for (let j = 0; j < 10; j++) {
    const x = -23 - (j % 3) * 12;
    const z = -48 + Math.floor(j / 3) * 29;
    addBranch(trunks, x, 0, z, x + 0.16, 5.5, z - 0.1, 0.28, 0.1);
    addTreeCrown(crowns, x, 7.3, z, 3.1 + (j % 3) * 0.25, j + i);
    // 上向きの枝が幹から樹冠へつながる。
    for (let branch = 0; branch < 4; branch++) {
      const angle = branch * 2.4 + j;
      const bx = x + Math.cos(angle) * 1.8, bz = z + Math.sin(angle) * 1.8;
      addBranch(trunks, x, 3.7, z, bx, 6.5 + branch % 2 * 0.6, bz, 0.11, 0.035);
      addBranch(trunks, bx, 6.5 + branch % 2 * 0.6, bz, bx + Math.cos(angle) * 0.7, 7.6, bz + Math.sin(angle) * 0.7, 0.035, 0.01);
    }
  }
  addBoxToGeoList(crowns, 1.5, 1.1, 106, -18.5, 0.55, 0);
  for (const z of [-38, 0, 38]) {
    addBoxToGeoList(lampPoles, 0.18, 4, 0.18, -20, 2, z);
    addBoxToGeoList(lamps, 0.8, 0.5, 0.8, -20, 4, z);
  }
  merged(group, trunks, modelMats.bark);
  merged(group, lampPoles, sharedMat.steel);
  merged(group, crowns, foliage);
  merged(group, lamps, warm);
  if (i === 1) sign(group, '新宿中央公園', 13, 2.4, -28, 3.5, 20);
  fixture(group, 1020 + i * 120, 130);
}

// 南口駅舎：階段状の駅ビル、軒下照明、緑の駅名サイン。
const station = new THREE.Group();
{
  const walls = [], glass = [], lights = [];
  addBoxToGeoList(walls, 33, 7, 90, 38, 3.5, 0);
  addBoxToGeoList(glass, 29, 14, 82, 40, 14, 0);
  addBoxToGeoList(walls, 36, 0.8, 94, 37, 7.2, 0);
  for (let z = -40; z <= 40; z += 10) {
    addBoxToGeoList(walls, 1, 6, 1, 20, 3, z);
    addBoxToGeoList(lights, 0.35, 0.2, 7, 21, 6.6, z);
  }
  merged(station, walls, sharedMat.concrete);
  merged(station, glass, officeTowerMats[0]);
  merged(station, lights, warm);
  sign(station, '新宿駅 南口 // SHINJUKU', 29, 4, 38, 11, 45.2);
  fixture(station, 2130, 170);
}

// 大ガード：本線を跨ぐ鉄道橋。下面・背面にも構造材を設ける。
const railway = new THREE.Group();
const train = new THREE.Group();
{
  const steel = [], concrete = [];
  for (const x of [-16, 16]) {
    addBoxToGeoList(concrete, 3, 8, 15, x, 4, 0);
  }
  addBoxToGeoList(concrete, 104, 0.9, 13, 0, 8.4, 0);
  for (const z of [-6, 6]) {
    addBoxToGeoList(steel, 104, 2, 0.5, 0, 9.5, z);
    for (let x = -49; x < 50; x += 7) {
      addBoxToGeoList(steel, 0.45, 3, 0.5, x, 10, z);
    }
  }
  merged(railway, concrete, sharedMat.concrete);
  merged(railway, steel, sharedMat.steel);
  sign(railway, '新宿大ガード // WEST ← → EAST', 20, 1.5, 0, 7.3, 6.6);
  const bodies = [], stripes = [], windows = [];
  for (let car = 0; car < 4; car++) {
    const x = (car - 1.5) * 19;
    addBoxToGeoList(bodies, 18, 3.2, 3.4, x, 11.2, 0);
    addBoxToGeoList(stripes, 18.1, 0.45, 3.5, x, 10.6, 0);
    for (let w = -7; w <= 7; w += 3.5) {
      addBoxToGeoList(windows, 2.3, 1.1, 3.55, x + w, 11.6, 0);
    }
  }
  merged(train, bodies, sharedMat.silverMetal);
  merged(train, stripes, green);
  merged(train, windows, warm);
  railway.add(train);
  fixture(railway, 4530, 150);
}

// 東口：伊勢丹をモチーフに、縦の付柱・アーチ窓・段状の塔屋を持つ百貨店。
// 看板は進行方向の正面と道路側の両方へ向け、通過中にも建物を識別できる。
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc3ab88, roughness: 0.8,
  emissive: 0x59432c, emissiveIntensity: 0.35 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x403028, roughness: 0.92,
  emissive: 0x25130b, emissiveIntensity: 0.3 });
const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xb82d25, roughness: 0.65,
  emissive: 0x69150b, emissiveIntensity: 0.45 });
const lanternMat = makeHDRNeonMat(0xff5e32, 1.65);
const roofMat = new THREE.MeshStandardMaterial({ color: 0x202c32, roughness: 0.85 });
const curtainMat = new THREE.MeshStandardMaterial({ color: 0x29465b, roughness: 1,
  emissive: 0x10212e, emissiveIntensity: 0.4 });

function streetSign(parent, text, width, height, x, y, z, color = '#37271c', side = 1) {
  const mesh = sign(parent, text, width, height, x, y, z, color);
  mesh.rotation.y = side * Math.PI / 2;
  return mesh;
}

const department = new THREE.Group();
department.name = 'isetan';
{
  const walls = [], windows = [], trim = [], lights = [];
  addBoxToGeoList(walls, 32, 27, 74, 35, 13.5, 0);
  addBoxToGeoList(walls, 27, 3, 68, 37, 28.5, 0);
  addBoxToGeoList(walls, 10, 6, 16, 30, 32, 20);
  addBoxToGeoList(walls, 7, 2, 13, 30, 36, 20);
  for (let z = -33; z <= 33; z += 6) {
    addBoxToGeoList(trim, 0.8, 28.5, 0.7, 18.6, 14.25, z);
    addBoxToGeoList(trim, 1.3, 1.5, 1.4, 18.4, 28, z);
    for (let floor = 0; floor < 6; floor++) {
      addBoxToGeoList(windows, 0.18, 2.2, 3.8, 18.85, 7.2 + floor * 3.3, z + 0.3);
    }
    // 1Fのショーウィンドウと半円アーチの装飾。
    addBoxToGeoList(lights, 0.15, 2.8, 3.6, 18.8, 2, z);
    const arch = new THREE.TorusGeometry(1.85, 0.16, 4, 12, Math.PI);
    arch.rotateY(Math.PI / 2);
    arch.translate(18.55, 3.4, z);
    trim.push(arch);
  }
  for (const y of [5, 10.6, 20.5, 26.8, 30]) {
    addBoxToGeoList(trim, 33.5, 0.45, 75.5, 34.5, y, 0);
  }
  // 前方から見える妻面にも窓と付柱を回す。
  for (let x = 23; x <= 47; x += 6) {
    addBoxToGeoList(trim, 0.7, 27, 0.7, x, 13.5, 37.3);
    for (let y = 8; y < 25; y += 3.3) {
      addBoxToGeoList(windows, 3.8, 2.2, 0.18, x + 0.4, y, 37.1);
    }
  }
  addBoxToGeoList(trim, 4.5, 0.5, 13, 17.5, 4.6, 0);
  addBoxToGeoList(lights, 0.25, 0.18, 72, 18.1, 5.35, 0);
  merged(department, walls.concat(trim), stoneMat);
  merged(department, windows, officeTowerMats[0]);
  merged(department, lights, warm);
  sign(department, 'ISETAN 伊勢丹', 25, 3.8, 35, 24, 37.7, '#33291e');
  streetSign(department, 'ISETAN 伊勢丹', 26, 3.2, 18.05, 24, 0, '#33291e', -1);
  fixture(department, SHINJUKU_STREET_LANDMARKS.isetan.distance, 100);
}

// 花園神社風の境内：高層ビルの間に空を開け、鳥居と低い反り屋根を見せる。
const shrine = new THREE.Group();
shrine.name = 'hanazono';
{
  const red = [], roofs = [], stone = [], lamps = [], trees = [], trunks = [];
  addBoxToGeoList(stone, 48, 0.35, 74, -42, 0.18, 0);
  addBoxToGeoList(stone, 37, 0.15, 8, -36, 0.4, 0);
  // 鳥居は道路へ向いた参道上に並ぶ。横木はZ方向、参道はX方向。
  for (const x of [-23, -34]) {
    for (const z of [-6, 6]) {
      addCylinderToGeoList(red, 0.35, 0.48, 8, 8, x, 4, z);
      addBoxToGeoList(stone, 1.2, 0.45, 1.2, x, 0.5, z);
    }
    addBoxToGeoList(red, 0.65, 0.55, 14, x, 6.3, 0);
    addBoxToGeoList(red, 0.95, 0.75, 17, x, 8, 0);
    addBoxToGeoList(red, 0.4, 1.5, 0.5, x, 7.1, 0);
    for (const z of [-7.5, 7.5]) {
      addBoxToGeoList(roofs, 1.1, 0.3, 3.2, x, 8.5, z, z < 0 ? 0.12 : -0.12);
    }
  }
  addBoxToGeoList(stone, 18, 1, 24, -53, 0.8, 0);
  addBoxToGeoList(red, 15, 6, 20, -53, 4, 0);
  addBoxToGeoList(lamps, 0.15, 2.8, 9, -45.4, 3.8, 0);
  for (const z of [-9, -3, 3, 9]) addBoxToGeoList(red, 0.7, 6.5, 0.6, -44.8, 4, z);
  for (const side of [-1, 1]) {
    addBoxToGeoList(roofs, 12, 0.8, 26, -53 + side * 5.3, 8.2, 0, 0, 0, -side * 0.3);
    addBoxToGeoList(roofs, 3, 0.55, 27, -53 + side * 11, 6.85, 0, 0, 0, side * 0.12);
    for (const x of [-25, -37]) {
      addBoxToGeoList(stone, 0.5, 2.4, 0.5, x, 1.6, side * 14);
      addBoxToGeoList(lamps, 1, 0.9, 1, x, 3, side * 14);
      addBoxToGeoList(roofs, 1.5, 0.3, 1.5, x, 3.6, side * 14);
    }
    for (let i = 0; i < 4; i++) {
      const x = -28 - i * 10, z = side * 28;
      addBranch(trunks, x, 0.3, z, x, 5, z, 0.35, 0.12);
      addTreeCrown(trees, x, 6.5, z, 3.3, i);
    }
  }
  merged(shrine, red, vermilionMat);
  merged(shrine, roofs, roofMat);
  merged(shrine, stone, sharedMat.concrete);
  merged(shrine, lamps, warm);
  merged(shrine, trees, foliage);
  merged(shrine, trunks, modelMats.bark);
  streetSign(shrine, '花園神社', 4, 1.4, -22.4, 7, 0, '#491a18');
  fixture(shrine, SHINJUKU_STREET_LANDMARKS.hanazono.distance, 110);
}

// 大ガードの先：思い出横丁。背の低い木造店・赤提灯・暖簾で高層街とリズムを変える。
const alley = new THREE.Group();
alley.name = 'omoide';
{
  const walls = [], roofs = [], frames = [], windows = [], lanterns = [], caps = [], curtains = [];
  addBoxToGeoList(frames, 40, 0.15, 74, -38, 0.15, 0);
  // 道路沿いに左右3軒ずつ。中央の横丁入口を開けて奥の店まで見通す。
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = side * (12 + i * 9);
      const h = 4.5 + (i % 2) * 1.1;
      addBoxToGeoList(walls, 12, h, 8.4, -25, h / 2 + 0.2, z);
      addBoxToGeoList(roofs, 13.5, 0.45, 9, -24.5, h + 0.5, z, 0, 0, 0.06);
      addBoxToGeoList(windows, 0.15, 1.6, 6.3, -18.9, 2, z);
      addBoxToGeoList(frames, 2.5, 0.25, 8.7, -18.5, 3.8, z);
      for (const offset of [-3, 0, 3]) {
        addBoxToGeoList(frames, 0.25, 3.5, 0.18, -18.6, 1.95, z + offset);
      }
      for (const offset of [-2, 0, 2]) {
        addBoxToGeoList(curtains, 0.08, 0.85, 1.85, -18.25, 2.75, z + offset);
      }
      addBoxToGeoList(lanterns, 0.18, 0.85, 5.8, -17.8, 3.3, z);
      // 上下に口金の付いた提灯。材質別結合で数が増えてもメッシュは増やさない。
      for (const offset of [-2.5, 2.5]) {
        addCylinderToGeoList(lanterns, 0.34, 0.34, 0.85, 8, -17.3, 3.2, z + offset);
        for (const y of [2.72, 3.68]) addCylinderToGeoList(caps, 0.25, 0.25, 0.12, 8, -17.3, y, z + offset);
      }
      streetSign(alley, ['やきとり', 'もつ煮', '酒処'][i], 5, 0.9, -17.65, 3.3, z, '#552019');
    }
    // 路地の両側に奥へ続く小さな店と軒下の灯り。
    for (let i = 0; i < 3; i++) {
      const x = -36 - i * 8;
      addBoxToGeoList(walls, 7.5, 4.2, 11, x, 2.3, side * 12);
      addBoxToGeoList(roofs, 8, 0.35, 12, x, 4.6, side * 12);
      addBoxToGeoList(windows, 5.8, 1.5, 0.15, x, 2, side * 6.4);
      addCylinderToGeoList(lanterns, 0.3, 0.3, 0.8, 8, x, 3.3, side * 5.8);
    }
    addBoxToGeoList(frames, 0.35, 5.6, 0.35, -18, 2.8, side * 6.5);
  }
  addBoxToGeoList(frames, 0.6, 0.5, 14.5, -18, 5.6, 0);
  merged(alley, walls.concat(caps), woodMat);
  merged(alley, roofs, roofMat);
  merged(alley, frames, sharedMat.steel);
  merged(alley, windows, warm);
  merged(alley, lanterns, lanternMat);
  merged(alley, curtains, curtainMat);
  streetSign(alley, '思い出横丁', 13, 2.1, -17.5, 5.1, 0, '#174636');
  sign(alley, '思い出横丁', 10, 2.2, -25, 4, 34.4, '#174636');
  fixture(alley, SHINJUKU_STREET_LANDMARKS.omoide.distance, 100);
}

export function updateShinjukuLandmarks(distance, elapsed) {
  for (let i = 0; i < fixtures.length; i++) {
    const item = fixtures[i];
    placeInShinjuku(item.group, item.distance, distance, item.behind);
  }
  train.position.x = Math.sin(elapsed * 0.22) * 12;
}
