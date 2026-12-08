// =========================================================================
// 運転席（コックピット）視点：右ハンドル80sスポーツセダンの車内
//  - フロントガラス（ピラー・ルーフ・ダッシュで縁取り、上端のシェードバンド、雨粒）
//  - ルームミラー（後方カメラのレンダーターゲットを左右反転表示）
//  - 80s デジタル・メータークラスター（棒グラフのタコ＋大きな速度表示＋ギア・時計・ODO）
//  - ステアリング（車線変更・カーブに合わせて回転）
//  - センターコンソールのカーオーディオ VFD（周波数・局名・スペアナ・時計）
//
// 車内パーツはすべてカメラの子として配置し、画面の縦横比から求めた
// NDC（正規化デバイス座標）でレイアウトするため、PCの横長・スマホの縦長の
// どちらでも各パーツが画面内に収まる。
// =========================================================================

import * as THREE from 'three';
import { CONFIG, BAND_CONFIG, isMobileDevice } from './config.js';
import { state } from './state.js';
import { scene, camera, renderer, mobileRendererEnabled, getRenderQualityMode } from './graphics.js';
import { radioState } from './radio.js';

const COCKPIT_LAYER = 1;
export const COCKPIT_EYE = { offsetX: 0.42, height: 1.05 };

// 横長（PC）と縦長（スマホ）の視野角。縦長は上下にダッシュと窓を両立させるため広め
function cockpitFov(aspect) {
  if (aspect >= 1.0) return 62;
  const t = Math.max(0, Math.min(1, (1.0 - aspect) / 0.55));
  return 66 + t * 16;
}

// -------------------------------------------------------------------------
// 共有マテリアル（霧・曲率シェーダーの影響を受けない車内用）
// -------------------------------------------------------------------------
const mat = {
  trim: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
  leather: new THREE.MeshStandardMaterial({ color: 0x3a3447, emissive: 0x16111f, roughness: 0.5, metalness: 0.12, fog: false }),
  leatherStitch: new THREE.MeshStandardMaterial({ color: 0x4d4460, emissive: 0x1a1426, roughness: 0.42, metalness: 0.12, fog: false }),
  housing: new THREE.MeshBasicMaterial({ color: 0x15131d, fog: false }),
  housingRim: new THREE.MeshBasicMaterial({ color: 0x3a3650, fog: false }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xb9c3d6, roughness: 0.22, metalness: 0.9, fog: false }),
  darkPlastic: new THREE.MeshStandardMaterial({ color: 0x0c0b12, roughness: 0.7, metalness: 0.15, fog: false }),
  emblem: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4fc6).multiplyScalar(1.6), toneMapped: false, fog: false })
};

// -------------------------------------------------------------------------
// キャンバステクスチャ（メーター / オーディオ / ガラス）
// -------------------------------------------------------------------------
const TEX_SCALE = mobileRendererEnabled ? 1 : (isMobileDevice ? 0.5 : 1.0);

function makeCanvasTex(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * TEX_SCALE);
  c.height = Math.round(h * TEX_SCALE);
  const ctx = c.getContext('2d');
  ctx.scale(TEX_SCALE, TEX_SCALE);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return { c, ctx, tex, w, h };
}

// 古いSafari向け roundRect フォールバック
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
}

const cluster = makeCanvasTex(1024, 400);
const audio = makeCanvasTex(640, 220);

// フロントガラス：上端のブルーグリーンのシェードバンド＋微かな拭き跡と埃
const glass = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(30, 110, 140, 0.62)');
  g.addColorStop(0.16, 'rgba(30, 90, 130, 0.28)');
  g.addColorStop(0.26, 'rgba(20, 40, 70, 0.02)');
  g.addColorStop(1, 'rgba(10, 10, 20, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // 埃
  ctx.fillStyle = 'rgba(220, 230, 255, 0.05)';
  for (let i = 0; i < 160; i++) ctx.fillRect(Math.random() * 256, 60 + Math.random() * 196, 1, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();

// 雨粒レイヤー（Rainムード時のみ表示）
const rainTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const r = 1 + Math.random() * 3.2;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(0.6, 'rgba(170, 200, 255, 0.18)');
    g.addColorStop(1, 'rgba(120, 150, 220, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (1 + Math.random() * 0.5), 0, 0, Math.PI * 2);
    ctx.fill();
    if (Math.random() < 0.18) {
      // 流れ落ちる雫の筋
      ctx.strokeStyle = 'rgba(200, 220, 255, 0.10)';
      ctx.lineWidth = r * 0.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 6, y + 10 + Math.random() * 30); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
})();

const glassMat = new THREE.MeshBasicMaterial({ map: glass, transparent: true, depthWrite: false, fog: false });
const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, depthWrite: false, fog: false, opacity: 0 });
const clusterMat = new THREE.MeshBasicMaterial({ map: cluster.tex, fog: false, toneMapped: false });
const audioMat = new THREE.MeshBasicMaterial({ map: audio.tex, fog: false, toneMapped: false });

