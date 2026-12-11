// ネオンに頼らない、低層店舗・住居・駐車場・コンビニ・ファミレス。全スロットで材質を共有する。
//   コンビニ（ツキマート）・ファミレス（ローズマリー）は架空の店。光る面は1枚の板（MeshBasic）で、
//   店内の明るさ・看板の絵はキャンバスに描く。
import * as THREE from 'three';
import { addBoxToGeoList, mergeGeos, createSignTexture } from '../../../materials.js';
import { markDetail } from '../mobileLod.js';
import { addParkedCar } from '../../../vehicleParts.js';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const MART_STRIPES = ['#ff8a1c', '#2fa84f', '#e0322a'];
// コンビニの店内：白い天井の照明列、色とりどりの棚、窓ぎわの雑誌棚、サッシの縦桟
function martInterior(g, w, h) {
  g.fillStyle = '#f4f8fb'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; for (let x = 10; x < w; x += 64) g.fillRect(x, 6, 44, 8);
  g.fillStyle = '#dfe6ec'; g.fillRect(0, 20, w, 4);
  const goods = ['#e8452c', '#f6c431', '#2f7fd8', '#33a35a', '#f08a2a', '#b84bd0', '#ffffff', '#ff6f9a'];
  for (let row = 0; row < 4; row++) {
    const y = 34 + row * 20;
    g.fillStyle = '#c9d2da'; g.fillRect(0, y + 14, w, 3);
    for (let x = 4, k = row; x < w - 6; x += 7 + (k % 3), k++) {
      g.fillStyle = goods[(k * 5 + row) % goods.length];
      g.fillRect(x, y + 2 + (k % 2), 5, 12 - (k % 2));
    }
  }
  // 窓ぎわの雑誌棚（表紙の色）と、レジ
  g.fillStyle = '#9aa6b0'; g.fillRect(0, 118, w, 10);
  for (let x = 2, k = 0; x < w * 0.6; x += 9, k++) { g.fillStyle = goods[(k * 3) % goods.length]; g.fillRect(x, 106, 7, 13); }
  g.fillStyle = '#7d8a96'; g.fillRect(w * 0.7, 100, w * 0.18, 28);
  g.fillStyle = '#2b3440'; g.fillRect(w * 0.74, 92, 16, 9);
  // サッシの縦桟と下の腰
  g.fillStyle = '#4c5866'; for (let x = 0; x <= w; x += w / 6) g.fillRect(x - 2, 0, 4, h);
  g.fillRect(0, h - 8, w, 8);
}
function martBand(g, w, h) {
  g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, w, h);
  MART_STRIPES.forEach((c, k) => { g.fillStyle = c; g.fillRect(0, 10 + k * 12, w, 9); });
  g.fillStyle = '#1d2a3a'; g.textBaseline = 'middle';
  g.font = '900 30px "Orbitron", "Inter", sans-serif'; g.textAlign = 'left';
  for (let x = 40; x < w; x += 520) {
    g.fillText('TSUKI MART', x, 72);
    g.fillStyle = '#e0322a'; g.font = '800 22px "Inter", sans-serif'; g.fillText('24H  OPEN', x + 250, 72);
    g.fillStyle = '#1d2a3a'; g.font = '900 30px "Orbitron", "Inter", sans-serif';
  }
}
function martPole(g, w, h) {
  g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, w, h);
  MART_STRIPES.forEach((c, k) => { g.fillStyle = c; g.fillRect(0, 14 + k * 16, w, 12); });
  // 三日月のマーク
  g.fillStyle = '#f6b72c'; g.beginPath(); g.arc(w / 2, 124, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fbfbf6'; g.beginPath(); g.arc(w / 2 + 16, 114, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1d2a3a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 30px "Orbitron", "Inter", sans-serif'; g.fillText('TSUKI', w / 2, 188);
  g.fillText('MART', w / 2, 222);
  g.strokeStyle = '#1d2a3a'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
}
// ファミレスの窓：暖色の店内、ペンダント照明、ボックス席の背もたれ、人の影
function familyWindow(g, w, h) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#ffcf8a'); grad.addColorStop(0.55, '#f2a85c'); grad.addColorStop(1, '#8a4a2a');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  for (let x = 24; x < w; x += 48) {
    g.fillStyle = '#5a3018'; g.fillRect(x - 1, 0, 2, 20);
    g.fillStyle = '#fff1c8'; g.beginPath(); g.ellipse(x, 24, 10, 6, 0, 0, Math.PI * 2); g.fill();
  }
  for (let x = 0, k = 0; x < w; x += 48, k++) {
    g.fillStyle = '#7a1f22'; g.fillRect(x + 4, 62, 40, 40);
    g.fillStyle = '#5e1518'; g.fillRect(x + 4, 62, 40, 6);
    if (k % 3 !== 1) { // 席の人の影（頭と肩）
      g.fillStyle = 'rgba(40,18,10,0.85)';
      g.beginPath(); g.arc(x + 18 + (k % 2) * 10, 58, 7, 0, Math.PI * 2); g.fill();
      g.fillRect(x + 9 + (k % 2) * 10, 64, 18, 20);
    }
    g.fillStyle = '#f7efe0'; g.fillRect(x + 2, 84, 44, 5);
  }
  g.fillStyle = '#3a2a22'; for (let x = 0; x <= w; x += 96) g.fillRect(x - 2, 0, 4, h);
  g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
}
function familySign(g, w, h) {
  g.fillStyle = '#20140e'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff6e4';
  g.beginPath(); g.ellipse(w / 2, h * 0.42, w * 0.46, h * 0.36, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c8372c'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#c8372c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'italic 900 54px "Mr Dafoe", "Georgia", serif'; g.fillText('Rosemary', w / 2, h * 0.4);
  g.fillStyle = '#7a4a1e'; g.font = '700 16px "Noto Sans JP", sans-serif'; g.fillText('ファミリーレストラン', w / 2, h * 0.62);
  g.fillStyle = '#ffcf5a'; g.font = '900 22px "Orbitron", "Inter", sans-serif'; g.fillText('24H  OPEN', w / 2, h * 0.9);
}
function lotGlowTex(g, w, h) {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
}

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
    parkingSign: new THREE.MeshBasicMaterial({ map: createSignTexture('P', '#173b65', '#ffffff', '#ffffff', false), toneMapped: false }),
    // 抜け地（工事現場・ポケットパーク・ガソリンスタンド）用
    fence: mat(0xd8dcd6), crane: mat(0xd9a520, { roughness: 0.6, metalness: 0.2 }), netting: mat(0x2f4a3a),
    trunk: mat(0x4a3a2e),
    warnLight: new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfff1d0, toneMapped: false }),
    vending: new THREE.MeshBasicMaterial({ color: 0xdff2ff, toneMapped: false }),
    gasSign: new THREE.MeshBasicMaterial({ map: createSignTexture('GAS 24H', '#0b2a4a', '#ffffff', '#ff6a00', false), toneMapped: false }),
    // コンビニ・ファミレス
    martWall: mat(0xe6e4dc), familyWall: mat(0xd6c09c), familyRoof: mat(0x7a2c20, { roughness: 0.7 }),
    martFront: new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, martInterior), color: new THREE.Color(1.35, 1.35, 1.35), toneMapped: false }),
    martBand: new THREE.MeshBasicMaterial({ map: canvasTex(1024, 96, martBand), color: new THREE.Color(1.15, 1.15, 1.15), toneMapped: false }),
    martPole: new THREE.MeshBasicMaterial({ map: canvasTex(192, 256, martPole), color: new THREE.Color(1.2, 1.2, 1.2), toneMapped: false }),
    familyWindow: new THREE.MeshBasicMaterial({ map: canvasTex(576, 112, familyWindow), color: new THREE.Color(1.2, 1.15, 1.1), toneMapped: false }),
    familySign: new THREE.MeshBasicMaterial({ map: canvasTex(320, 192, familySign), color: new THREE.Color(1.2, 1.2, 1.2), toneMapped: false }),
    lotGlow: new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, lotGlowTex), color: new THREE.Color(0.5, 0.52, 0.5),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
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
  // 光る板（材質ごとにまとめて結合）。ry：板の正面（+z）を向ける角度
  const plane = (key, w, h, x, y, zz, ry = 0) => {
    (lists[key] ||= []).push(new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, zz));
  };
  const roadFace = -side;
  const faceRoad = roadFace * Math.PI / 2; // 板の正面を車道へ
  if (style === 'convenience') {
    // コンビニ：奥に平屋の店、手前に3台分の駐車場。白い店内が全面ガラスから漏れ、三色の帯と柱看板。
    const fx = roadFace * 1; // 店の正面の x
    box('martWall', 8, 4.3, 13, side * 3, 2.15, 0);
    box('roof', 8.3, 0.35, 13.3, side * 3, 4.45, 0);
    box('metal', 1.2, 0.12, 13.2, roadFace * 1.5, 3.05, 0); // 庇
    plane('martFront', 12.2, 2.7, fx + roadFace * 0.03, 1.5, 0, faceRoad);
    plane('martBand', 13, 1.15, fx + roadFace * 0.04, 3.65, 0, faceRoad);
    // 手前（走ってくる車の側）の妻面にも帯と窓
    plane('martBand', 8, 1.15, side * 3, 3.65, 6.54, 0);
    plane('martFront', 4.2, 2.2, side * 3 + roadFace * 1.4, 1.5, 6.54, 0);
    box('doorGlass', 0.1, 2.4, 1.8, fx + roadFace * 0.06, 1.2, -4.2);
    // 駐車場（白線・車止め）と、店の明かりが落ちる地面
    box('asphalt', 6, 0.1, 15, roadFace * 4, 0.06, 0);
    for (const zz of [-5.4, -1.8, 1.8, 5.4]) box('marking', 5, 0.02, 0.12, roadFace * 4.2, 0.12, zz);
    for (const zz of [-3.6, 0, 3.6]) box('concrete', 0.25, 0.14, 1.4, roadFace * 1.9, 0.14, zz);
    (lists.lotGlow ||= []).push(new THREE.PlaneGeometry(6.5, 14).rotateX(-Math.PI / 2).translate(roadFace * 3.6, 0.13, 0));
    const roles = { paint: 'car', glass: 'doorGlass', dark: 'asphalt', chrome: 'metal', lens: 'marking', tail: 'brick' };
    const push = (role, geo) => (lists[roles[role]] ||= []).push(geo);
    addParkedCar(push, roadFace * 4.3, i % 2 ? -3.6 : 3.6, side > 0 ? -Math.PI / 2 : Math.PI / 2, (i * 3) % 4);
    // 屋上の室外機・柱看板（両面）
    for (const zz of [-3, 2]) box('concrete', 1.4, 0.9, 1.0, side * 4.5, 5.05, zz);
    box('metal', 0.3, 6.2, 0.3, roadFace * 6.4, 3.1, -6.6);
    box('metal', 2.5, 3.2, 0.3, roadFace * 6.4, 7.6, -6.6);
    plane('martPole', 2.4, 3.1, roadFace * 6.4, 7.6, -6.6 + 0.16, 0);
    plane('martPole', 2.4, 3.1, roadFace * 6.4, 7.6, -6.6 - 0.16, Math.PI);
  } else if (style === 'family-restaurant') {
    // ファミレス：1階はピロティの駐車場、2階が暖色の客席の窓、赤茶の腰折れ屋根、高い柱看板。
    const cx = side * 1.2, fy = 3.4;
    const front = cx + roadFace * 5; // 客席の正面
    box('asphalt', 14, 0.1, 15, 0, 0.06, 0);
    for (const zz of [-6, -3, 0, 3, 6]) box('concrete', 0.5, fy, 0.5, front - roadFace * 0.4, fy / 2, zz);
    for (const zz of [-6, 0, 6]) box('concrete', 0.5, fy, 0.5, cx + side * 4.6, fy / 2, zz);
    box('concrete', 10.4, 0.45, 13.4, cx, fy, 0);
    box('familyWall', 10, 3.2, 13, cx, fy + 1.8, 0);
    plane('familyWindow', 12.4, 2.0, front + roadFace * 0.03, fy + 1.75, 0, faceRoad);
    plane('familyWindow', 8.6, 2.0, cx, fy + 1.75, 6.54, 0);
    // 腰折れ屋根（車道側と手前の妻側）と平らな頂部
    const ry = fy + 4.15;
    box('familyRoof', 0.3, 1.9, 13.8, front + roadFace * 0.35, ry, 0, 0, 0, side * 0.55);
    box('familyRoof', 10.8, 1.9, 0.3, cx, ry, 6.85, -0.55);
    box('roof', 9.2, 0.3, 12.2, cx, ry + 0.75, 0);
    // ピロティの下の照明と、止まっている車
    for (const zz of [-4.5, 0, 4.5]) box('lamp', 1.6, 0.05, 0.3, cx, fy - 0.25, zz);
    (lists.lotGlow ||= []).push(new THREE.PlaneGeometry(10, 14).rotateX(-Math.PI / 2).translate(cx, 0.13, 0));
    const roles = { paint: 'car', glass: 'doorGlass', dark: 'asphalt', chrome: 'metal', lens: 'marking', tail: 'brick' };
    const push = (role, geo) => (lists[roles[role]] ||= []).push(geo);
    addParkedCar(push, cx, -3, side > 0 ? -Math.PI / 2 : Math.PI / 2, i % 4);
    if (i % 2) addParkedCar(push, cx, 3, side > 0 ? -Math.PI / 2 : Math.PI / 2, (i + 2) % 4);
    // 外階段（奥の妻側から2階へ）
    for (let k = 0; k < 10; k++) box('concrete', 1.3, 0.2, 0.5, front + side * (0.6 + k * 0.42), 0.17 + k * 0.34, 7.3);
    box('metal', 4.4, 0.06, 0.06, front + side * 2.5, fy * 0.55 + 0.9, 7.6, 0, 0, side * 0.68);
    // 柱看板（両面）
    box('metal', 0.4, 8.5, 0.4, roadFace * 6.3, 4.25, -6.6);
    box('metal', 3.9, 2.4, 0.3, roadFace * 6.3, 9.6, -6.6);
    plane('familySign', 3.8, 2.3, roadFace * 6.3, 9.6, -6.6 + 0.16, 0);
    plane('familySign', 3.8, 2.3, roadFace * 6.3, 9.6, -6.6 - 0.16, Math.PI);
  } else if (style === 'low-shop') {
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
    // バルコニーの細部：手すりの縦格子・室外機・窓のサッシ枠・物干し竿
    for (let f = 1; f < floors; f++) {
      const y = f * 3.1;
      for (let zz = -5.8; zz <= 5.8; zz += 0.6) box('metal', 0.05, 0.85, 0.05, roadFace * 7.63, y + 0.52, zz);
      for (const zz of [-4, 0, 4]) {
        const ac = zz + ((f + i) % 2 ? -0.9 : 0.9);
        box('concrete', 0.55, 0.62, 0.85, roadFace * 7.0, y + 0.42, ac);
        box('metal', 0.04, 0.42, 0.42, roadFace * 7.29, y + 0.44, ac + 0.12);
        box('metal', 0.08, 0.08, 2.8, roadFace * 6.62, y + 0.32, zz);
        box('metal', 0.08, 0.08, 2.8, roadFace * 6.62, y + 2.0, zz);
        box('metal', 0.08, 1.7, 0.06, roadFace * 6.62, y + 1.15, zz);
      }
      box('metal', 0.04, 0.04, 11.5, roadFace * 7.3, y + 2.35, 0);
    }
    // 通りの奥から見える妻側（+z）の小窓と庇
    for (let f = 0; f < floors; f++) {
      for (const xx of [-3.2, 2.4]) {
        box('glass', 1.6, 1.1, 0.1, xx, f * 3.1 + 1.7, 6.55);
        box('concrete', 2.0, 0.12, 0.45, xx, f * 3.1 + 2.4, 6.7);
      }
    }
    // 1階の玄関（庇と郵便受け）と屋上の塔屋・高架水槽
    box('concrete', 1.6, 0.18, 3.2, roadFace * 7.2, 2.95, 4.6);
    box('doorGlass', 0.1, 2.2, 1.4, roadFace * 6.6, 1.1, 4.6);
    box('metal', 0.12, 0.5, 0.9, roadFace * 6.62, 1.2, 3.3);
    box('concrete', 3.2, 2.4, 3.2, side * 2.5, h + 1.2, -3.5);
    box('roof', 3.5, 0.2, 3.5, side * 2.5, h + 2.5, -3.5);
    box('metal', 1.6, 1.4, 1.6, side * 2.5, h + 3.3, -3.5);
    for (const zz of [-3, 3]) box('concrete', 1.0, 0.7, 0.8, -side * 2.5, h + 0.55, zz);
  } else if (style === 'construction') {
    // 工事現場：仮囲い（上に赤い警告灯）、柱と床だけの躯体、足場と養生ネット、タワークレーン。
    // ビルの壁が続く中に、骨組みの向こうの夜空が抜ける。
    for (let zz = -6.6; zz <= 6.6; zz += 2.2) {
      box('fence', 0.1, 3.0, 2.1, roadFace * 7.2, 1.5, zz);
      box('marking', 0.12, 0.18, 2.1, roadFace * 7.24, 0.4, zz);
      box('warnLight', 0.18, 0.18, 0.18, roadFace * 7.25, 3.15, zz);
    }
    box('metal', 0.12, 3.0, 0.12, roadFace * 7.3, 1.5, 7.2);
    const floors = 4 + (i % 3), fh = 3.6;
    for (let f = 0; f <= floors; f++) {
      const y = f * fh;
      if (f > 0) box('concrete', 11, 0.3, 11, 0, y, 0);
      if (f === floors) break;
      for (const cx of [-5, 0, 5]) for (const cz of [-5, 0, 5]) box('concrete', 0.6, fh, 0.6, cx, y + fh / 2, cz);
    }
    // 道路側の足場（縦の建地・横の布・養生ネット）は下の階だけ
    const scaffH = (floors - 1) * fh;
    for (let zz = -5.5; zz <= 5.5; zz += 1.8) box('metal', 0.08, scaffH, 0.08, roadFace * 6.4, scaffH / 2, zz);
    for (let y = 1.8; y < scaffH; y += 1.8) box('metal', 0.06, 0.06, 11.2, roadFace * 6.42, y, 0);
    box('netting', 0.05, scaffH * 0.7, 11.2, roadFace * 6.55, scaffH * 0.35 + 0.5, 0);
    // タワークレーン：マスト・運転室・ジブ（道路の上へ張り出す）・カウンタージブと重り・頂部の赤灯
    const mastH = floors * fh + 12, mx = side * 2.5, mz = -6.5;
    for (const ox of [-0.7, 0.7]) for (const oz of [-0.7, 0.7]) box('crane', 0.14, mastH, 0.14, mx + ox, mastH / 2, mz + oz);
    for (let y = 1.5; y < mastH; y += 2.2) {
      box('crane', 1.5, 0.1, 0.1, mx, y, mz - 0.7, 0, 0, 0.9);
      box('crane', 1.5, 0.1, 0.1, mx, y, mz + 0.7, 0, 0, -0.9);
      box('crane', 0.1, 0.1, 1.5, mx - 0.7, y + 1.1, mz, 0.9);
      box('crane', 0.1, 0.1, 1.5, mx + 0.7, y + 1.1, mz, -0.9);
    }
    box('crane', 2.2, 1.8, 2.0, mx, mastH + 0.9, mz);
    box('glass', 0.08, 1.0, 1.6, mx + roadFace * 1.12, mastH + 1.1, mz);
    const jibL = 20;
    box('crane', jibL, 0.9, 0.9, mx + roadFace * jibL / 2, mastH + 2.2, mz);
    box('crane', 7, 0.7, 0.8, mx - roadFace * 3.5, mastH + 2.2, mz);
    box('concrete', 2.0, 1.6, 1.4, mx - roadFace * 6.2, mastH + 1.3, mz);
    box('crane', 0.3, 3.5, 0.3, mx, mastH + 4.2, mz);
    box('metal', 0.04, 8, 0.04, mx + roadFace * 12, mastH + 2.2 - 4, mz);
    box('crane', 0.6, 0.5, 0.6, mx + roadFace * 12, mastH + 2.2 - 8.2, mz);
    box('warnLight', 0.35, 0.35, 0.35, mx, mastH + 6.1, mz);
    box('warnLight', 0.3, 0.3, 0.3, mx + roadFace * (jibL - 0.3), mastH + 2.8, mz);
  } else if (style === 'pocket-park') {
    // 小さな公園：植え込みの縁石、3本の木、ベンチ、園路灯、道路際の自販機の明かり。
    box('concrete', 14, 0.12, 15, 0, 0.06, 0);
    box('asphalt', 9, 0.02, 13, side * 1.5, 0.13, 0);
    for (const zz of [-7.2, 7.2]) box('concrete', 14, 0.5, 0.4, 0, 0.25, zz);
    box('concrete', 0.4, 0.5, 15, side * 6.8, 0.25, 0);
    const trees = [[-3.5, -4], [1.5, 2.5], [-1, 5.5]];
    for (const [tx, tz] of trees) {
      const x = side * tx;
      box('trunk', 0.35, 3.2, 0.35, x, 1.6, tz);
      (lists.foliage ||= []).push(new THREE.IcosahedronGeometry(2.1 + (i % 2) * 0.3, 1).translate(x, 4.4, tz));
      (lists.foliage).push(new THREE.IcosahedronGeometry(1.5, 1).translate(x + 0.9, 3.7, tz - 0.6));
    }
    for (const zz of [-1.5, 3.5]) {
      box('wood', 0.5, 0.08, 1.8, side * 4.5, 0.48, zz);
      box('wood', 0.08, 0.45, 1.8, side * 4.75, 0.75, zz);
      box('metal', 0.4, 0.45, 0.08, side * 4.5, 0.23, zz - 0.8);
      box('metal', 0.4, 0.45, 0.08, side * 4.5, 0.23, zz + 0.8);
    }
    for (const zz of [-5.5, 1]) {
      box('metal', 0.12, 3.6, 0.12, side * -0.5, 1.8, zz);
      box('lamp', 0.5, 0.35, 0.5, side * -0.5, 3.7, zz);
    }
    // 自販機2台（道路を向く光る正面）
    for (const zz of [5.6, 6.6]) {
      box('fence', 0.8, 1.85, 0.95, roadFace * 6.3, 0.93, zz);
      box('vending', 0.06, 1.2, 0.8, roadFace * 6.72, 1.15, zz);
    }
  } else if (style === 'gas-station') {
    // ガソリンスタンド：下面が白く光るキャノピー、給油機の島、価格の柱看板、奥の事務所。
    box('concrete', 14, 0.1, 15, 0, 0.05, 0);
    const cy = 5.2;
    box('fence', 9, 0.9, 11, side * 0.5, cy, 0);
    box('marking', 9.1, 0.25, 11.1, side * 0.5, cy + 0.35, 0);
    box('lamp', 8.4, 0.04, 10.4, side * 0.5, cy - 0.47, 0);
    for (const zz of [-3, 3]) {
      box('metal', 0.5, cy, 0.5, side * 0.5, cy / 2, zz);
      box('concrete', 1.2, 0.25, 3.4, side * 0.5, 0.15, zz);
      box('fence', 0.8, 1.7, 1.1, side * 0.5, 1.1, zz);
      box('vending', 0.05, 0.5, 0.7, side * 0.5 + roadFace * 0.43, 1.4, zz);
    }
    box('cream', 5, 3.4, 8, side * 5.5, 1.7, 0);
    box('glass', 0.1, 2.2, 6, side * 2.95, 1.5, 0);
    box('roof', 5.4, 0.3, 8.4, side * 5.5, 3.5, 0);
    box('metal', 0.35, 8, 0.35, roadFace * 6.3, 4, -6.4);
  } else {
    // 建物を置かない駐車場。小さな車と植え込みで、沿道に抜けを作る。
    box('asphalt', 14, 0.12, 15, 0, 0.08, 0);
    for (const zz of [-5, 0, 5]) box('marking', 10, 0.025, 0.12, 0, 0.155, zz);
    // 白線の区画に、鼻先を奥へ向けて2台（セダンと1BOX）
    // 描画コールを増やさないよう、既存の材質へ割り当てる（消灯したテールは煉瓦色）
    const roles = { paint: 'car', glass: 'doorGlass', dark: 'asphalt', chrome: 'metal', lens: 'marking', tail: 'brick' };
    const push = (role, geo) => (lists[roles[role]] ||= []).push(geo);
    addParkedCar(push, 1.3 * side, -2.5, side > 0 ? -Math.PI / 2 : Math.PI / 2, (i % 2) * 3);
    if (i % 3 !== 1) addParkedCar(push, 1.6 * side, 2.5, side > 0 ? -Math.PI / 2 : Math.PI / 2, i % 2 ? 0 : 2);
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
  if (style === 'gas-station') {
    // 道路を向く柱看板（両面）
    for (const face of [-1, 1]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.6), palette.gasSign);
      sign.position.set(roadFace * 6.3, 7.2, -6.4 + face * 0.19);
      sign.rotation.y = face > 0 ? 0 : Math.PI;
      group.add(sign);
    }
  }
  // 建物本体と駐車場は遠距離でも残し、小物だけLOD対象にする。
  markDetail(group, [palette.cream, palette.brick, palette.plaster, palette.concrete, palette.asphalt, palette.glass,
    palette.crane, palette.fence, palette.lamp, palette.foliage, palette.martWall, palette.martFront, palette.martBand,
    palette.martPole, palette.familyWall, palette.familyRoof, palette.familyWindow, palette.familySign, palette.roof]);
  group.position.set(side * 25, 0, z);
  group.userData.commercial = true;
  group.userData.streetKind = style;
  ctx.group.add(group);
  ctx.buildings.push(group);
}
