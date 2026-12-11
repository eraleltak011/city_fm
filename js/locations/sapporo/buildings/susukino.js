// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { addRooftopSilhouette } from '../../../modelDetails.js';
import {
  sharedMat, createSignTexture, buildRooftopBillboard, mergeGeos, addBoxToGeoList, makeHDRNeonMat,
  SIGN_MODELS, createSignParts, addSignModel, flushSignParts
} from '../../../materials.js';

export function buildNeonFactory(ctx) {
  const {
    snowMat,
    neonFacades,
  } = ctx;
  const susukinoTexts = ['スナック 雪', 'ラーメン', 'ジンギスカン', '蟹料理', 'キャバレー', 'カラオケ', '純喫茶 北', 'BAR 白樺', 'ディスコ', 'サウナ', '炉端焼', 'パブ 流氷'];
  const susukinoTexs = susukinoTexts.map((t, i) => {
    const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a'], ['#0a2214', '#ffffff', '#05ffa1'], ['#1a0730', '#ffffff', '#b061ff']];
    const [bg, fg, border] = palettes[i % palettes.length];
    return createSignTexture(t, bg, fg, border, false);
  });
  const susukinoVTexs = susukinoTexts.map((t, i) => {
    const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a']];
    const [bg, fg, border] = palettes[(i + 1) % palettes.length];
    return createSignTexture(t.replace(/\s/g, ''), bg, fg, border, true, { subText: i % 2 === 0 ? 'OPEN' : '❄' });
  });
  const susukinoSignMats = susukinoTexs.map(map => new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  const susukinoVSignMats = susukinoVTexs.map(map => new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }));
  const neonEdgeMats = [sharedMat.neonPink, sharedMat.neonCyan, sharedMat.neonAmber, sharedMat.neonMint];
  // 看板のモデルの電球と、縦の袖看板のネオン管（配色ごと）
  const bulbMat = makeHDRNeonMat(0xffe7b0, 2.2);
  const vTubeMats = ['#ff4fc6', '#01cdfe', '#ffb35a'].map(c => makeHDRNeonMat(c, 2.1));

  function createNeonBuilding(i, side) {
    const g = new THREE.Group();
    const w = 9 + (i % 3) * 2;
    const d = 13;
    const h = 15 + ((i * 5) % 5) * 4;
    const facade = neonFacades[(i + (side > 0 ? 2 : 0)) % neonFacades.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), facade);
    body.position.y = h / 2;
    g.add(body);
    const faceX = -side * (d / 2 + 0.06);

    // 道路側ファサードのテナント看板（縦に積み重なる横長看板）
    // 板1枚ではなく、縁取り枠の内照の箱か、上から投光器で照らす壁付けの看板（段ごとに交互）
    const parts = createSignParts();
    const rows = Math.floor((h - 4) / 2.6);
    for (let r = 0; r < rows; r++) {
      const kind = (i + r + (side > 0 ? 1 : 0)) % 3 === 0 ? 'gooseneck' : 'lightbox';
      addSignModel(parts, kind, {
        w: w * 0.86, h: kind === 'gooseneck' ? 1.6 : 1.9, x: faceX - side * 0.12, y: 3.2 + r * 2.6, z: 0,
        yaw: -side * Math.PI / 2, vertical: false,
        face: susukinoSignMats[(i * 3 + r + (side > 0 ? 5 : 0)) % susukinoSignMats.length],
        frame: sharedMat.steel, bulb: bulbMat
      });
    }
    // 縦型袖看板（進行方向へ向けて）
    const vh = Math.min(h * 0.7, 12);
    const vIdx = (i + (side > 0 ? 4 : 0)) % susukinoVSignMats.length;
    const vKind = SIGN_MODELS[(i * 3 + (side > 0 ? 1 : 0)) % SIGN_MODELS.length];
    addSignModel(parts, vKind, {
      w: vh * 0.24, h: vh, x: faceX - side * 0.9, y: 3 + vh / 2, z: w / 2 - 0.3,
      face: susukinoVSignMats[vIdx], frame: vKind === 'neon' || vKind === 'stacked' ? sharedMat.steel : sharedMat.silverMetal,
      neon: vTubeMats[(vIdx + 1) % vTubeMats.length], bulb: bulbMat,
      chars: Array.from(susukinoTexts[vIdx].replace(/\s/g, '')).length, sub: vIdx % 2 === 0 ? 'OPEN' : '❄', wallSide: side
    });
    flushSignParts(parts, g);
    const steelGeos = [];
    [0.2, 0.8].forEach(f => addBoxToGeoList(steelGeos, 1.0, 0.1, 0.1, faceX - side * 0.45, 3 + f * vh, w / 2 - 0.3));
    if (i % 4 !== 1) addRooftopSilhouette(steelGeos, d - 1, w - 1, h + 0.45, i * 3 + (side > 0 ? 2 : 0));
    g.add(new THREE.Mesh(mergeGeos(steelGeos), sharedMat.steel));

    // ネオン管の縁取り（屋上と道路側の角）＋屋上の雪
    const neonGeos = [];
    addBoxToGeoList(neonGeos, 0.14, 0.14, w + 0.2, faceX, h + 0.1, 0);
    addBoxToGeoList(neonGeos, 0.14, h, 0.14, faceX, h / 2, w / 2);
    addBoxToGeoList(neonGeos, 0.14, h, 0.14, faceX, h / 2, -w / 2);
    g.add(new THREE.Mesh(mergeGeos(neonGeos), neonEdgeMats[(i + (side > 0 ? 1 : 0)) % neonEdgeMats.length]));
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(d - 0.3, 0.45, w - 0.3), snowMat);
    roofSnow.position.y = h + 0.22;
    g.add(roofSnow);
    if (i % 4 === 1) {
      const bb = buildRooftopBillboard(Math.min(w * 0.9, 9), 3.8, i + 2, side * (Math.PI / 2 - 0.2));
      bb.position.set(0, h + 0.4, 0);
      g.add(bb);
    }
    g.position.x = side * (14.2 + d / 2);
    return g;
  }

  return { createNeonBuilding };
}