// -------------------------------------------------------------------------
// ルームミラー（後方レンダーターゲット）
// -------------------------------------------------------------------------
const MIRROR_ASPECT = 3.4;
const mirrorRT = new THREE.WebGLRenderTarget(
  isMobileDevice ? 272 : 544,
  isMobileDevice ? 80 : 160,
  { type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true }
);
// 鏡なので左右反転
mirrorRT.texture.wrapS = THREE.RepeatWrapping;
mirrorRT.texture.repeat.x = -1;
mirrorRT.texture.offset.x = 1;
const mirrorCam = new THREE.PerspectiveCamera(15, MIRROR_ASPECT, 0.5, 400);
mirrorCam.layers.set(0);
const mirrorMat = new THREE.MeshBasicMaterial({ map: mirrorRT.texture, fog: false });
let mirrorFrame = 0;
let mirrorQuality = null;

// -------------------------------------------------------------------------
// NDC レイアウトユーティリティ
// -------------------------------------------------------------------------
let tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
let aspect = camera.aspect;
const ndc = (x, y, d) => new THREE.Vector3(x * d * tanH * aspect, y * d * tanH, -d);
const halfH = (d) => d * tanH;
const halfW = (d) => d * tanH * aspect;

// NDC座標の多角形 → カメラ空間の平面（上下グラデーションの頂点カラー）
function ndcShape(points, d, topHex, bottomHex) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * halfW(d), y * halfH(d))));
  const geo = new THREE.ShapeGeometry(shape);
  geo.translate(0, 0, -d);
  const pos = geo.attributes.position;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) { minY = Math.min(minY, pos.getY(i)); maxY = Math.max(maxY, pos.getY(i)); }
  const top = new THREE.Color(topHex), bottom = new THREE.Color(bottomHex), tmp = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - minY) / Math.max(1e-6, maxY - minY);
    tmp.copy(bottom).lerp(top, t);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geo, mat.trim);
}

// 緩い弧を描く上辺の点列
function arcEdge(x0, x1, yEdge, bulge, segs = 16) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push([x0 + (x1 - x0) * t, yEdge + Math.sin(t * Math.PI) * bulge]);
  }
  return pts;
}

// NDC の横帯（左→右の色の段、加算合成の光）。ダッシュのアンビエントライン用
function ndcGlowStrip(x0, x1, yTop, yBottom, d, stops, alphaTop = 1, alphaBottom = 1) {
  const segs = stops.length - 1;
  const geo = new THREE.PlaneGeometry(1, 1, segs, 1);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5, top = pos.getY(i) > 0;
    pos.setXYZ(i, (x0 + (x1 - x0) * u) * halfW(d), (top ? yTop : yBottom) * halfH(d), -d);
    c.set(stops[Math.round(u * segs)]).multiplyScalar(top ? alphaTop : alphaBottom);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geo, mat.glow);
}

// 角丸の板（カメラ空間、z は呼び出し側で）
function roundedPlate(w, h, r, material) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.Mesh(new THREE.ShapeGeometry(s, 6), material);
}

// -------------------------------------------------------------------------
// リグ構築
// -------------------------------------------------------------------------
export const cockpitRig = new THREE.Group();
cockpitRig.name = 'cockpitRig';
cockpitRig.visible = false;
let wheelSpin = null; // ステアリング回転用グループ
let rainLayer = null;
let builtKey = '';

