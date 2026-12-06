// 運転席の目線で見える、区間ごとの沿道風景。
// 車道と左の水際を空け、建物は進行方向に読める看板と低いシルエットを持たせる。
import * as THREE from 'three';
import { sharedMat, createSignTexture, addBoxToGeoList } from '../../../materials.js';
import { placeOnCourse } from '../../../bayshoreSections.js';
import { addMerged, signPlane } from '../landmarks/common.js';

// 周回位置・意匠・看板。ホテルの退避範囲にも同じ値を使う。
export const STREETSCAPE_STOPS = [
  { key: 'marina', coursePos: 120, clearance: 48, sign: 'SHIBAURA MARINA' },
  { key: 'park', coursePos: 2055, clearance: 46, sign: 'DAIBA SEASIDE PARK' },
  { key: 'aomi', coursePos: 2220, clearance: 44, sign: 'AOMI MARKET' },
  { key: 'ariake', coursePos: 2790, clearance: 40, sign: 'ARIAKE / WATERFRONT' },
  { key: 'wangan', coursePos: 3990, clearance: 0, sign: 'TOKYO BAY TERMINAL' }
];

export function buildStreetscape({ group }) {
  const palette = {
    cream: new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: 0.8 }),
    coral: new THREE.MeshStandardMaterial({ color: 0xc77d6a, roughness: 0.74 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x347d86, roughness: 0.58, metalness: 0.18 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x987653, roughness: 0.85 }),
    window: new THREE.MeshStandardMaterial({ color: 0x518698, emissive: 0xffcc85, emissiveIntensity: 0.25, roughness: 0.38, metalness: 0.3 })
  };
  const stops = STREETSCAPE_STOPS.map(def => {
    const g = new THREE.Group();
    g.name = `bayshore-streetscape-${def.key}`;
    const geo = { cream: [], coral: [], teal: [], wood: [], window: [], steel: [], light: [] };
    const box = (material, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) =>
      addBoxToGeoList(geo[material], w, h, d, x, y, z, rx, ry, rz);

    // 桟橋／舗装の基壇。車道側の端は x=20、道路・モノレールの支柱と重ならない。
    box('cream', 23, 3.4, 34, 31.5, -1.7, 0);
    // 窓と出入口は走行中の進入側（z正）と道路側（x負）に向く。
    if (def.key === 'marina') {
      box('cream', 16, 6, 21, 32, 3, -2);
      box('teal', 18, 0.55, 23, 32, 6.2, -2);
      box('window', 0.18, 2.6, 14, 23.9, 3.5, -1);
      box('window', 12, 2.6, 0.18, 32, 3.5, 8.6);
      // ボードウォークの庇とマストで海沿いらしい輪郭を出す。
      box('wood', 5, 0.25, 25, 21.7, 4.7, -2);
      for (const z of [-12, -4, 4, 12]) box('steel', 0.2, 4.7, 0.2, 19.4, 2.35, z);
      box('steel', 0.18, 9.5, 0.18, 39, 10.8, -7);
      box('teal', 3.6, 1.6, 0.12, 37.3, 14, -7);
    } else if (def.key === 'park') {
      // 海浜公園のインフォメーションと、低く連続する日除け。
      box('cream', 12, 4.5, 16, 34, 2.25, -4);
      box('teal', 14, 0.55, 18, 34, 4.75, -4);
      box('window', 0.18, 2.3, 12, 27.9, 2.7, -4);
      box('wood', 6, 0.25, 25, 23, 4.4, 0);
      for (const z of [-11, -3, 5, 13]) box('steel', 0.2, 4.4, 0.2, 20.2, 2.2, z);
      for (const z of [-7, 4, 12]) {
        box('wood', 1.1, 0.18, 3.4, 22, 0.65, z);
        box('steel', 0.12, 0.65, 2.8, 22, 0.3, z);
      }
    } else if (def.key === 'aomi') {
      // 店舗ごとに高さと庇色を変えて、一枚壁に見せない。
      for (let i = 0; i < 3; i++) {
        const z = -10 + i * 10;
        const h = [5.3, 7.1, 6.1][i];
        box(i === 1 ? 'coral' : 'cream', 14, h, 9, 32, h / 2, z);
        box('window', 0.18, 2.6, 6.8, 24.9, 2.5, z);
        box(i === 1 ? 'teal' : 'coral', 4, 0.18, 8, 23, 4.1, z, 0, 0, -0.13);
        box('cream', 14.8, 0.35, 9.4, 32, h + 0.18, z);
      }
      box('steel', 0.25, 9, 0.25, 39, 4.5, -12);
      box('light', 1.1, 1.1, 1.1, 39, 9.3, -12);
    } else if (def.key === 'ariake') {
      // 有明の交通結節点：細い柱の連なる長いキャノピーと案内塔。
      box('cream', 12, 4.2, 22, 35, 2.1, -2);
      box('window', 0.18, 2.6, 18, 28.9, 2.4, -2);
      box('teal', 9, 0.45, 29, 24.8, 5.5, 0);
      for (const z of [-13, -5, 3, 11]) box('steel', 0.24, 5.3, 0.24, 20.5, 2.65, z);
      box('cream', 2.8, 8.5, 2.8, 39, 4.25, -12);
      box('teal', 2.9, 2.3, 2.9, 39, 7, -12);
      box('wood', 1.1, 0.2, 5, 23, 0.65, 2);
    } else {
      // 湾岸線終盤：港の管制所と段違いの展望デッキ。
      box('cream', 16, 4.5, 18, 33, 2.25, -3);
      box('teal', 11, 5.5, 11, 35.5, 7.25, -5);
      box('window', 11.2, 1.9, 11.2, 35.5, 8.1, -5);
      box('cream', 12, 0.5, 12, 35.5, 10.3, -5);
      box('wood', 6, 0.3, 20, 22.5, 3.3, 0);
      for (const z of [-9, 0, 9]) box('steel', 0.22, 3.3, 0.22, 19.5, 1.65, z);
      box('steel', 0.18, 5, 0.18, 36, 13, -5);
      box('light', 0.8, 0.8, 0.8, 36, 15.7, -5);
    }
    // アプローチから正面に見える看板。街ごとに色を変えて景観の目印にする。
    const tex = createSignTexture(def.sign, '#123947', '#fff3d8', def.key === 'aomi' ? '#ff9c91' : '#64d8dc', false);
    const sign = signPlane(tex, 11.5, 2.1);
    sign.position.set(30, def.key === 'wangan' ? 5.8 : 5.3, 13.4);
    g.add(sign);
    box('steel', 0.18, 3.9, 0.18, 25, 2, 13.2);
    box('steel', 0.18, 3.9, 0.18, 35, 2, 13.2);
    const mats = { ...palette, steel: sharedMat.silverMetal, light: sharedMat.neonAmber };
    for (const [key, list] of Object.entries(geo)) addMerged(g, list, mats[key]);
    group.add(g);
    return { ...def, object: g };
  });
  return { stops };
}

export function updateStreetscape({ stops }, lapD) {
  for (const { object, coursePos } of stops) placeOnCourse(object, coursePos, lapD, 55);
}
