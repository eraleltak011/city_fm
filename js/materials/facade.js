// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';

// =========================================================================
// ファサード共通ヘルパー：室内光の階調・室内シルエット・ガラス/外壁のPBR分離
// =========================================================================

// 点灯窓を「ただの色ベタ」ではなく、天井照明のホットスポット→床側の減衰、
// 個室ごとの明るさムラ、家具・人影のシルエットを持つ室内として描く。
export function paintLitWindow(ctx, x, y, w, h, color, detail = true) {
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
export function createFacadeSpecMap(size, glassRects, wallRough = 0.78, wallMetal = 0.18) {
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

export function finishFacadeTexture(canvas, repeat = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// =========================================================================
// 窓の明かりの点け消し：ファサードのキャンバス上で窓を1つずつ消灯・点灯し直す。
// 点灯窓の割合は元のまま保つ（消灯と点灯の流量を釣り合わせる）。
// 登録は窓材質の生成時（乱数は消費しない）、切り替えは走行中に数百ミリ秒に1回。
// =========================================================================
const windowSets = [];

function luminance(img) {
  const d = img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
  return sum / ((d.length / 4) * 765);
}

export function enableWindowLife(tex, glassRects, litThreshold = 0.16) {
  const canvas = tex.image;
  const ctx = canvas.getContext('2d');
  const items = [];
  for (const [x, y, w, h] of glassRects) {
    const rx = Math.round(x), ry = Math.round(y), rw = Math.round(w), rh = Math.round(h);
    if (rw < 4 || rh < 3 || rx < 0 || ry < 0 || rx + rw > canvas.width || ry + rh > canvas.height) continue;
    const img = ctx.getImageData(rx, ry, rw, rh);
    const lit = luminance(img) > litThreshold;
    items.push({ rx, ry, rw, rh, lit, litImage: lit ? img : null, darkImage: lit ? null : img });
  }
  const litCount = items.filter(it => it.lit).length;
  if (!litCount || litCount === items.length) return;
  const p = litCount / items.length;
  windowSets.push({ tex, ctx, items, onChance: Math.min(1, p / (1 - p)) });
}

function findImage(items, it, key) {
  // 同じ大きさの窓から点灯（消灯）の絵を借りる
  const start = (Math.random() * items.length) | 0;
  for (let k = 0; k < items.length; k++) {
    const o = items[(start + k) % items.length];
    if (o[key] && o.rw === it.rw && o.rh === it.rh) return o[key];
  }
  return null;
}

let nextWindowToggle = 0;
export function updateWindowLife(elapsed, interval = 0.4) {
  if (!windowSets.length || elapsed < nextWindowToggle) return;
  nextWindowToggle = elapsed + interval * (0.5 + Math.random());
  const set = windowSets[(Math.random() * windowSets.length) | 0];
  const it = set.items[(Math.random() * set.items.length) | 0];
  if (it.lit) {
    const dark = it.darkImage || findImage(set.items, it, 'darkImage');
    if (dark) set.ctx.putImageData(dark, it.rx, it.ry);
    else {
      set.ctx.fillStyle = '#0b1022';
      set.ctx.fillRect(it.rx, it.ry, it.rw, it.rh);
    }
    it.lit = false;
  } else {
    if (Math.random() > set.onChance) return;
    const lit = it.litImage || findImage(set.items, it, 'litImage');
    if (!lit) return;
    set.ctx.putImageData(lit, it.rx, it.ry);
    it.litImage = lit;
    it.lit = true;
  }
  set.tex.needsUpdate = true;
}