function layoutFor(a) {
  if (a >= 1.0) {
    return {
      dashTop: -0.36, dashBulge: 0.05,
      roofBottom: 0.9,
      pillarR: [[0.86, -0.36], [1.02, -0.36], [1.02, 1.02], [0.6, 1.02], [0.66, 0.9]],
      pillarL: [[-1.02, -0.36], [-0.92, -0.36], [-0.7, 0.9], [-0.72, 1.02], [-1.02, 1.02]],
      cluster: { x: 0.34, y: -0.57, w: 0.46 },
      hoodLift: 0.12,
      wheel: { x: 0.34, y: -1.27, r: 0.46 },
      audio: { x: -0.27, y: -0.55, w: 0.3 },
      mirror: { x: -0.1, y: 0.56, w: 0.32 }
    };
  }
  // 縦長スマホ：窓を上半分、ダッシュ・メーター・ハンドルを下半分に縦積み
  // 縦長は横幅が貴重なので左右ピラーは描かず、ダッシュを下げて窓の割合を広げる。
  // 画面下は HUD のドック（カーステレオ）が覆うので、車内のオーディオは置かない
  return {
    dashTop: -0.42, dashBulge: 0.02,
    roofBottom: 0.95,
    pillarR: null,
    pillarL: null,
    cluster: { x: 0.1, y: -0.6, w: 1.1 },
    hoodLift: 0.06,
    wheel: { x: 0.34, y: -1.02, r: 0.3, rw: 0.62 },
    audio: null,
    mirror: { x: -0.14, y: 0.72, w: 0.5 }
  };
}

function disposeRig() {
  cockpitRig.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  cockpitRig.clear();
}

function buildRig() {
  disposeRig();
  const L = layoutFor(aspect);

  // 1. フロントガラス（ピラー間を覆う薄いガラス層＋雨粒層）
  const glassGeo = new THREE.PlaneGeometry(halfW(1.4) * 2, halfH(1.4) * 2 * ((1 - L.dashTop) / 2), 1, 1);
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.set(0, halfH(1.4) * ((1 + L.dashTop) / 2), -1.4);
  rainLayer = new THREE.Mesh(glassGeo.clone(), rainMat);
  rainLayer.position.copy(glassMesh.position);
  rainLayer.position.z += 0.01;
  cockpitRig.add(glassMesh, rainLayer);

  // 2. ルーフライニング＋サンバイザー
  const roof = ndcShape([[-1.05, L.roofBottom], ...arcEdge(-1.05, 1.05, L.roofBottom, -0.02).slice(1), [1.05, 1.05], [-1.05, 1.05]], 0.7, 0x1b1826, 0x2a2536);
  const visor = ndcShape([[0.12, L.roofBottom + 0.005], [0.66, L.roofBottom + 0.005], [0.63, L.roofBottom - 0.05], [0.15, L.roofBottom - 0.05]], 0.68, 0x2e293b, 0x1c1926);
  cockpitRig.add(roof, visor);

  // 3. Aピラー（運転席側の右ピラーは近く太く、助手席側は細く遠く）
  if (L.pillarR) cockpitRig.add(ndcShape(L.pillarR, 0.66, 0x1d1a28, 0x0d0c14));
  if (L.pillarL) cockpitRig.add(ndcShape(L.pillarL, 0.72, 0x1d1a28, 0x0d0c14));

  // 4. ダッシュボード上面（ガラスに接する奥側の明るい面）とダッシュ前面
  const dashTopEdge = arcEdge(-1.05, 1.05, L.dashTop, L.dashBulge);
  const dashUpper = ndcShape(
    [...dashTopEdge, [1.05, L.dashTop - 0.1], [-1.05, L.dashTop - 0.1]],
    0.8, 0x2a2637, 0x15131d
  );
  const dashFace = ndcShape([[-1.05, L.dashTop - 0.1], [1.05, L.dashTop - 0.1], [1.05, -1.05], [-1.05, -1.05]], 0.78, 0x14121b, 0x07060b);
  // ダッシュ上面とダッシュ前面の境のアンビエントライン（シアン→マゼンタ）と、上へにじむ光
  const lineY = L.dashTop - 0.1;
  const ambient = ['#1a6f8a', '#38e8ff', '#7a6cff', '#ff71ce', '#ff71ce', '#7a6cff', '#38e8ff', '#1a6f8a'];
  const dashLine = ndcGlowStrip(-1.05, 1.05, lineY + 0.004, lineY - 0.006, 0.779, ambient, 0.95, 0.95);
  const dashHalo = ndcGlowStrip(-1.05, 1.05, lineY + 0.05, lineY + 0.004, 0.7795, ambient, 0, 0.22);
  cockpitRig.add(dashUpper, dashFace, dashLine, dashHalo);

  // 5. メーターフード（クラスター上の庇）
  const c = L.cluster;
  const hw = c.w / 2;
  const hoodTop = c.y + L.hoodLift + 0.1;
  const hood = ndcShape(
    [[c.x - hw - 0.06, c.y - 0.06], ...arcEdge(c.x - hw - 0.04, c.x + hw + 0.04, hoodTop - 0.03, 0.03), [c.x + hw + 0.06, c.y - 0.06]],
    0.66, 0x24203a, 0x0b0a11
  );
  // フードの縁の細い光
  const hoodRim = ndcGlowStrip(c.x - hw - 0.02, c.x + hw + 0.02, hoodTop + 0.004, hoodTop - 0.004, 0.659,
    ['#000000', '#ff71ce', '#38e8ff', '#ff71ce', '#000000'], 0.7, 0.7);
  cockpitRig.add(hood, hoodRim);

  // 6. メータークラスター（キャンバス）
  const cd = 0.64;
  const cw = c.w * halfW(cd);
  const ch = cw * (cluster.h / cluster.w);
  const clusterMesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), clusterMat);
  const cp = ndc(c.x, c.y, cd);
  clusterMesh.position.copy(cp);
  clusterMesh.position.y += ch * 0.05;
  cockpitRig.add(clusterMesh);

  // 7. センターコンソール＋オーディオ VFD（縦長では置かない）
  if (L.audio) buildAudio(L.audio);

  // 8. ルームミラー
  buildMirror(L.mirror);

  // 9. ステアリング
  buildWheel(L.wheel);

  cockpitRig.traverse((o) => { o.layers.set(COCKPIT_LAYER); o.frustumCulled = false; });
  // 透明ガラスは最後に描画
  glassMesh.renderOrder = 10;
  rainLayer.renderOrder = 11;
}

