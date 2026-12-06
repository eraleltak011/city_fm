// =========================================================================
// 共有プロシージャルテクスチャ・マテリアルプール
// =========================================================================

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

// ジオメトリ結合ユーティリティ（Draw call圧縮用）
export function mergeGeos(geoList) {
  if (!geoList || geoList.length === 0) return null;
  if (geoList.length === 1) return geoList[0];
  // インデックス有無が混在（Box＋Extrude/Icosahedron 等）するとマージできないため非インデックスに揃える
  const hasIndexed = geoList.some(g => g.index !== null);
  const hasNonIndexed = geoList.some(g => g.index === null);
  if (hasIndexed && hasNonIndexed) {
    for (let i = 0; i < geoList.length; i++) {
      if (geoList[i].index !== null) {
        const flat = geoList[i].toNonIndexed();
        geoList[i].dispose();
        geoList[i] = flat;
      }
    }
  }
  const merged = BufferGeometryUtils.mergeGeometries(geoList, false);
  for (let i = 0; i < geoList.length; i++) {
    geoList[i].dispose();
  }
  return merged;
}

export function addBoxToGeoList(list, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  geo.translate(x, y, z);
  list.push(geo);
  return geo;
}

export function addCylinderToGeoList(list, rt, rb, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  geo.translate(x, y, z);
  list.push(geo);
  return geo;
}

// Shared tileable surface maps add material detail without increasing draw calls.
function createSurfaceMaps(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const concrete = kind === 'concrete';
  const base = concrete ? [104, 108, 121] : [103, 117, 135];
  let seed = concrete ? 19890317 : 19891108;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const pixels = ctx.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() - 0.5) * (concrete ? 28 : 16);
    pixels.data[i] = Math.max(0, Math.min(255, base[0] + grain));
    pixels.data[i + 1] = Math.max(0, Math.min(255, base[1] + grain));
    pixels.data[i + 2] = Math.max(0, Math.min(255, base[2] + grain));
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);

  if (concrete) {
    ctx.strokeStyle = 'rgba(18, 22, 32, 0.34)';
    ctx.lineWidth = 2;
    [0, 128, 255].forEach(p => {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
    });
    ctx.fillStyle = 'rgba(218, 222, 226, 0.24)';
    for (let i = 0; i < 420; i++) {
      const size = 0.5 + random() * 1.5;
      ctx.fillRect(random() * 256, random() * 256, size, size);
    }
  } else {
    for (let y = 1; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 1 ? 'rgba(225, 235, 246, 0.10)' : 'rgba(12, 18, 28, 0.08)';
      ctx.fillRect(0, y, 256, 1);
    }
  }

  const color = new THREE.CanvasTexture(canvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(concrete ? 2 : 3, concrete ? 2 : 3);
  color.anisotropy = 8;
  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.copy(color.repeat);
  bump.anisotropy = 8;
  return { color, bump };
}

const concreteSurface = createSurfaceMaps('concrete');
const steelSurface = createSurfaceMaps('steel');


// =========================================================================
// ファサード共通ヘルパー：室内光の階調・室内シルエット・ガラス/外壁のPBR分離
// =========================================================================

// 点灯窓を「ただの色ベタ」ではなく、天井照明のホットスポット→床側の減衰、
// 個室ごとの明るさムラ、家具・人影のシルエットを持つ室内として描く。
function paintLitWindow(ctx, x, y, w, h, color, detail = true) {
  ctx.fillStyle = '#07070f';
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 0.68 + Math.random() * 0.32;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1.0;

  // 天井照明の明るい帯 → 床側へ落ちる光の減衰
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
  g.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
  g.addColorStop(0.75, 'rgba(0, 0, 0, 0.10)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  if (detail && w >= 14 && h >= 8) {
    const r = Math.random();
    ctx.fillStyle = 'rgba(6, 6, 16, 0.42)';
    if (r < 0.22) {
      // 人影（頭＋胴）
      const px = x + w * (0.2 + Math.random() * 0.6);
      const ph = h * 0.62;
      ctx.fillRect(px - h * 0.11, y + h - ph * 0.72, h * 0.22, ph * 0.72);
      ctx.beginPath();
      ctx.arc(px, y + h - ph * 0.86, h * 0.10, 0, Math.PI * 2);
      ctx.fill();
    } else if (r < 0.48) {
      // 書棚・パーテーション・観葉植物などの低い家具ライン
      const fw = w * (0.25 + Math.random() * 0.4);
      ctx.fillRect(x + Math.random() * (w - fw), y + h * 0.66, fw, h * 0.34);
    } else if (r < 0.62) {
      // 半分閉じたカーテン
      ctx.fillStyle = 'rgba(10, 8, 22, 0.55)';
      const cw = w * (0.3 + Math.random() * 0.25);
      ctx.fillRect(Math.random() > 0.5 ? x : x + w - cw, y, cw, h);
    }
  }

  // 窓ガラス上端の映り込みハイライト
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, w, Math.max(1, h * 0.08));
}

