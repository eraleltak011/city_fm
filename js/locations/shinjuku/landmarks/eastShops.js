// 東口・新宿通りをイメージした老舗。形は走行中の見やすさを優先した再構成。
import * as THREE from 'three';
import { createSignTexture, addBoxToGeoList } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { merged, fixture } from './helpers.js';

const SHOPS = [
  { key: 'kinokuniya', name: '紀伊國屋書店', bg: '#f3e6cd', ink: '#253952', width: 23, height: 20, color: 0xb4ad9f },
  { key: 'takano', name: '新宿高野', bg: '#f5e9d7', ink: '#854241', width: 20, height: 18, color: 0xc8b9a7 },
  { key: 'nakamuraya', name: '新宿中村屋', bg: '#ede3d1', ink: '#6c3a32', width: 21, height: 16, color: 0xb9aa99 }
];

export function buildEastShops(ctx) {
  const glass = new THREE.MeshStandardMaterial({ color: 0x3f4552, roughness: 0.45, metalness: 0.25, emissive: 0x715b48, emissiveIntensity: 0.38 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x746b60, roughness: 0.75 });
  const windowLight = new THREE.MeshStandardMaterial({ color: 0xbba17f, roughness: 0.7, emissive: 0x9a6842, emissiveIntensity: 0.45 });
  const shops = [];
  for (const spec of SHOPS) {
    const g = new THREE.Group();
    g.name = `east-shop-${spec.key}`;
    g.userData.mobileVisibleDistance = 360;
    const body = [], trims = [], glazing = [], warm = [], display = [];
    const x0 = 18.5, depth = 15, x1 = x0 + depth;
    const w = spec.width, h = spec.height;
    const wall = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.88 });
    addBoxToGeoList(body, depth, h, w, (x0 + x1) / 2, h / 2, 0);
    // 1階のショーウィンドウと上階の連続窓。進行方向の妻面にも窓を回す。
    addBoxToGeoList(warm, 0.12, 2.7, w - 2, x0 - 0.07, 1.8, 0);
    addBoxToGeoList(warm, depth - 1.5, 2.7, 0.12, (x0 + x1) / 2, 1.8, w / 2 + 0.07);
    for (let y = 6.3; y < h - 1; y += 3.4) {
      addBoxToGeoList(glazing, 0.12, 1.8, w - 2.2, x0 - 0.07, y, 0);
      addBoxToGeoList(glazing, depth - 2, 1.8, 0.12, (x0 + x1) / 2, y, w / 2 + 0.07);
      addBoxToGeoList(trims, 0.26, 0.24, w + 0.4, x0 - 0.12, y - 1.1, 0);
    }
    for (let z = -w / 2 + 2; z < w / 2; z += 3.8)
      addBoxToGeoList(trims, 0.2, h - 4, 0.18, x0 - 0.12, (h + 4) / 2, z);
    // エントランスの扉と窓枠を、手前の歩道から見える高さに。
    const entranceZ = -w * 0.24;
    addBoxToGeoList(glazing, 0.12, 2.6, 3.0, x0 - 0.2, 1.5, entranceZ);
    for (const z of [entranceZ - 1.55, entranceZ, entranceZ + 1.55])
      addBoxToGeoList(trims, 0.18, 2.75, 0.12, x0 - 0.3, 1.5, z);
    for (const y of [0.13, 2.9])
      addBoxToGeoList(trims, 0.2, 0.11, 3.2, x0 - 0.3, y, entranceZ);
    for (const z of [entranceZ - 0.18, entranceZ + 0.18])
      addBoxToGeoList(trims, 0.15, 0.55, 0.07, x0 - 0.4, 1.35, z);
    addBoxToGeoList(trims, 0.9, 0.1, 3.4, x0 - 0.55, 0.1, entranceZ);
    // 本・果物・菓子を連想させる陳列を、共通の小さな形で表す。
    const displayZ = w * 0.19;
    for (const y of [0.85, 1.5, 2.15]) {
      addBoxToGeoList(trims, 0.2, 0.08, 5.0, x0 - 0.22, y, displayZ);
      for (let k = 0; k < 6; k++)
        addBoxToGeoList(display, 0.13, spec.key === 'kinokuniya' ? 0.38 : 0.24,
          spec.key === 'kinokuniya' ? 0.28 : 0.43, x0 - 0.29, y + 0.22, displayZ - 2.05 + k * 0.8);
    }
    // 低い庇と額縁で、運転席から見える店舗の入口を強調。
    addBoxToGeoList(trims, 1.5, 0.25, w - 1, x0 - 0.65, 3.55, 0);
    addBoxToGeoList(trims, depth + 0.4, 0.5, w + 0.4, (x0 + x1) / 2, h + 0.25, 0);
    merged(g, body, wall); merged(g, trims, frame); merged(g, glazing, glass); merged(g, warm, windowLight); merged(g, display, frame);
    const tex = createSignTexture(spec.name, spec.bg, spec.ink, spec.bg, false);
    const signMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.3), signMat);
    front.position.set(26, 4.7, w / 2 + 0.16);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 2.3), signMat);
    side.rotation.y = -Math.PI / 2;
    side.position.set(x0 - 0.2, 4.7, 0);
    g.add(front, side);
    fixture(ctx, g, SHINJUKU_STREET_LANDMARKS[spec.key].distance, 65);
    shops.push(g);
  }
  return shops;
}