function buildAudio(a) {
  const ad = 0.7;
  const aw = a.w * halfW(ad);
  const ah = aw * (audio.h / audio.w);
  const ap = ndc(a.x, a.y, ad);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(aw * 1.12, ah * 1.5, 0.02), mat.darkPlastic);
  bezel.position.set(ap.x, ap.y - ah * 0.12, ap.z - 0.012);
  const audioMesh = new THREE.Mesh(new THREE.PlaneGeometry(aw, ah), audioMat);
  audioMesh.position.copy(ap);
  // ノブ（左右のボリューム／チューニング）
  const knobGeo = new THREE.CylinderGeometry(ah * 0.12, ah * 0.12, 0.02, 20);
  for (const sx of [-1, 1]) {
    const knob = new THREE.Mesh(knobGeo, mat.chrome);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(ap.x + sx * aw * 0.38, ap.y - ah * 0.66, ap.z + 0.005);
    cockpitRig.add(knob);
  }
  // プリセットボタン列
  const btnGeo = new THREE.BoxGeometry(aw * 0.085, ah * 0.11, 0.01);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(btnGeo, mat.leatherStitch);
    b.position.set(ap.x + (i - 2.5) * aw * 0.1, ap.y - ah * 0.66, ap.z + 0.004);
    cockpitRig.add(b);
  }
  cockpitRig.add(bezel, audioMesh);
}

function buildMirror(m) {
  const md = 0.6;
  const mw = m.w * halfW(md);
  const mh = mw / MIRROR_ASPECT;
  const mp = ndc(m.x, m.y, md);
  // 角丸のハウジング（縁だけ明るく）に、少し内側へ鏡面
  const rim = roundedPlate(mw * 1.07, mh * 1.22, mh * 0.32, mat.housingRim);
  rim.position.set(mp.x, mp.y, mp.z - 0.004);
  const housing = roundedPlate(mw * 1.05, mh * 1.17, mh * 0.3, mat.housing);
  housing.position.set(mp.x, mp.y, mp.z - 0.002);
  const mirror = roundedPlate(mw, mh, mh * 0.22, mirrorMat);
  // 角丸の形に合わせて UV を 0〜1 に
  const uv = mirror.geometry.attributes.uv, mpos = mirror.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, mpos.getX(i) / mw + 0.5, mpos.getY(i) / mh + 0.5);
  mirror.position.copy(mp);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(mh * 0.12, (halfH(md) * 1.05) - mp.y, 0.015), mat.darkPlastic);
  stem.position.set(mp.x, (mp.y + halfH(md) * 1.05) / 2, mp.z - 0.03);
  cockpitRig.add(stem, rim, housing, mirror);
}