// 窓矩形リストからroughness(G)/metalness(B)マップを生成。
// 外壁はマットな塗装・タイル、ガラス面だけが鋭く環境を映し込むように分離する。
function createFacadeSpecMap(size, glassRects, wallRough = 0.78, wallMetal = 0.18) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const wr = Math.round(wallRough * 255), wm = Math.round(wallMetal * 255);
  ctx.fillStyle = `rgb(0, ${wr}, ${wm})`;
  ctx.fillRect(0, 0, size, size);
  // 外壁の汚れ・雨だれムラ（ラフネスの微細な揺らぎ）
  for (let i = 0; i < 900; i++) {
    const v = wr + (Math.random() - 0.5) * 50;
    ctx.fillStyle = `rgb(0, ${Math.max(0, Math.min(255, v)) | 0}, ${wm})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 3 + Math.random() * 14);
  }
  for (const [x, y, w, h] of glassRects) {
    ctx.fillStyle = `rgb(0, ${22 + (Math.random() * 26) | 0}, 235)`;
    ctx.fillRect(x, y, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function finishFacadeTexture(canvas, repeat = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeHDRNeonMat(hex, mult = 1.9) {
  const col = new THREE.Color(hex).multiplyScalar(mult);
  return new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
}

export const sharedMat = {
  concrete: new THREE.MeshStandardMaterial({ map: concreteSurface.color, bumpMap: concreteSurface.bump, bumpScale: 0.028, color: 0x55596b, roughness: 0.94, metalness: 0.04 }),
  steel: new THREE.MeshStandardMaterial({ map: steelSurface.color, bumpMap: steelSurface.bump, bumpScale: 0.012, color: 0x59647a, roughness: 0.56, metalness: 0.74 }),
  darkGlass: new THREE.MeshStandardMaterial({ color: 0x0b1024, roughness: 0.14, metalness: 0.82, envMapIntensity: 1.7 }),
  silverMetal: new THREE.MeshStandardMaterial({ color: 0xb8c8df, roughness: 0.22, metalness: 0.88, envMapIntensity: 1.9 }),
  neonPink: makeHDRNeonMat(0xff4fc6, 2.0),
  neonCyan: makeHDRNeonMat(0x00d9ff, 2.0),
  neonAmber: makeHDRNeonMat(0xffb830, 1.9),
  neonMint: makeHDRNeonMat(0x05ffa1, 1.85),
  neonRed: makeHDRNeonMat(0xff2855, 2.15),
  neonWhite: makeHDRNeonMat(0xdff8ff, 1.95),
  neonBlue: makeHDRNeonMat(0x3894ff, 2.1),
  // 屋上設備・パラペット用共有マテリアル
  roofFloor: new THREE.MeshStandardMaterial({ color: 0x0e111a, roughness: 0.92, metalness: 0.08 }),
  tankSteel: new THREE.MeshStandardMaterial({ color: 0x485568, roughness: 0.32, metalness: 0.78 }),
  hvacBox: new THREE.MeshStandardMaterial({ color: 0x222838, roughness: 0.65, metalness: 0.45 }),
  trussSteel: new THREE.MeshStandardMaterial({ color: 0x1c2030, roughness: 0.48, metalness: 0.75 }),
  parapetCap: new THREE.MeshStandardMaterial({ color: 0x30364d, roughness: 0.4, metalness: 0.6 })
};

// 航空障害灯用共有HDRネオンマテリアル（全塔一括で同調明滅制御）
export const aviationBeaconMat = makeHDRNeonMat(0xff1828, 3.2);

// ネオン看板・標識テクスチャ生成ヘルパー（1024x256高精細＆異方性フィルタリングanisotropy=8で斜め視点でも文字クッキリ）
export function createSignTexture(text, bg, fg, border, vertical = false, options = {}) {
  const c = document.createElement('canvas');
  c.width = vertical ? 256 : 1024;
  c.height = vertical ? 1024 : 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  // 外枠ネオン
  ctx.strokeStyle = border;
  ctx.lineWidth = vertical ? 16 : 18;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

  // 内枠細線ネオン（80sネオン管のリアルなダブルチューブ感）
  if (vertical) {
    ctx.strokeStyle = options.innerBorder || border;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
    ctx.globalAlpha = 1.0;
  }

  ctx.fillStyle = fg;
  ctx.shadowColor = border;
  ctx.shadowBlur = 26;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = Array.from(text);
    const hasSub = !!options.subText;
    const topMargin = hasSub ? 110 : 80;
    const bottomMargin = hasSub ? 70 : 80;
    const availableH = c.height - topMargin - bottomMargin;
    const step = availableH / Math.max(1, chars.length);

    // 上部サブネオン（例: '24h', 'OPEN', 'CLUB'）
    if (hasSub) {
      ctx.font = '900 32px "Orbitron", sans-serif';
      ctx.fillStyle = options.subColor || border;
      ctx.fillText(options.subText, c.width / 2, 54);
      // 区切り線
      ctx.strokeStyle = border;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(38, 76);
      ctx.lineTo(c.width - 38, 76);
      ctx.stroke();
    }

    ctx.fillStyle = fg;
    ctx.font = `900 ${Math.min(115, Math.floor(step * 0.82))}px "Noto Sans JP", sans-serif`;
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, c.width / 2, topMargin + idx * step + step * 0.5);
    });
  } else {
    ctx.font = `900 ${text.length > 9 ? 88 : 110}px "Noto Sans JP", "Orbitron", sans-serif`;
    ctx.fillText(text, c.width / 2, c.height / 2 + 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

// お台場：ゆったり横長ガラス＆バルコニー帯・ブラインド陰影・高級リゾートホテル窓マテリアル
export function createBayshoreBuildingMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // 外壁ベース（ダークネイビー）
  ctx.fillStyle = '#0a0f24';
  ctx.fillRect(0, 0, 512, 512);
  const glass = [[16, 12, 480, 24]];

  // 最上階ペントハウス・スカイラウンジ（y = 8〜38）
  ctx.fillStyle = '#fff0c4';
  ctx.fillRect(16, 12, 480, 24);
  ctx.fillStyle = accentHex;
  ctx.fillRect(20, 38, 472, 3); // ネオンアンダーライト

  // 各階フロア（y = 48〜496、フロア高さ36px）
  for (let y = 52; y < 490; y += 36) {
    // コンクリートスラブ＆バルコニー手すりベース
    ctx.fillStyle = '#161e38';
    ctx.fillRect(0, y + 26, 512, 10);
    // バルコニー手すり反射ライン
    ctx.fillStyle = '#3a4b78';
    ctx.fillRect(0, y + 26, 512, 2);

    for (let x = 12; x < 490; x += 60) {
      const roomSeed = Math.random();
      const w = 50;
      const h = 22;

      glass.push([x, y, w, h]);
      if (roomSeed > 0.38) {
        // 点灯部屋：ホテル・マンションの豊かな階調
        let winCol = '#ffe8b4'; // ウォームゴールド
        if (roomSeed > 0.82) winCol = accentHex; // テーマアクセントネオン
        else if (roomSeed > 0.64) winCol = '#7ae7ff'; // クールシアン

        paintLitWindow(ctx, x, y, w, h, winCol);

        // ブラインドの横縞陰影（リアルな窓の奥行き）
        ctx.fillStyle = 'rgba(10, 15, 36, 0.42)';
        for (let sl = y + 4; sl < y + h - 2; sl += 4) {
          ctx.fillRect(x, sl, w, 1.5);
        }

        // カーテンの左右影
        ctx.fillStyle = 'rgba(8, 12, 30, 0.55)';
        ctx.fillRect(x, y, 6, h);
        ctx.fillRect(x + w - 6, y, 6, h);
      } else {
        // 消灯部屋（ダークガラス＋うっすらとした外光反射）
        ctx.fillStyle = '#101730';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#182448';
        ctx.fillRect(x + 2, y + 2, w - 4, 3);
      }

      // アルミサッシ縦フレーム
      ctx.fillStyle = '#222f52';
      ctx.fillRect(x + w, y, 10, h + 14);
    }
  }

  const tex = finishFacadeTexture(c, true);
  const spec = createFacadeSpecMap(512, glass, 0.7, 0.22);
  spec.wrapS = spec.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({
    color: 0x141a32,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.15,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec,
    envMapIntensity: 1.6
  });
}

// 熱海：昭和の温泉ホテル（磁器タイルの外壁・各階の手すり帯・障子越しの暖かい灯り・カーテン・TVの青い光）
export function createOnsenHotelMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const glass = [];
  // 外壁（温かみのあるベージュ系タイル：夜なので暗め）
  ctx.fillStyle = '#211c18';
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle = (x / 8) % 2 === 0 ? 'rgba(255, 230, 200, 0.025)' : 'rgba(0, 0, 0, 0.05)';
    ctx.fillRect(x, 0, 8, 512);
  }
  // 屋号の帯（アクセント色）
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(0, 6, 512, 6);
  ctx.globalAlpha = 1;

  const floorH = 40;
  for (let y = 22; y < 500; y += floorH) {
    // 各部屋の大きな引き違い窓（客室ごとに区切る）
    for (let x = 8; x < 504; x += 64) {
      const wx = x + 4, wy = y + 4, ww = 56, wh = 24;
      glass.push([wx, wy, ww, wh]);
      const r = Math.random();
      if (r < 0.18) {
        ctx.fillStyle = '#0a0a12';             // 消灯
        ctx.fillRect(wx, wy, ww, wh);
      } else if (r < 0.28) {
        paintLitWindow(ctx, wx, wy, ww, wh, '#5a8cff', false);  // テレビの青い光
      } else if (r < 0.42) {
        paintLitWindow(ctx, wx, wy, ww, wh, '#ff9a50', false);  // 橙のカーテン
      } else {
        // 障子越しの灯り（格子）
        ctx.fillStyle = Math.random() > 0.5 ? '#ffe3b0' : '#ffd590';
        ctx.fillRect(wx, wy, ww, wh);
        const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, 'rgba(255,255,255,0.25)');
        g.addColorStop(1, 'rgba(120,60,10,0.25)');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(90, 55, 25, 0.75)';
        for (let k = 1; k < 8; k++) ctx.fillRect(wx + (ww / 8) * k, wy, 1, wh);
        for (let k = 1; k < 3; k++) ctx.fillRect(wx, wy + (wh / 3) * k, ww, 1);
        if (Math.random() < 0.25) {             // 浴衣の人影
          ctx.fillStyle = 'rgba(60, 35, 20, 0.55)';
          const px = wx + 10 + Math.random() * 30;
          ctx.fillRect(px, wy + 7, 7, wh - 7);
          ctx.beginPath(); ctx.arc(px + 3.5, wy + 5, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      // 窓の中央框
      ctx.fillStyle = '#2a221c';
      ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
    }
    // バルコニーの手すり帯（上端が灯りを受けて明るい）
    ctx.fillStyle = '#3a3029';
    ctx.fillRect(0, y + 30, 512, 8);
    ctx.fillStyle = '#6a5848';
    ctx.fillRect(0, y + 30, 512, 1);
    // 手すりの縦格子
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x < 512; x += 6) ctx.fillRect(x, y + 31, 1, 7);
  }
  const tex = finishFacadeTexture(c);
  const spec = createFacadeSpecMap(512, glass, 0.85, 0.08);
  return new THREE.MeshStandardMaterial({
    color: 0x1e1814,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.1,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec
  });
}

// 新宿手前：1〜2F赤ちょうちん・ネオン店舗＋3F以上昭和雑居テナント窓マテリアル
export function createShinjukuCommercialMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // タイル調外壁
  ctx.fillStyle = '#130e26';
  ctx.fillRect(0, 0, 512, 512);
  const glass = [[24, 434, 96, 64], [276, 434, 104, 64], [396, 434, 90, 64]];
  // 磁器タイルの目地（暗い外壁にうっすら格子を刻む）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let ty = 0; ty < 340; ty += 6) ctx.fillRect(0, ty, 512, 1);
  for (let tx = 0; tx < 512; tx += 12) ctx.fillRect(tx, 0, 1, 340);

  // 1F〜2F 繁華街店舗（赤ちょうちん、居酒屋、カラオケ、BAR）
  // 1F
  const g1 = ctx.createLinearGradient(0, 420, 0, 508);
  g1.addColorStop(0, '#ff3b30');
  g1.addColorStop(0.5, '#ff9500');
  g1.addColorStop(1, '#ffcc00');
  ctx.fillStyle = g1;
  ctx.fillRect(12, 420, 238, 88);

  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(262, 420, 238, 88);
  // 店舗内照明（陳列棚・客のシルエット入り）
  paintLitWindow(ctx, 24, 434, 96, 64, '#fff4d0');
  paintLitWindow(ctx, 276, 434, 104, 64, '#00f0ff');
  paintLitWindow(ctx, 396, 434, 90, 64, '#ffd166');
  // ショーウィンドウの方立て
  ctx.fillStyle = '#1a1430';
  [72, 328].forEach(mx => ctx.fillRect(mx, 434, 3, 64));

  // 2F 店舗看板・帯サイン
  ctx.fillStyle = accentHex;
  ctx.fillRect(12, 350, 488, 56);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(22, 358, 220, 40);
  ctx.fillStyle = '#ffe9a0';
  ctx.fillRect(260, 358, 228, 40);

  // 3F以上 多様で不揃いな昭和〜平成雑居ビル窓
  for (let y = 18; y < 330; y += 52) {
    const cols = 4;
    const w = 104;
    const h = 34;
    for (let i = 0; i < cols; i++) {
      const x = 16 + i * 122;
      const r = Math.random();

      // サッシ枠
      ctx.fillStyle = '#261f3f';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

      glass.push([x, y, w, h]);
      if (r > 0.35) {
        // テナント用途別の個性的な光
        let tenantCol;
        if (r > 0.8) {
          tenantCol = accentHex; // ピンク/パープルのバー照明
        } else if (r > 0.6) {
          tenantCol = '#fff0bc'; // 純喫茶・小料理の電球色
        } else if (r > 0.45) {
          tenantCol = '#e4faff'; // クールホワイト蛍光灯（事務所・麻雀）
        } else {
          tenantCol = '#00e5ff'; // サイバーネオン
        }
        paintLitWindow(ctx, x, y, w, h, tenantCol);

        // ブラインドスリット
        ctx.fillStyle = 'rgba(18, 14, 38, 0.4)';
        for (let s = y + 5; s < y + h - 2; s += 5) {
          ctx.fillRect(x, s, w, 2);
        }
      } else {
        // 消灯テナント（ガラス越しに外の街明かりがうっすら映る）
        ctx.fillStyle = '#16122a';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(120, 110, 200, 0.10)';
        ctx.fillRect(x, y, w, 3);
      }
      // 引き違いサッシの中央縦框
      ctx.fillStyle = '#261f3f';
      ctx.fillRect(x + w / 2 - 1.5, y, 3, h);
    }
  }

  const tex = finishFacadeTexture(c);
  const spec = createFacadeSpecMap(512, glass, 0.82, 0.12);
  return new THREE.MeshStandardMaterial({
    color: 0x18132e,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.25,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec
  });
}

// 西新宿超高層オフィス：深夜残業フロア・クラスタ密集点灯・アルミサッシ窓マテリアル
export function createOfficeTowerMaterial(tintHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // ダークスレート外壁
  ctx.fillStyle = '#070b18';
  ctx.fillRect(0, 0, 512, 512);
  const glass = [];

  const floorHeight = 16;
  const winW = 16;
  const winH = 9;

  for (let y = 10; y < 504; y += floorHeight) {
    // フロアごとの残業確率（リアルな残業都市パターン！）
    // あるフロアは全室点灯（締切前の開発フロア）、あるフロアは全消灯、あるフロアは小クラスタ
    const floorType = Math.random();
    const isOvertimeFloor = floorType > 0.82; // 深夜残業フロア（全点灯）
    const isDarkFloor = floorType < 0.32; // 消灯フロア

    for (let x = 10; x < 500; x += 22) {
      let isLit = false;
      if (isOvertimeFloor) {
        isLit = Math.random() > 0.12;
      } else if (!isDarkFloor) {
        isLit = Math.random() > 0.62;
      }

      glass.push([x, y, winW, winH]);
      if (isLit) {
        const tone = Math.random();
        // 蛍光灯クールホワイト、会議室アンバー、タワーティント
        let officeCol = '#d8f4ff';
        if (tone > 0.88) officeCol = tintHex;
        else if (tone > 0.68) officeCol = '#fff4db';

        paintLitWindow(ctx, x, y, winW, winH, officeCol, false);

        // 蛍光灯ルーバーの微細な横縞スリット
        ctx.fillStyle = 'rgba(7, 11, 24, 0.32)';
        ctx.fillRect(x, y + 4, winW, 1.2);
      } else {
        // 消灯窓＋ダークサッシ
        ctx.fillStyle = '#0c1224';
        ctx.fillRect(x, y, winW, winH);
      }

      // サッシフレーム
      ctx.fillStyle = '#151d34';
      ctx.fillRect(x + winW, y - 2, 6, floorHeight);
    }

    // スラブフレーム
    ctx.fillStyle = '#18223e';
    ctx.fillRect(0, y + winH + 1, 512, floorHeight - winH - 1);
  }

  const tex = finishFacadeTexture(c);
  const spec = createFacadeSpecMap(512, glass, 0.55, 0.45);
  return new THREE.MeshStandardMaterial({
    color: 0x0e1428,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.1,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec
  });
}

export const bayshoreBuildMats = [
  createBayshoreBuildingMaterial('#ff71ce'),
  createBayshoreBuildingMaterial('#01cdfe'),
  createBayshoreBuildingMaterial('#ffd166')
];

export const shinjukuShopMats = [
  createShinjukuCommercialMaterial('#ff55b8'),
  createShinjukuCommercialMaterial('#01cdfe'),
  createShinjukuCommercialMaterial('#ffb830'),
  createShinjukuCommercialMaterial('#05ffa1')
];

export const officeTowerMats = [
  createOfficeTowerMaterial('#01cdfe'),
  createOfficeTowerMaterial('#ff71ce')
];

export const signalMats = {
  green: makeHDRNeonMat(0x00ffaa, 2.2),
  yellow: makeHDRNeonMat(0xffcc22, 2.2),
  red: makeHDRNeonMat(0xff2244, 2.2),
  off: new THREE.MeshBasicMaterial({ color: 0x161824 })
};

// =========================================================================
// 80s巨大ルーフトップ広告看板＆チェイス点滅用マテリアルプール
// =========================================================================

// 外枠チェイス点滅用HDRマテリアル（4フェーズ循環・Zero-Allocation一括更新）
export const rooftopChaseMats = [
  makeHDRNeonMat(0xff1866, 3.0),
  makeHDRNeonMat(0x00e5ff, 3.0),
  makeHDRNeonMat(0xffcc00, 3.0),
  makeHDRNeonMat(0x05ffa1, 3.0)
];

// 80s巨大ルーフトップ広告看板テクスチャ生成器
export function createRooftopAdTexture(options = {}) {
  const {
    brand = 'NATIONAL HI-FI',
    slogan = 'TECHNOLOGY & SOUND 1989',
    subText = 'TOKYO STEREO // FM 89.4',
    bgCol = '#0c142c',
    borderCol = '#00d9ff',
    textCol = '#ffffff',
    accentCol = '#ff3388'
  } = options;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // 背景グラデーション
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bgCol);
  grad.addColorStop(1, '#050714');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // 80s風グリッド/ストライプパターン背景
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 16; x < 512; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 16; y < 256; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }

  // ネオン二重外枠
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = accentCol;
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 212);

  // 四隅コーナーL字アクセント
  ctx.fillStyle = borderCol;
  [[10, 10], [482, 10], [10, 226], [482, 226]].forEach(([cx, cy]) => {
    ctx.fillRect(cx, cy, 20, 20);
  });

  // レトロレーシングストライプ（3本ライン）
  const stripeY = 162;
  ctx.fillStyle = accentCol;
  ctx.fillRect(32, stripeY, 448, 4);
  ctx.fillStyle = borderCol;
  ctx.fillRect(32, stripeY + 8, 448, 3);
  ctx.fillStyle = '#ffcc00';
  ctx.fillRect(32, stripeY + 14, 448, 2);

  // ブランドロゴ（メインテキスト）
  ctx.fillStyle = textCol;
  ctx.shadowColor = borderCol;
  ctx.shadowBlur = 18;
  ctx.font = '900 46px "Orbitron", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand, 256, 92);

  // スローガン（サブテキスト）
  ctx.shadowBlur = 10;
  ctx.shadowColor = accentCol;
  ctx.fillStyle = accentCol;
  ctx.font = '800 22px "Orbitron", "Noto Sans JP", sans-serif';
  ctx.fillText(slogan, 256, 140);

  // 下部テックリードテキスト
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a8b8db';
  ctx.font = '700 16px "Orbitron", sans-serif';
  ctx.fillText(subText, 256, 204);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

export const rooftopAdPresets = [
  {
    brand: 'NATIONAL HI-FI',
    slogan: 'STEREO CASSETTE & AUDIO',
    subText: 'HIGH DENSITY DIGITAL SOUND 1989',
    bgCol: '#0a1838',
    borderCol: '#00d9ff',
    textCol: '#ffffff',
    accentCol: '#ffcc00'
  },
  {
    brand: 'MAXELL 89',
    slogan: 'POSITION NORMAL // HIGH BIAS',
    subText: 'PURE METAL CASSETTE TAPE',
    bgCol: '#160822',
    borderCol: '#ff2a70',
    textCol: '#ffffff',
    accentCol: '#ffd166'
  },
  {
    brand: 'SEIKO QUARTZ',
    slogan: 'THE WATCH OF TOKYO METROPOLIS',
    subText: 'CHRONOGRAPH PRECISION 1989',
    bgCol: '#071628',
    borderCol: '#05ffa1',
    textCol: '#ffffff',
    accentCol: '#01cdfe'
  },
  {
    brand: 'TOKYO CASSETTE',
    slogan: 'CITY POP FM 89.4 // MIDNIGHT',
    subText: 'AUTOREVERSE STEREO SYSTEM',
    bgCol: '#1a0628',
    borderCol: '#ff4fc6',
    textCol: '#ffffff',
    accentCol: '#00e5ff'
  },
  {
    brand: 'SUNTORY WHISKY',
    slogan: '琥珀色の夜風 // 80s HIGHBALL',
    subText: 'DISTILLED IN JAPAN // 1989',
    bgCol: '#140c04',
    borderCol: '#ffaa00',
    textCol: '#fff2d0',
    accentCol: '#ff4500'
  }
];

export const rooftopAdMaterials = rooftopAdPresets.map(preset => {
  const tex = createRooftopAdTexture(preset);
  return new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.DoubleSide,
    toneMapped: false
  });
});

// 80s巨大ルーフトップ広告看板ビルダー（看板本体＋トラス鉄骨組み骨＋外枠チェイスランプ列・マージ最適化済み）
export function buildRooftopBillboard(width = 14, height = 7, adIndex = 0, facingAngle = 0) {
  const g = new THREE.Group();

  // 1. 看板本体（両面表示ボックス）
  const adMat = rooftopAdMaterials[adIndex % rooftopAdMaterials.length];
  const boardGeo = new THREE.BoxGeometry(width, height, 0.4);
  const boardBackMat = sharedMat.steel;
  const board = new THREE.Mesh(boardGeo, [
    boardBackMat, // right
    boardBackMat, // left
    boardBackMat, // top
    boardBackMat, // bottom
    adMat,        // front
    adMat         // back
  ]);
  board.position.y = height / 2 + 1.2;
  g.add(board);

  // 2. 背面・下部トラス鉄骨フレーム（全パーツを1つのジオメトリにマージ結合）
  const trussGeos = [];
  const colCount = 4;
  const colSpacing = (width - 1.2) / (colCount - 1);
  const legHeight = height + 1.2;

  for (let c = 0; c < colCount; c++) {
    const cx = -width / 2 + 0.6 + c * colSpacing;
    // 前面支柱
    addBoxToGeoList(trussGeos, 0.18, legHeight, 0.18, cx, legHeight / 2, 0);
    // 背面斜め支柱（バットレス構造）
    addBoxToGeoList(trussGeos, 0.18, legHeight * 1.15, 0.18, cx, legHeight / 2, -1.2, -0.22, 0, 0);
    // 水平繋ぎ梁
    addBoxToGeoList(trussGeos, 0.15, 0.15, 2.4, cx, 1.0, -0.6);
  }

  // 背面Xブレース（斜め筋交い）
  for (let c = 0; c < colCount - 1; c++) {
    const cx1 = -width / 2 + 0.6 + c * colSpacing;
    const cx2 = -width / 2 + 0.6 + (c + 1) * colSpacing;
    const midX = (cx1 + cx2) / 2;
    const braceLen = Math.sqrt(Math.pow(colSpacing, 2) + Math.pow(height * 0.7, 2));
    const braceAngle = Math.atan2(height * 0.7, colSpacing);

    addBoxToGeoList(trussGeos, braceLen, 0.12, 0.12, midX, height * 0.5 + 1.2, -0.25, 0, 0, braceAngle);
    addBoxToGeoList(trussGeos, braceLen, 0.12, 0.12, midX, height * 0.5 + 1.2, -0.25, 0, 0, -braceAngle);
  }
  const mergedTruss = mergeGeos(trussGeos);
  if (mergedTruss) g.add(new THREE.Mesh(mergedTruss, sharedMat.trussSteel));

  // 3. 外枠チェイスランプ列（4フェーズごとにジオメトリをマージして合計4メッシュに圧縮）
  const chaseGeoLists = [[], [], [], []];
  const numHoriz = Math.floor(width / 1.6);
  for (let i = 0; i < numHoriz; i++) {
    const lx = -width / 2 + 0.5 + i * ((width - 1.0) / (numHoriz - 1));
    addBoxToGeoList(chaseGeoLists[i % 4], 0.42, 0.42, 0.42, lx, height + 1.2 + 0.22, 0.25);
    addBoxToGeoList(chaseGeoLists[(i + 2) % 4], 0.42, 0.42, 0.42, lx, 1.2 - 0.22, 0.25);
  }
  const numVert = Math.max(2, Math.floor(height / 1.6));
  for (let j = 0; j < numVert; j++) {
    const ly = 1.2 + j * (height / (numVert - 1));
    addBoxToGeoList(chaseGeoLists[(j + 1) % 4], 0.42, 0.42, 0.42, -width / 2 - 0.22, ly, 0.25);
    addBoxToGeoList(chaseGeoLists[(j + 3) % 4], 0.42, 0.42, 0.42, width / 2 + 0.22, ly, 0.25);
  }

  for (let p = 0; p < 4; p++) {
    const mergedChase = mergeGeos(chaseGeoLists[p]);
    if (mergedChase) g.add(new THREE.Mesh(mergedChase, rooftopChaseMats[p]));
  }

  g.rotation.y = facingAngle;
  return g;
}
