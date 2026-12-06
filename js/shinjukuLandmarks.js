// 区間専用景観。生成は起動時のみ、構造材はマテリアルごとに結合する。
import * as THREE from 'three';
import { sharedMat, officeTowerMats, createSignTexture, makeHDRNeonMat,
  mergeGeos, addBoxToGeoList } from './materials.js';
import { addBranch } from './vegetationGeometry.js';
import { modelMats, addTreeCrown } from './modelDetails.js';
import { placeInShinjuku } from './shinjukuSections.js';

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

export function updateShinjukuLandmarks(distance, elapsed) {
  for (let i = 0; i < fixtures.length; i++) {
    const item = fixtures[i];
    placeInShinjuku(item.group, item.distance, distance, item.behind);
  }
  train.position.x = Math.sin(elapsed * 0.22) * 12;
}