// ステアリング（3本スポーク・革巻きリム・センターパッドのエンブレム）
function buildWheel(w) {
  const wd = 0.52;
  const R = Math.min(w.r * halfH(wd), (w.rw || 0.9) * halfW(wd));
  const wheelRoot = new THREE.Group();
  wheelRoot.position.copy(ndc(w.x, w.y, wd));
  wheelRoot.rotation.x = -0.32;
  wheelSpin = new THREE.Group();
  wheelRoot.add(wheelSpin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.085, 14, 64), mat.leather);
  wheelSpin.add(rim);
  // 10時10分のグリップ部ステッチ
  for (const ang of [Math.PI * 0.78, Math.PI * 0.22]) {
    const grip = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.092, 10, 16, 0.5), mat.leatherStitch);
    grip.rotation.z = ang - 0.25;
    wheelSpin.add(grip);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.3, R * 0.34, R * 0.16, 24), mat.leather);
  hub.rotation.x = Math.PI / 2;
  wheelSpin.add(hub);
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(R * 0.085, 24), mat.emblem);
  emblem.position.z = R * 0.085;
  wheelSpin.add(emblem);
  const spokeGeo = new THREE.BoxGeometry(R * 0.72, R * 0.13, R * 0.05);
  for (const ang of [0, Math.PI, -Math.PI / 2]) {
    const spoke = new THREE.Mesh(spokeGeo, mat.leather);
    spoke.position.set(Math.cos(ang) * R * 0.5, Math.sin(ang) * R * 0.5, 0);
    spoke.rotation.z = ang;
    wheelSpin.add(spoke);
  }
  // ステアリングコラム
  const column = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.16, R * 0.2, R * 1.6, 16), mat.darkPlastic);
  column.rotation.x = Math.PI / 2;
  column.position.z = -R * 0.85;
  wheelRoot.add(column);
  cockpitRig.add(wheelRoot);
}

// -------------------------------------------------------------------------
// メーター描画（80s デジアナ・クラスター）
// -------------------------------------------------------------------------
const GEARS = [0, 22, 45, 72, 105, 140, 999];
function engineRpm(kmh) {
  let g = 0;
  while (g < GEARS.length - 2 && kmh > GEARS[g + 1]) g++;
  const lo = GEARS[g], hi = Math.min(GEARS[g + 1], 200);
  const t = Math.max(0, Math.min(1, (kmh - lo) / Math.max(1, hi - lo)));
  return { rpm: kmh < 1 ? 850 : 1700 + t * 3900, gear: g + 1 };
}

// 80s のデジタルダッシュ：上に棒グラフのタコ、中央に大きな速度、左にギア、右に時計・ODO
const TACH_SEGS = 34;
const TACH_MAX = 8000, TACH_RED = 6500;
function tachColor(t, on) {
  if (!on) return 'rgba(120, 140, 200, 0.10)';
  if (t >= TACH_RED / TACH_MAX) return '#ff3d6e';
  if (t >= 0.62) return '#ffcf6e';
  return '#38e8ff';
}

