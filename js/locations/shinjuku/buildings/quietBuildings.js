// ネオンに頼らない、低層店舗・住居・駐車場。全スロットで材質を共有する。
import * as THREE from 'three';
import { addBoxToGeoList, mergeGeos, createSignTexture } from '../../../materials.js';
import { markDetail } from '../mobileLod.js';

export function createQuietBuildingPalette() {
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...extra });
  return {
    cream: mat(0xcfc4ad), brick: mat(0x9b6c5e), plaster: mat(0xaeb5a8),
    concrete: mat(0x92928c), wood: mat(0x685a4c), roof: mat(0x586878),
    metal: mat(0x74838b, { metalness: 0.45 }),
    glass: mat(0x496878, { emissive: 0xe9b879, emissiveIntensity: 0.18, roughness: 0.35, metalness: 0.25 }),
    asphalt: mat(0x333641), marking: mat(0xc4c5b9),
    doorGlass: mat(0x263c43, { roughness: 0.3, metalness: 0.25 }),
    foliage: mat(0x42624d), car: mat(0x747f89, { roughness: 0.4, metalness: 0.32 }),
    parkingSign: new THREE.MeshBasicMaterial({ map: createSignTexture('P', '#173b65', '#ffffff', '#ffffff', false), toneMapped: false })
  };
}

export function buildQuietBuilding(ctx, { i, side, z, style }, palette) {
  const group = new THREE.Group();
  group.name = `shinjuku-${style}`;
  const lists = {};
  const box = (key, w, h, d, x, y, zz, rx = 0, ry = 0, rz = 0) => {
    (lists[key] ||= []);
    addBoxToGeoList(lists[key], w, h, d, x, y, zz, rx, ry, rz);
  };
  const roadFace = -side;
  if (style === 'low-shop') {
    // 異なる高さの隣接する店。薄い庇と縦格子、落ち着いた外壁。
    const h1 = 6.6 + (i % 2) * 1.2, h2 = 4.6 + (i % 3) * 0.45;
    box('cream', 13, h1, 6.5, 0, h1 / 2, -3.5);
    box('brick', 12, h2, 6.5, 0.5 * side, h2 / 2, 3.5);
    box('roof', 13.4, 0.4, 6.8, 0, h1 + 0.15, -3.5);
    box('roof', 12.4, 0.35, 6.8, 0.5 * side, h2 + 0.15, 3.5);
    for (const zz of [-3.5, 3.5]) {
      const front = zz < 0 ? -6.57 : -5.57;
      box('glass', 0.12, 2.6, 4.8, side * front, 1.8, zz);
      box('wood', 1.4, 0.22, 5.9, side * (front - 0.45), 3.45, zz, 0, 0, -side * 0.1);
      for (const dz of [-2.2, 0, 2.2]) box('wood', 0.18, 2.6, 0.15, side * (front - 0.08), 1.8, zz + dz);
      // 店ごとに入口とショーウィンドウを分ける。
      const doorZ = zz - 1.15;
      box('doorGlass', 0.1, 2.35, 1.45, side * (front - 0.14), 1.38, doorZ);
      for (const dz of [-0.78, 0.78]) box('metal', 0.12, 2.45, 0.09, side * (front - 0.21), 1.38, doorZ + dz);
      box('metal', 0.13, 0.08, 1.65, side * (front - 0.21), 2.63, doorZ);
      box('metal', 0.13, 0.48, 0.06, side * (front - 0.28), 1.25, doorZ + 0.42);
      box('concrete', 0.8, 0.09, 1.8, side * (front - 0.4), 0.1, doorZ);
      // 窓の向こうの商品棚。
      box('wood', 0.12, 0.09, 2.1, side * (front - 0.14), 1.1, zz + 1.0);
      for (const dz of [0.3, 0.9, 1.5]) box('marking', 0.08, 0.35, 0.3, side * (front - 0.2), 1.3, zz + dz);
    }
    for (const zz of [-5, -2]) box('glass', 0.1, 1.2, 1.6, -side * 6.57, 5, zz);
  } else if (style === 'apartment') {
    // 住宅らしいバルコニーと外階段。高さや壁色を変えてシルエットを崩す。
    const floors = 3 + (i % 2), h = floors * 3.1;
    const wall = i % 2 ? 'plaster' : 'brick';
    box(wall, 13, h, 13, 0, h / 2, 0);
    box('roof', 13.4, 0.35, 13.4, 0, h + 0.18, 0);
    for (let f = 1; f < floors; f++) {
      const y = f * 3.1;
      box('concrete', 1.25, 0.22, 12, roadFace * 7.05, y, 0);
      box('metal', 0.1, 0.9, 12, roadFace * 7.65, y + 0.55, 0);
      for (const zz of [-4, 0, 4]) {
        box('glass', 0.1, 1.7, 2.7, roadFace * 6.57, y + 1.15, zz);
        box('concrete', 1.2, 1.0, 0.12, roadFace * 7.05, y + 0.6, zz + 1.7);
      }
    }
    box('glass', 0.1, 2.3, 7.5, roadFace * 6.57, 1.6, 0);
    box('metal', 0.15, h * 0.8, 0.15, side * 6.4, h * 0.4, 5.8);
    for (let f = 1; f < floors; f++) box('metal', 2.2, 0.18, 2.8, side * 6.9, f * 3.1, 5.4);
  } else {
    // 建物を置かない駐車場。小さな車と植え込みで、沿道に抜けを作る。
    box('asphalt', 14, 0.12, 15, 0, 0.08, 0);
    for (const zz of [-5, 0, 5]) box('marking', 10, 0.025, 0.12, 0, 0.155, zz);
    box('car', 4.0, 1.15, 2.0, 1.3 * side, 0.78, -2.5);
    box('glass', 2.0, 0.55, 1.85, 1.3 * side, 1.55, -2.5);
    for (const zz of [-5.8, 5.8]) box('foliage', 1.6, 1.0, 2.3, side * 5.8, 0.55, zz);
    box('metal', 0.15, 3.8, 0.15, roadFace * 6, 1.9, 5.8);
  }
  for (const [key, geometries] of Object.entries(lists)) {
    const geometry = mergeGeos(geometries);
    if (geometry) group.add(new THREE.Mesh(geometry, palette[key]));
  }
  if (style === 'parking') {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), palette.parkingSign);
    sign.position.set(roadFace * 6.09, 3.2, 5.8);
    sign.rotation.y = roadFace * Math.PI / 2;
    group.add(sign);
  }
  // 建物本体と駐車場は遠距離でも残し、小物だけLOD対象にする。
  markDetail(group, [palette.cream, palette.brick, palette.plaster, palette.concrete, palette.asphalt, palette.glass]);
  group.position.set(side * 25, 0, z);
  group.userData.commercial = true;
  group.userData.streetKind = style;
  ctx.group.add(group);
  ctx.buildings.push(group);
}
