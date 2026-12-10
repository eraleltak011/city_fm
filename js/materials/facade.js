// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';

// =========================================================================
// ファサード共通ヘルパー：室内光の階調・室内シルエット・ガラス/外壁のPBR分離
// =========================================================================

// 点灯窓を「ただの色ベタ」ではなく、天井照明のホットスポット→床側の減衰、
// 個室ごとの明るさムラ、家具・人影のシルエットを持つ室内として描く。
export function paintLitWindow(ctx, x, y, w, h, color, detail = true, rnd = Math.random) {
  ctx.fillStyle = '#07070f';
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 0.68 + rnd() * 0.32;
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
    const r = rnd();
    ctx.fillStyle = 'rgba(6, 6, 16, 0.3)';
    if (r < 0.14) {
      // 人影（頭＋胴）
      const px = x + w * (0.2 + rnd() * 0.6);
      const ph = h * 0.62;
      ctx.fillRect(px - h * 0.11, y + h - ph * 0.72, h * 0.22, ph * 0.72);
      ctx.beginPath();
      ctx.arc(px, y + h - ph * 0.86, h * 0.10, 0, Math.PI * 2);
      ctx.fill();
    } else if (r < 0.48) {
      // 書棚・パーテーション・観葉植物などの低い家具ライン
      const fw = w * (0.25 + rnd() * 0.4);
      ctx.fillRect(x + rnd() * (w - fw), y + h * 0.66, fw, h * 0.34);
    } else if (r < 0.62) {
      // 半分閉じたカーテン
      ctx.fillStyle = 'rgba(10, 8, 22, 0.55)';
      const cw = w * (0.3 + rnd() * 0.25);
      ctx.fillRect(rnd() > 0.5 ? x : x + w - cw, y, cw, h);
    }
  }

  // 窓ガラス上端の映り込みハイライト
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, w, Math.max(1, h * 0.08));
}

// 窓の窪み：上端（庇の影）と左（方立の影）を暗く、下端（水切り）に細い光。平らな箱でも奥行きが出る
export function paintRecess(ctx, x, y, w, h, depth = 1) {
  const top = ctx.createLinearGradient(0, y, 0, y + h * 0.3);
  top.addColorStop(0, `rgba(0, 0, 8, ${0.55 * depth})`);
  top.addColorStop(1, 'rgba(0, 0, 8, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(x, y, w, h * 0.3);
  const left = ctx.createLinearGradient(x, 0, x + Math.min(8, w * 0.2), 0);
  left.addColorStop(0, `rgba(0, 0, 8, ${0.45 * depth})`);
  left.addColorStop(1, 'rgba(0, 0, 8, 0)');
  ctx.fillStyle = left;
  ctx.fillRect(x, y, Math.min(8, w * 0.2), h);
  ctx.fillStyle = `rgba(200, 215, 240, ${0.28 * depth})`;
  ctx.fillRect(x, y + h, w, 1);
}

// 窓矩形リストからroughness(G)/metalness(B)マップを生成。
// 外壁はマットな塗装・タイル、ガラス面だけが鋭く環境を映し込むように分離する。
export function createFacadeSpecMap(size, glassRects, wallRough = 0.78, wallMetal = 0.18, rnd = Math.random, height = size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = height;
  const ctx = c.getContext('2d');
  const wr = Math.round(wallRough * 255), wm = Math.round(wallMetal * 255);
  ctx.fillStyle = `rgb(0, ${wr}, ${wm})`;
  ctx.fillRect(0, 0, size, height);
  // 外壁の汚れ・雨だれムラ（ラフネスの微細な揺らぎ）
  for (let i = 0; i < 900 * height / size; i++) {
    const v = wr + (rnd() - 0.5) * 50;
    ctx.fillStyle = `rgb(0, ${Math.max(0, Math.min(255, v)) | 0}, ${wm})`;
    ctx.fillRect(rnd() * size, rnd() * height, 1 + rnd() * 3, 3 + rnd() * 14);
  }
  for (const [x, y, w, h] of glassRects) {
    ctx.fillStyle = `rgb(0, ${22 + (rnd() * 26) | 0}, 235)`;
    ctx.fillRect(x, y, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

// 材質ごとに決まった並びを作る擬似乱数（Math.random の列を消費しない）
export function seededRandom(seedText) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
  // キャンバスの読み返し（GPU→CPU）は重いので、全体を1回だけ読んで窓ごとに切り出す
  let all = null;
  for (const [x, y, w, h] of glassRects) {
    const rx = Math.round(x), ry = Math.round(y), rw = Math.round(w), rh = Math.round(h);
    if (rw < 4 || rh < 3 || rx < 0 || ry < 0 || rx + rw > canvas.width || ry + rh > canvas.height) continue;
    if (!all) all = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const img = cropImage(ctx, all, rx, ry, rw, rh);
    const lit = luminance(img) > litThreshold;
    items.push({ rx, ry, rw, rh, lit, litImage: lit ? img : null, darkImage: lit ? null : img });
  }
  const litCount = items.filter(it => it.lit).length;
  if (!litCount || litCount === items.length) return;
  const p = litCount / items.length;
  windowSets.push({ tex, ctx, items, onChance: Math.min(1, p / (1 - p)) });
}

// ImageData（キャンバス全体）から矩形を切り出す
function cropImage(ctx, all, rx, ry, rw, rh) {
  const img = ctx.createImageData(rw, rh);
  const stride = all.width * 4, row = rw * 4;
  for (let y = 0; y < rh; y++) {
    const from = (ry + y) * stride + rx * 4;
    img.data.set(all.data.subarray(from, from + row), y * row);
  }
  return img;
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

// 捨てた街の窓テクスチャを、窓の明かりの点け消しから外す
export function releaseWindowLife(tex) {
  for (let i = windowSets.length - 1; i >= 0; i--) if (windowSets[i].tex === tex) windowSets.splice(i, 1);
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