let odometer = 18942.0;
function drawCluster(kmh, rpm, gear) {
  const { ctx, w, h } = cluster;
  ctx.clearRect(0, 0, w, h);
  // 黒いスモークのパネル＋細い縁の光
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0a0916');
  bg.addColorStop(1, '#030308');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(6, 6, w - 12, h - 12, 40); ctx.fill();
  ctx.strokeStyle = 'rgba(56, 232, 255, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // タコ（左→右に背が伸びる棒）
  const tx0 = 64, tx1 = w - 64, tyBase = 128;
  const segW = (tx1 - tx0) / TACH_SEGS;
  const lit = rpm / TACH_MAX;
  for (let i = 0; i < TACH_SEGS; i++) {
    const t = (i + 0.5) / TACH_SEGS;
    const hh = 16 + Math.pow(t, 1.25) * 62;
    ctx.fillStyle = tachColor(t, t <= lit);
    ctx.fillRect(tx0 + i * segW + 2, tyBase - hh, segW - 5, hh);
  }
  ctx.font = '700 20px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let k = 0; k <= 8; k++) {
    ctx.fillStyle = k * 1000 >= TACH_RED ? '#ff6d8f' : 'rgba(200, 225, 255, 0.6)';
    ctx.fillText(String(k), tx0 + (tx1 - tx0) * (k / 8), tyBase + 8);
  }
  ctx.textAlign = 'left';
  ctx.font = '600 15px "Orbitron", sans-serif';
  ctx.fillStyle = 'rgba(200, 225, 255, 0.45)';
  ctx.fillText('x1000 r/min', tx0, 18);

  // 中央：速度（消灯セグメントのゴースト＋発光）
  const cx = w / 2 + 40, baseY = 330;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '900 168px "Orbitron", monospace';
  ctx.fillStyle = 'rgba(56, 232, 255, 0.07)';
  ctx.fillText('888', cx + 60, baseY);
  ctx.save();
  ctx.shadowColor = '#38e8ff';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#9ff6ff';
  ctx.fillText(String(Math.round(kmh)), cx + 60, baseY);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.font = '800 30px "Orbitron", sans-serif';
  ctx.fillStyle = '#38e8ff';
  ctx.fillText('km/h', cx + 74, baseY);

  // 左：ギア
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 207, 110, 0.12)';
  ctx.beginPath(); ctx.roundRect(70, 186, 130, 150, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 207, 110, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = '900 100px "Orbitron", sans-serif';
  ctx.fillStyle = '#ffcf6e';
  ctx.fillText(String(gear), 135, 306);
  ctx.font = '700 17px "Orbitron", sans-serif';
  ctx.fillStyle = 'rgba(255, 207, 110, 0.75)';
  ctx.fillText('GEAR', 135, 210);

  // 右：時計・ODO
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  ctx.textAlign = 'right';
  ctx.font = '800 50px "Orbitron", monospace';
  ctx.fillStyle = '#ff9fdc';
  ctx.fillText(`${hh}:${mm}`, w - 70, 236);
  ctx.font = '700 22px "Orbitron", monospace';
  ctx.fillStyle = 'rgba(200, 225, 255, 0.7)';
  ctx.fillText(`ODO ${odometer.toFixed(1).padStart(8, '0')}`, w - 70, 276);
  // 燃料・水温
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i < 6 ? '#38e8ff' : 'rgba(56, 232, 255, 0.15)';
    ctx.fillRect(w - 270 + i * 26, 304, 20, 12);
    ctx.fillStyle = i < 4 ? '#ffcf6e' : 'rgba(255, 207, 110, 0.15)';
    ctx.fillRect(w - 270 + i * 26, 324, 20, 12);
  }
  ctx.font = '700 13px "Orbitron", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(200, 225, 255, 0.55)';
  ctx.fillText('F', w - 64, 316);
  ctx.fillText('T', w - 64, 336);
  // ヘッドライト点灯ランプ
  ctx.fillStyle = '#39f5a8';
  ctx.font = '800 22px "Orbitron", sans-serif';
  ctx.fillText('◐ LIGHT', 70, 372);
  cluster.tex.needsUpdate = true;
}

