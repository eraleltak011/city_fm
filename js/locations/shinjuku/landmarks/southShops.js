// 南口の商業施設。実景を手掛かりに、街区と車窓に合わせた配置にする。
import * as THREE from 'three';
import { addBoxToGeoList, createSignTexture } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { merged, fixture } from './helpers.js';

export function buildSouthShops(ctx) {
  const frame = new THREE.MeshStandardMaterial({ color: 0x77736e, roughness: 0.75 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x435260, metalness: 0.35, roughness: 0.35, emissive: 0x56483c, emissiveIntensity: 0.35 });
  const warm = new THREE.MeshStandardMaterial({ color: 0xc8ad88, emissive: 0xa27349, emissiveIntensity: 0.6 });
  return [
    { key: 'lumine', name: 'LUCENT', height: 25, width: 48, wall: 0xc5bdb0, bg: '#eee8dc', ink: '#282527' },
    { key: 'newoman', name: 'NEO MODE', height: 32, width: 50, wall: 0xaaa8a2, bg: '#22252a', ink: '#f7f4ed' }
  ].map(spec => {
    const g = new THREE.Group();
    g.name = `south-shop-${spec.key}`;
    const body = [], frames = [], glazing = [], lights = [];
    const wall = new THREE.MeshStandardMaterial({ color: spec.wall, roughness: 0.82 });
    const x = -27, face = -17.9, depth = 18, w = spec.width, h = spec.height;
    addBoxToGeoList(body, depth, h, w, x, h / 2, 0);
    // 道路側の連続ショーウィンドウ、入口、床ごとのサッシ。
    addBoxToGeoList(lights, 0.14, 3.3, w - 3, face, 2, 0);
    addBoxToGeoList(glazing, 0.16, 3, 5, face + 0.1, 1.7, 0);
    for (let y = 6; y < h - 1; y += 3.7) {
      addBoxToGeoList(glazing, 0.14, spec.key === 'newoman' ? 2.8 : 1.8, w - 2, face, y, 0);
      addBoxToGeoList(frames, 0.35, 0.32, w + 0.4, face + 0.12, y - 1.5, 0);
    }
    for (let z = -w / 2 + 2; z < w / 2; z += 4)
      addBoxToGeoList(frames, 0.32, h - 3, 0.22, face + 0.13, (h + 3) / 2, z);
    for (const z of [-2.5, 0, 2.5]) addBoxToGeoList(frames, 0.3, 3.2, 0.13, face + 0.22, 1.7, z);
    addBoxToGeoList(frames, 2.2, 0.3, w - 2, face + 0.8, 3.9, 0);
    addBoxToGeoList(lights, 1.9, 0.09, w - 3, face + 0.8, 3.72, 0);
    addBoxToGeoList(frames, depth + 0.7, 0.6, w + 0.7, x, h, 0);
    // 妻面のガラスで接近時にも建物の奥行きを見せる。
    for (let y = 6; y < h - 1; y += 3.7)
      addBoxToGeoList(glazing, depth - 2, 2, 0.14, x, y, w / 2 + 0.08);
    merged(g, body, wall); merged(g, frames, frame); merged(g, glazing, glass); merged(g, lights, warm);
    const texture = createSignTexture(spec.name, spec.bg, spec.ink, spec.bg, false);
    const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.8), material);
    sign.rotation.y = Math.PI / 2;
    sign.position.set(face + 0.25, 5, 0);
    const endSign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.4), material);
    endSign.position.set(x, 5, w / 2 + 0.2);
    g.add(sign, endSign);
    fixture(ctx, g, SHINJUKU_STREET_LANDMARKS[spec.key].distance, 100);
    return g;
  });
}