// -------------------------------------------------------------------------
// オーディオ VFD 描画
// -------------------------------------------------------------------------
let marquee = 0;
function drawAudio(eqLevels) {
  const { ctx, w, h } = audio;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#06070f');
  bg.addColorStop(1, '#020205');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(108, 255, 224, 0.3)';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  const band = BAND_CONFIG[state.radioBand] || BAND_CONFIG.citypop;
  const freq = (band.freqBase + (radioState.index % 15) * 0.2).toFixed(1);
  const st = radioState.stations[radioState.index];
  const on = state.isRadioOn;
  const vfd = '#6cffe0';
  const dim = 'rgba(108, 255, 224, 0.09)';

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = '800 22px "Orbitron", sans-serif';
  ctx.fillStyle = on ? '#ffcf6e' : dim;
  ctx.fillText('FM', 24, 50);
  ctx.fillStyle = on && state.isRadioPlaying ? '#ff71ce' : dim;
  ctx.fillText('ST', 24, 82);

  ctx.font = '900 84px "Orbitron", monospace';
  ctx.fillStyle = dim;
  ctx.fillText('88.8', 80, 98);
  if (on) {
    ctx.save();
    ctx.shadowColor = vfd;
    ctx.shadowBlur = 16;
    ctx.fillStyle = vfd;
    ctx.fillText(freq.padStart(4, ' '), 80, 98);
    ctx.restore();
  }
  ctx.font = '700 20px "Orbitron", sans-serif';
  ctx.fillStyle = on ? 'rgba(108, 255, 224, 0.7)' : dim;
  ctx.fillText('MHz', 330, 98);

  // 時計
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  ctx.textAlign = 'right';
  ctx.font = '800 32px "Orbitron", monospace';
  ctx.fillStyle = '#ffcf6e';
  ctx.fillText(`${hh}${now.getSeconds() % 2 ? ':' : ' '}${mm}`, w - 24, 50);

  // スペクトラムアナライザー
  const bars = 12;
  const bx = w - 24 - bars * 15, by = 108;
  for (let i = 0; i < bars; i++) {
    const v = on ? eqLevels[i % eqLevels.length] : 0;
    const segs = Math.round(v * 6);
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = s < segs ? (s > 3 ? '#ff71ce' : vfd) : dim;
      ctx.fillRect(bx + i * 15, by - s * 9, 11, 6);
    }
  }

  // 局名（長い場合はスクロール）
  ctx.textAlign = 'left';
  ctx.font = '700 30px "Noto Sans JP", "Orbitron", sans-serif';
  const name = on ? (st ? st.name : `${band.label} SEEK...`) : 'RADIO OFF';
  const label = on ? `${band.label}  ${name}` : name;
  const tw = ctx.measureText(label).width;
  const boxW = w - 48;
  ctx.save();
  ctx.beginPath(); ctx.rect(24, 136, boxW, 60); ctx.clip();
  ctx.fillStyle = on ? '#effffb' : 'rgba(200, 220, 255, 0.35)';
  const x = tw > boxW ? 24 - (marquee % (tw + 60)) : 24;
  ctx.fillText(label, x, 182);
  if (tw > boxW) ctx.fillText(label, x + tw + 60, 182);
  ctx.restore();

  audio.tex.needsUpdate = true;
}

// -------------------------------------------------------------------------
// 公開 API
// -------------------------------------------------------------------------
let initialized = false;
export function initCockpit() {
  if (initialized) return;
  initialized = true;
  camera.layers.enable(COCKPIT_LAYER);
  camera.add(cockpitRig);
  scene.add(camera);
}

export function isCockpit() {
  return state.cameraMode === 'cockpit';
}

let displaySpeed = 60;
let lastClusterDraw = -1, lastClusterSpeed = -1;
let lastAudioDraw = -1;
let steer = 0;
let prevCarX = null;
const eqLevels = new Float32Array(14);

// カメラ（運転席の目線）配置
export function placeCockpitCamera(dt, elapsed, playerZ, aheadCurveShift, aheadSlopeShift) {
  const eyeX = state.carX + COCKPIT_EYE.offsetX;
  // 路面の微振動（速度に比例する極小のヘッドバブ）
  const actualKmh = state.actualSpeedMps === null ? state.speedKmh
    : state.actualSpeedMps / CONFIG.WORLD_SPEED_PER_KMH;
  const bob = Math.sin(elapsed * 13.0) * 0.0025 * (actualKmh / 100);
  camera.position.set(eyeX, COCKPIT_EYE.height + bob, playerZ);
  camera.lookAt(eyeX + aheadCurveShift * 0.9, COCKPIT_EYE.height - 0.05 + aheadSlopeShift, playerZ - 60);
  camera.rotation.z += state.carRoll * 0.18;
}

export function updateCockpit(dt, elapsed, dz, playerZ) {
  const active = isCockpit();
  cockpitRig.visible = active;
  if (!active) return;

  // 視野角・縦横比が変わったらレイアウトを再構築
  const a = window.innerWidth / window.innerHeight;
  const fov = cockpitFov(a);
  if (Math.abs(camera.fov - fov) > 0.01 || Math.abs(camera.aspect - a) > 1e-4) {
    camera.fov = fov;
    camera.aspect = a;
    camera.updateProjectionMatrix();
  }
  const key = `${camera.fov.toFixed(2)}_${camera.aspect.toFixed(4)}`;
  if (key !== builtKey) {
    tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    aspect = camera.aspect;
    buildRig();
    builtKey = key;
    lastClusterSpeed = -1;
  }

  // ステアリング：車線変更の横移動＋コースのカーブに追従（右ハンドルなので右回り＝負のZ回転）
  const lateralVel = prevCarX === null ? 0 : (state.carX - prevCarX) / Math.max(1e-4, dt);
  prevCarX = state.carX;
  const targetSteer = lateralVel * 0.09 + state.courseCurveX * 900;
  steer += (THREE.MathUtils.clamp(targetSteer, -1.4, 1.4) - steer) * Math.min(1, dt * 5);
  if (wheelSpin) wheelSpin.rotation.z = -steer;

  // 雨粒（Rainムード時のみ、ゆっくり流れ落ちる）
  rainMat.opacity += ((state.mood === 'rain' ? 0.85 : 0) - rainMat.opacity) * Math.min(1, dt * 2);
  rainTex.offset.y = (rainTex.offset.y + dt * 0.012) % 1;

  // メーター
  const actualKmh = state.actualSpeedMps === null ? state.speedKmh
    : state.actualSpeedMps / CONFIG.WORLD_SPEED_PER_KMH;
  displaySpeed += (actualKmh - displaySpeed) * Math.min(1, dt * 3.2);
  const shown = displaySpeed;
  odometer += dz / 1000;
  if ((Math.abs(shown - lastClusterSpeed) > 0.4 && (!mobileRendererEnabled || elapsed - lastClusterDraw >= 0.1)) || elapsed - lastClusterDraw > 0.5) {
    const { rpm, gear } = engineRpm(shown);
    drawCluster(shown, rpm + Math.sin(elapsed * 9) * 25, gear);
    lastClusterSpeed = shown;
    lastClusterDraw = elapsed;
  }

  // オーディオ（再生中は約15fpsでスペアナ更新）
  if (elapsed - lastAudioDraw > (state.isRadioPlaying ? 0.066 : 0.5)) {
    const fd = radioState.freqData;
    for (let i = 0; i < eqLevels.length; i++) {
      let v;
      if (state.isRadioPlaying && radioState.corsConnected && fd) v = fd[i * 3 + 1] / 255;
      else if (state.isRadioPlaying) v = 0.25 + 0.6 * Math.abs(Math.sin(elapsed * (4.1 + i * 0.9) + i * 1.7));
      else v = 0;
      eqLevels[i] = Math.max(eqLevels[i] * 0.72, v);
    }
    marquee += (elapsed - Math.max(0, lastAudioDraw)) * 60;
    drawAudio(eqLevels);
    lastAudioDraw = elapsed;
  }
}

// ルームミラーの後方レンダリング（メイン描画の直前に呼ぶ）
export function renderCockpitMirror(playerZ) {
  if (!isCockpit()) return;
  mirrorFrame++;
  const quality = getRenderQualityMode();
  if (mobileRendererEnabled && quality !== mirrorQuality) {
    const height = quality === 'high' ? 160 : quality === 'light' ? 80 : 120;
    mirrorRT.setSize(height * MIRROR_ASPECT, height);
    mirrorQuality = quality;
  }
  const every = mobileRendererEnabled ? (quality === 'light' ? 4 : quality === 'high' ? 2 : 3) : (isMobileDevice ? 3 : 2);
  if (mirrorFrame % every !== 0) return;
  mirrorCam.position.set(state.carX, COCKPIT_EYE.height + 0.15, playerZ + 0.6);
  mirrorCam.lookAt(state.carX - 0.2, COCKPIT_EYE.height - 1.6, playerZ + 60);
  const prevTarget = renderer.getRenderTarget();
  const prevVisible = cockpitRig.visible;
  cockpitRig.visible = false;
  renderer.setRenderTarget(mirrorRT);
  if (!renderer.autoClear) renderer.clear();
  renderer.render(scene, mirrorCam);
  renderer.setRenderTarget(prevTarget);
  cockpitRig.visible = prevVisible;
}

// コックピットから他の視点へ戻すときに通常の画角へ復元
export function leaveCockpit(defaultFov) {
  if (camera.fov !== defaultFov) {
    camera.fov = defaultFov;
    camera.updateProjectionMatrix();
  }
}
