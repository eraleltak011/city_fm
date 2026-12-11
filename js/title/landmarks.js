// スタート画面の景色：街ごとのランドマーク。選んだエリアのものだけが浮かび上がり、ほかは薄れて消える。
// 置き場所は道路の右手の海（観覧車と吊り橋のあたり）。左は大きなタイトル文字に隠れるので置かない。
// 縦長画面でも入るように、正面から右へ 31° 以内に収める（scene.js の onResize がカメラを右へ振る）。
//   お台場：電波塔・観覧車・吊り橋（scene.js が作って odaiba に入れる）＋球体展望台の放送局ビル
//   新宿　：双塔の都庁・繭の形の高層ビル
//   熱海　：岬の丘・丘の上の城・ロープウェイ・防波堤灯台・斜面のホテルの灯
//   札幌　：デジタル時計のテレビ塔・時計台・白いイルミネーション
// 消え方は材質ごとに：ShaderMaterial は uFade を掛け、それ以外は opacity を下げる。
// ループ内では new しない（時計の文字だけ1分に1回描き直す）。
// 動かない部品は組ごとに材質で1つへ結合する（mergeByMaterial）。隠れている街の分も、
// タイトルが出る前に prewarmTitleLandmarks で1回描いてシェーダーと GPU への転送を済ませる。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const AREA_IDS = ['odaiba', 'shinjuku', 'atami', 'sapporo'];

const FADE_GLSL = /* glsl */`uniform float uFade;\n`;

// ---- 材質 ----

// 窓のある外壁（ワールド座標の格子で窓を並べる）
function facadeMat(u, o = {}) {
  const cell = o.cell || [2.6, 3.4];
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: u.uTime, uFog: u.uFog, uGlow: u.uGlow, uFade: { value: 1 },
      uLitRate: { value: o.lit ?? 0.5 }, uWarmRate: { value: o.warm ?? 0.4 },
      uBase: { value: new THREE.Color(...(o.base || [0.025, 0.022, 0.05])) },
      uCell: { value: new THREE.Vector2(cell[0], cell[1]) },
      uRibs: { value: o.ribs ?? 0 }, uOrigin: { value: new THREE.Vector3() },
    },
    transparent: true, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec3 vL;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vL = position;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      ${FADE_GLSL}
      uniform float uTime; uniform float uLitRate; uniform float uWarmRate; uniform float uRibs;
      uniform vec3 uFog; uniform vec3 uGlow; uniform vec3 uBase; uniform vec2 uCell;
      varying vec3 vW; varying vec3 vN; varying vec3 vL;
      float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      void main(){
        vec3 n = normalize(vN);
        float roof = step(0.6, n.y);
        float side = step(abs(n.z), abs(n.x));
        float u = mix(vW.x, vW.z, side);
        // 丸い面（繭のビル）は角度で窓を並べる
        if (uRibs > 0.5) u = atan(vL.z, vL.x) * 22.0;
        vec2 g = vec2(u / uCell.x, vW.y / uCell.y);
        vec2 cell = floor(g); vec2 f = fract(g);
        float win = step(0.14, f.x) * step(f.x, 0.86) * step(0.2, f.y) * step(f.y, 0.8);
        float lit = step(1.0 - uLitRate, h21(cell + 17.0));
        lit *= step(0.15, h21(vec2(cell.y, 3.0)));
        vec3 wc = mix(vec3(0.6, 0.8, 1.0), vec3(1.0, 0.7, 0.38), step(1.0 - uWarmRate, h21(cell.yx + 5.0)));
        vec3 base = uBase * (0.75 + 0.5 * side);
        base += uGlow * 0.05 * smoothstep(0.0, 120.0, vW.y) * (1.0 - roof);
        vec3 col = base + wc * win * lit * (0.5 + 0.8 * h21(cell * 1.7)) * 1.15 * (1.0 - roof);
        if (uRibs > 0.5) {
          // 繭のビルの白い斜めの骨組み
          float a = atan(vL.z, vL.x) / 6.2831853;
          float r1 = abs(fract(a * 9.0 + vL.y / 70.0) - 0.5);
          float r2 = abs(fract(a * 9.0 - vL.y / 70.0) - 0.5);
          float rib = smoothstep(0.045, 0.02, min(r1, r2));
          col = mix(col, vec3(0.75, 0.82, 1.0) * (0.55 + 0.45 * smoothstep(0.0, 200.0, vW.y)), rib);
        }
        float dist = length(vW - cameraPosition);
        col = mix(col, uFog * 0.7, smoothstep(500.0, 1700.0, dist) * 0.75);
        gl_FragColor = vec4(col, uFade);
      }`,
  });
}

// 投光器で下から照らした外壁・屋根（単色のベタ塗りをやめる）
// y0〜y1（ワールドの高さ）で下ほど明るく、カメラを向く面ほど明るい。屋根の上面は暗く、軒の裏は照らされる。
// 壁には投光器ごとの光の扇（横に並ぶ明るい弧）を薄く重ねる。
function floodMat(u, rgb, y0, y1, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFog: u.uFog, uGlow: u.uGlow, uSkyHor: u.uSkyHor, uFade: { value: 1 },
      uCol: { value: new THREE.Color(...rgb) }, uY: { value: new THREE.Vector2(y0, y1) },
      uFans: { value: o.fans ?? 1 }, uFanW: { value: o.fanW ?? 7 },
      uWarm: { value: new THREE.Color(...(o.light || [1.0, 0.86, 0.66])) },
      uSnowTop: { value: o.snow ?? 0 },
    },
    transparent: true, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      ${FADE_GLSL}
      uniform vec3 uFog; uniform vec3 uGlow; uniform vec3 uSkyHor; uniform vec3 uCol; uniform vec3 uWarm;
      uniform vec2 uY; uniform float uFans; uniform float uFanW; uniform float uSnowTop;
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float h = clamp((vW.y - uY.x) / max(uY.y - uY.x, 0.001), 0.0, 1.0);
        // 下からの照明：足元が明るく、上へ行くほど落ちる
        float flood = mix(1.15, 0.38, pow(h, 0.8));
        // 足元より下（斜面に埋めた土台など）は投光器が届かず暗い
        flood *= mix(0.3, 1.0, smoothstep(uY.x - 18.0, uY.x + 1.0, vW.y));
        // カメラ側の面は明るく、横の面は暗く
        vec2 nh = normalize(n.xz + 1e-4); vec2 vh = normalize(v.xz + 1e-4);
        float facing = 0.35 + 0.65 * max(dot(nh, vh), 0.0);
        float wall = 1.0 - abs(n.y);
        // 光の扇：壁を横に区切って、下から上へ細くなる弧
        float along = (abs(n.x) > abs(n.z)) ? vW.z : vW.x;
        float fx = fract(along / uFanW) - 0.5;
        float fan = exp(-fx * fx / max(0.02, 0.12 * (1.0 - h)) ) * (1.0 - h);
        vec3 lit = uCol * uWarm * (flood * facing + fan * 0.55 * uFans) * wall;
        // 屋根の上面：空と街明かりを少しだけ受ける暗い面
        vec3 top = uCol * 0.22 + uSkyHor * 0.05 + uGlow * 0.03;
        // 軒の裏：投光器の光が当たる
        vec3 under = uCol * uWarm * 1.1;
        vec3 col = lit + top * smoothstep(0.3, 0.8, n.y) + under * smoothstep(0.3, 0.8, -n.y);
        // 雪：上を向いた面に積もる（縁は少しまだらに）
        float snowy = uSnowTop * smoothstep(0.25, 0.6, n.y + 0.15 * sin(vW.x * 1.7 + vW.z * 2.3));
        col = mix(col, vec3(0.62, 0.68, 0.8) * (0.8 + 0.3 * (1.0 - h)) + uSkyHor * 0.06, snowy);
        float dist = length(vW - cameraPosition);
        col = mix(col, uFog * 0.6, smoothstep(500.0, 1700.0, dist) * 0.7);
        gl_FragColor = vec4(col, uFade);
      }`,
  });
}

// 丘・島：高さで色を変える暗い地面
function groundMat(u, top, snow = 0, trees = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uFog: u.uFog, uSkyHor: u.uSkyHor, uFade: { value: 1 }, uTopY: { value: top }, uSnowAmt: { value: snow }, uTrees: { value: trees } },
    transparent: true, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      ${FADE_GLSL}
      uniform vec3 uFog; uniform vec3 uSkyHor; uniform float uTopY; uniform float uSnowAmt; uniform float uTrees;
      varying vec3 vW; varying vec3 vN;
      float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float t = clamp(vW.y / max(uTopY, 1.0), 0.0, 1.0);
        vec3 c = mix(uFog * 0.12, uFog * 0.3 + uSkyHor * 0.06, t);
        if (uTrees > 0.0) {
          // 木々の茂み：丸い樹冠のまだら・尾根の明るみ・沢の暗がり
          float canopy = vn(vW.xz * 0.16) * 0.6 + vn(vW.xz * 0.45) * 0.4;
          float ridge = smoothstep(0.55, 0.95, vn(vW.xz * 0.025 + 3.0));
          c *= mix(1.0, 0.55 + 0.75 * canopy + 0.35 * ridge, uTrees);
          // 空に近い稜線だけ、夕空の色を少し受ける
          c += uSkyHor * 0.05 * uTrees * smoothstep(0.6, 1.0, t) * canopy;
        }
        float up = clamp(normalize(vN).y, 0.0, 1.0);
        c = mix(c, vec3(0.42, 0.48, 0.62), uSnowAmt * up * 0.8);
        gl_FragColor = vec4(c, uFade);
      }`,
  });
}

// 加算の光点（点滅・またたき）。aSeed で位相、aKind で色
function pointsMat(u, colors, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: u.uTime, uPixelRatio: u.uPixelRatio, uFade: { value: 1 },
      uSize: { value: o.size ?? 6 }, uBlink: { value: o.blink ?? 0 }, uTwinkle: { value: o.twinkle ?? 0.3 },
      uC0: { value: new THREE.Color(...colors[0]) }, uC1: { value: new THREE.Color(...(colors[1] || colors[0])) },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime; uniform float uPixelRatio; uniform float uSize; uniform float uBlink; uniform float uTwinkle;
      uniform vec3 uC0; uniform vec3 uC1;
      varying vec3 vC;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 1.0 - uTwinkle + uTwinkle * (0.5 + 0.5 * sin(uTime * (1.3 + fract(aSeed * 7.0) * 2.0) + aSeed * 40.0));
        float bl = mix(1.0, smoothstep(0.1, 0.9, sin(uTime * 1.7 + aSeed)), uBlink);
        vC = mix(uC0, uC1, step(0.5, fract(aSeed * 3.7))) * tw * bl;
        gl_PointSize = uSize * uPixelRatio * (500.0 / max(-mv.z, 1.0));
      }`,
    fragmentShader: /* glsl */`
      ${FADE_GLSL}
      varying vec3 vC;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC * a, a) * uFade; }`,
  });
}

function makePoints(list, mat) {
  const n = list.length / 3;
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) seed[i] = (i * 0.618034 + 0.13) % 1 * 6.28;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  return p;
}

// 組の直下の Mesh を材質ごとに1つへまとめる（2つ以上ある材質だけ。テクスチャ付き・子持ちは対象外）。
// 位置・法線だけを残し、各 Mesh の行列は頂点へ焼き込む。
function mergeByMaterial(group) {
  const buckets = new Map();
  for (const o of group.children) {
    if (!o.isMesh || o.children.length || Array.isArray(o.material) || o.material.map) continue;
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(o);
  }
  for (const [mat, list] of buckets) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      o.updateMatrix();
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.applyMatrix4(o.matrix);
      group.remove(o);
      o.geometry.dispose();
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    group.add(new THREE.Mesh(merged, mat));
  }
}

const basic = (r, g, b, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false, transparent: true, ...o });
const lineMat = (r, g, b, opacity = 0.9) => new THREE.LineBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity, fog: false });

// 低い島（ランドマークの足元。水面 -7 から道路の高さまで）
function addPad(group, u, x, z, w, d, rotY = 0, snow = 0) {
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 6, d), groundMat(u, 8, snow));
  pad.position.set(x, -4.5, z);
  pad.rotation.y = rotY;
  group.add(pad);
  return pad;
}

// 格子の鉄塔（縦の脚・水平材・X ブレース）
export function latticeVerts(H, base, top, levels, power = 0.75, y0 = 0) {
  const verts = [];
  const halfAt = (y) => base + (top - base) * Math.pow(y / H, power);
  const corner = (y, k) => {
    const s = halfAt(y);
    return [k === 0 || k === 3 ? -s : s, y + y0, k < 2 ? -s : s];
  };
  for (let l = 0; l < levels; l++) {
    const ya = (l / levels) * H;
    const yb = ((l + 1) / levels) * H;
    for (let k = 0; k < 4; k++) {
      const a0 = corner(ya, k); const a1 = corner(yb, k);
      const b0 = corner(ya, (k + 1) % 4); const b1 = corner(yb, (k + 1) % 4);
      verts.push(...a0, ...a1, ...a1, ...b1, ...a0, ...b1, ...b0, ...a1);
    }
  }
  return { verts, halfAt };
}

// ---- お台場：球体展望台の放送局ビル ----
function buildOdaiba(group, u) {
  const root = new THREE.Group();
  root.position.set(352, -2, -700); // 観覧車（正面から右へ 15〜24°）の右に出す
  root.rotation.y = -0.45;
  group.add(root);
  addPad(group, u, 352, -700, 140, 100, -0.45);

  const wall = facadeMat(u, { lit: 0.45, warm: 0.35, cell: [2.4, 3.6] });
  const H = 150;
  for (const [x, h] of [[-27, H], [27, H - 18]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(22, h, 34), wall);
    b.position.set(x, h / 2, 0);
    root.add(b);
  }
  // 2つの棟をつなぐ格子の渡り廊下
  const frame = floodMat(u, [0.17, 0.17, 0.23], -2, 148, { fanW: 11 });
  for (const y of [34, 70, 106]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(34, 7, 30), frame);
    beam.position.set(0, y, 0);
    root.add(beam);
  }
  for (const x of [-8, 8]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(3, 110, 3), frame);
    post.position.set(x, 55, 15);
    root.add(post);
  }
  // 渡り廊下の明かりの帯
  const band = basic(1.6, 1.9, 2.4);
  for (const y of [34, 70, 106]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(32, 0.8, 0.3), band);
    s.position.set(0, y - 1.5, 15.2);
    root.add(s);
  }
  // 球体（チタンのパネル）
  const sphereMat = new THREE.ShaderMaterial({
    uniforms: { uTime: u.uTime, uGlow: u.uGlow, uAccent: u.uAccent, uFade: { value: 1 } },
    transparent: true, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vL; varying vec3 vW;
      void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      ${FADE_GLSL}
      uniform float uTime; uniform vec3 uGlow; uniform vec3 uAccent;
      varying vec3 vN; varying vec3 vL; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 2.0);
        float lat = asin(clamp(vL.y / 18.0, -1.0, 1.0)) * 8.0;
        float lon = atan(vL.z, vL.x) * 8.0;
        float seam = max(smoothstep(0.08, 0.0, abs(fract(lat) - 0.5) - 0.42), smoothstep(0.08, 0.0, abs(fract(lon) - 0.5) - 0.42));
        vec3 c = mix(vec3(0.16, 0.16, 0.22), vec3(0.42, 0.44, 0.52), 0.5 + 0.5 * n.y);
        c += uGlow * fres * 0.9 + uAccent * smoothstep(0.3, 1.0, -n.y) * 0.25;
        c *= 1.0 - seam * 0.45;
        // 赤道の光の帯
        c += uAccent * 2.2 * smoothstep(1.2, 0.0, abs(vL.y + 2.0)) * (0.7 + 0.3 * sin(atan(vL.z, vL.x) * 12.0 - uTime * 2.0));
        gl_FragColor = vec4(c, uFade);
      }`,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), sphereMat);
  sphere.position.set(0, H - 10, 4);
  root.add(sphere);
  // 屋上のアンテナと塔屋
  const roofTop = floodMat(u, [0.24, 0.24, 0.3], -2, 160, { fans: 0 });
  for (const [x, h, bh] of [[-27, H, 9], [27, H - 18, 6]]) {
    const pent = new THREE.Mesh(new THREE.BoxGeometry(10, bh, 14), roofTop);
    pent.position.set(x - 3, h + bh / 2, -6);
    root.add(pent);
    const mastG = new THREE.CylinderGeometry(0.35, 0.5, 18, 5);
    const m = new THREE.Mesh(mastG, roofTop);
    m.position.set(x + 5, h + 9, 6);
    root.add(m);
  }
  mergeByMaterial(root);
  // 屋上の航空障害灯
  root.add(makePoints([-22, H + 18, 6, 32, H - 18 + 18, 6], pointsMat(u, [[3.0, 0.25, 0.2]], { size: 7, blink: 1, twinkle: 0 })));
}

// ---- 新宿：双塔の都庁・繭の形の高層ビル ----
function buildShinjuku(group, u) {
  // 都庁（低層部の上で2つの塔に分かれる）
  const tocho = new THREE.Group();
  tocho.position.set(478, -2, -940);
  tocho.rotation.y = -0.52; // 正面をカメラへ向けて、2つの塔の間の空を見せる
  group.add(tocho);
  addPad(group, u, 478, -940, 200, 120, -0.52);
  const wall = facadeMat(u, { lit: 0.5, warm: 0.2, cell: [1.9, 3.2], base: [0.03, 0.03, 0.055] });
  const lowH = 170;
  const low = new THREE.Mesh(new THREE.BoxGeometry(96, lowH, 44), wall);
  low.position.y = lowH / 2;
  tocho.add(low);
  const tops = [];
  for (const x of [-31, 31]) {
    // 塔：上へ2段にセットバック
    for (const [w, y0, h] of [[34, lowH, 50], [30, lowH + 50, 34], [22, lowH + 84, 12]]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), wall);
      t.position.set(x, y0 + h / 2, 0);
      tocho.add(t);
    }
    tops.push(x, lowH + 98, 0);
  }
  // 低層部と塔の境目の明かりの帯
  const band = basic(1.3, 1.5, 2.2);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(97, 1.2, 0.3), band);
  b1.position.set(0, lowH - 2, 22.2);
  tocho.add(b1);
  mergeByMaterial(tocho);
  tocho.add(makePoints(tops, pointsMat(u, [[3.0, 0.25, 0.2]], { size: 8, blink: 1, twinkle: 0 })));
  // 塔の頂部を縁取る白い灯の列（夜の都庁の王冠）
  const crown = [];
  for (const x of [-31, 31]) {
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * 2 - 1 + 0.1;
      for (const [dx, dz] of [[t * 11, 11.2], [11.2, t * 11], [-11.2, t * 11]]) crown.push(x + dx, lowH + 96, dz);
    }
  }
  tocho.add(makePoints(crown, pointsMat(u, [[1.6, 1.8, 2.4]], { size: 2.2, twinkle: 0.15 })));

  // 繭の形の高層ビル（白い斜めの骨組み）
  const cocoon = new THREE.Group();
  cocoon.position.set(252, -2, -640);
  group.add(cocoon);
  addPad(group, u, 252, -640, 90, 80);
  const H = 215;
  const prof = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const r = Math.max(2.5, 26 * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * t)), 0.72) * (1 - 0.25 * t));
    prof.push(new THREE.Vector2(r, t * H));
  }
  const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), facadeMat(u, { lit: 0.42, warm: 0.3, cell: [2.2, 3.4], ribs: 1, base: [0.02, 0.03, 0.06] }));
  cocoon.add(shell);
  cocoon.add(makePoints([0, H + 6, 0], pointsMat(u, [[3.0, 0.25, 0.2]], { size: 8, blink: 1, twinkle: 0 })));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 8, 6), basic(0.1, 0.1, 0.14));
  mast.position.y = H + 2;
  cocoon.add(mast);
}

// ---- 熱海：岬の丘・城・ロープウェイ・灯台・斜面の灯 ----
const HILL = { x: 372, z: -980, R: 270, H: 150 };
function hillHeight(x, z) {
  const dx = x - HILL.x; const dz = z - HILL.z;
  const r = Math.sqrt(dx * dx + dz * dz) / HILL.R;
  if (r >= 1) return -7;
  const a = Math.atan2(dz, dx);
  const bump = 1 + 0.12 * Math.sin(a * 3 + 0.7) + 0.07 * Math.sin(a * 7 + r * 9);
  // 尾根と沢のひだ、木々の茂みの小さな凹凸（稜線がなめらかすぎないように）
  const folds = 6 * Math.sin(a * 11 + r * 4) * r * (1 - r);
  const trees = 2.2 * Math.sin(x * 0.21 + z * 0.17) * Math.sin(z * 0.23 - x * 0.11) * Math.min(1, (1 - r) * 8);
  return -7 + HILL.H * Math.pow(1 - r * r, 1.4) * bump + folds * 6 + trees;
}

function buildAtami(group, u) {
  // 丘
  const seg = 96; const rings = 36;
  const pos = []; const idx = [];
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i <= seg; i++) {
      const r = (j / rings) * HILL.R;
      const a = (i / seg) * Math.PI * 2;
      const x = HILL.x + Math.cos(a) * r; const z = HILL.z + Math.sin(a) * r;
      pos.push(x, hillHeight(x, z), z);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i; const b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hg.setIndex(idx);
  hg.computeVertexNormals();
  group.add(new THREE.Mesh(hg, groundMat(u, HILL.H, 0, 1)));

  // 丘を折り返して上る道の街灯（ナトリウムの橙）
  const road = [];
  for (let i = 0; i < 80; i++) {
    const s2 = i / 79;
    const r = HILL.R * (0.93 - 0.55 * s2);
    const a = Math.PI * 0.42 + Math.PI * 0.36 * Math.sin(s2 * Math.PI * 3.5);
    const x = HILL.x + Math.cos(a) * r; const z = HILL.z + Math.sin(a) * r;
    road.push(x, hillHeight(x, z) + 2.5, z);
  }
  group.add(makePoints(road, pointsMat(u, [[2.8, 1.35, 0.45]], { size: 3.2, twinkle: 0.05 })));

  // 斜面のホテル・旅館の灯（暖色が多め）
  const lights = [];
  for (let i = 0; i < 260; i++) {
    const a = -Math.PI * 0.1 + ((i * 0.618034) % 1) * Math.PI * 1.05; // 手前（+z）側の斜面
    const r = HILL.R * (0.25 + 0.7 * ((i * 0.381966 + 0.2) % 1));
    const x = HILL.x + Math.cos(a) * r; const z = HILL.z + Math.sin(a) * r;
    lights.push(x, hillHeight(x, z) + 1.5, z);
  }
  group.add(makePoints(lights, pointsMat(u, [[2.4, 1.5, 0.7], [1.6, 1.8, 2.2]], { size: 5, twinkle: 0.25 })));

  // 城（石垣と白壁の天守、3段の屋根）
  const cx = HILL.x - 22; const cz = HILL.z + 30; // 頂上の平らなところ（斜面だと土台が浮く）
  const castle = new THREE.Group();
  const cy = hillHeight(cx, cz) - 2;
  castle.position.set(cx, cy, cz);
  castle.rotation.y = -0.35;
  castle.scale.setScalar(1.55);
  group.add(castle);
  const cTop = cy + 46 * 1.55;
  const stone = floodMat(u, [0.24, 0.23, 0.27], cy, cTop, { fans: 0.5, fanW: 6 });
  const white = floodMat(u, [0.98, 0.95, 0.88], cy, cTop, { fanW: 8 });
  const roof = floodMat(u, [0.2, 0.25, 0.3], cy, cTop, { fans: 0 });
  const sqFrustum = (rTop, rBot, h) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 4, 1);
    g.rotateY(Math.PI / 4);
    return g;
  };
  const addPart = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; castle.add(m); };
  // 城の建つ平場と石垣（斜面に埋めて、下り側でも浮かないように深く伸ばす）
  addPart(sqFrustum(19, 26, 16), stone, -7);
  addPart(sqFrustum(15, 19, 9), stone, 4.5);
  let y = 9;
  // 段ごとに白壁と、軒の張り出した屋根
  for (const [w, h, rr] of [[20, 7, 19], [14, 6, 14], [10, 5.5, 10.5]]) {
    addPart(new THREE.BoxGeometry(w, h, w * 0.8), white, y + h / 2);
    y += h;
    addPart(sqFrustum(rr * 0.5, rr, 3.6), roof, y + 1.4);
    y += 2.4;
  }
  addPart(new THREE.ConeGeometry(6.5, 5, 4, 1).rotateY(Math.PI / 4), roof, y + 2.5);
  // 天守の窓あかりと金の鯱
  const win = basic(2.2, 1.5, 0.7);
  for (const [wy, ww] of [[12.5, 14], [21, 10], [29, 6.5]]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.2, 0.2), win);
    w.position.set(0, wy, ww * 0.4 + 0.2);
    castle.add(w);
  }
  mergeByMaterial(castle);
  castle.add(makePoints([-2.6, y + 5.2, 0, 2.6, y + 5.2, 0], pointsMat(u, [[3.0, 2.1, 0.6]], { size: 4, twinkle: 0.5 })));
  // 足元の投光器
  castle.add(makePoints([-12, 1.5, 16, 0, 1.5, 18, 12, 1.5, 16], pointsMat(u, [[2.6, 2.2, 1.6]], { size: 3, twinkle: 0 })));

  // ロープウェイ（海辺の駅から、2本の鉄塔を越えて城の脇の山頂駅へ）
  const sx = 238; const sz = -690; const sy = 6;
  const ex = cx + 28; const ez = cz - 12; const ey = hillHeight(ex, ez) + 14;
  const ground = (x, z) => Math.max(-2, hillHeight(x, z));
  // 支点：山麓駅・鉄塔2本・山頂駅（鉄塔は地面から立てる）
  const towers = [[0.36, 20], [0.7, 24]].map(([t, h]) => {
    const x = sx + (ex - sx) * t; const z = sz + (ez - sz) * t;
    return { x, z, base: ground(x, z), h };
  });
  const anchors = [[sx, sy, sz], ...towers.map((p) => [p.x, p.base + p.h, p.z]), [ex, ey, ez]];
  const cable = [];
  for (let k = 0; k < anchors.length - 1; k++) {
    const [ax, ay, az] = anchors[k]; const [bx, by, bz] = anchors[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = 12;
    for (let i = k === 0 ? 0 : 1; i <= n; i++) {
      const t = i / n;
      cable.push(ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * len * 0.035, az + (bz - az) * t);
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cable, 3));
  group.add(new THREE.Line(cg, lineMat(0.9, 0.85, 1.1, 0.7)));
  // 鉄塔：細い格子と、ケーブルを受ける腕
  const pyl = [];
  for (const p of towers) {
    const { verts } = latticeVerts(p.h, 2.4, 0.9, 6, 1, 0);
    for (let i = 0; i < verts.length; i += 3) pyl.push(verts[i] + p.x, verts[i + 1] + p.base, verts[i + 2] + p.z);
    pyl.push(p.x - 4, p.base + p.h, p.z, p.x + 4, p.base + p.h, p.z);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pyl, 3));
  group.add(new THREE.LineSegments(pg, lineMat(0.55, 0.5, 0.62, 0.85)));
  group.add(makePoints(towers.map((p) => [p.x, p.base + p.h + 1, p.z]).flat(), pointsMat(u, [[3.0, 0.25, 0.2]], { size: 4, blink: 1, twinkle: 0 })));
  const stationMat = facadeMat(u, { lit: 0.8, warm: 0.8, cell: [2.2, 2.6] });
  const station = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 12), stationMat);
  station.position.set(sx, 3, sz);
  group.add(station);
  const topStation = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 10), stationMat);
  topStation.position.set(ex + 4, ey - 9, ez - 3);
  group.add(topStation);
  const gondolaMat = basic(2.4, 1.7, 0.9);
  const gondolas = [];
  for (let k = 0; k < 2; k++) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(4, 3.4, 3.4), gondolaMat);
    group.add(g);
    gondolas.push(g);
  }

  // 防波堤と灯台（赤い灯が点滅）
  const pier = new THREE.Mesh(new THREE.BoxGeometry(150, 4, 7), groundMat(u, 4));
  pier.position.set(140, -4.6, -470);
  pier.rotation.y = 0.12;
  group.add(pier);
  const lh = new THREE.Group();
  lh.position.set(206, -2.5, -478);
  group.add(lh);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 22, 12), floodMat(u, [0.95, 0.14, 0.16], -2.5, 24, { fanW: 3 }));
  tower.position.y = 11;
  lh.add(tower);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 3, 10), floodMat(u, [0.9, 0.9, 0.95], -2.5, 24, { fans: 0 }));
  lamp.position.y = 23.5;
  lh.add(lamp);
  // 灯台の回廊と防波堤の先の白い灯標
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.6, 12), floodMat(u, [0.85, 0.85, 0.9], -2.5, 24, { fans: 0 }));
  gallery.position.y = 22;
  lh.add(gallery);
  lh.add(makePoints([0, 24, 0], pointsMat(u, [[4.0, 0.4, 0.3]], { size: 12, blink: 1, twinkle: 0 })));
  group.add(makePoints([72, 0.5, -462], pointsMat(u, [[2.2, 2.4, 2.6]], { size: 5, blink: 1, twinkle: 0 })));

  return { cable, gondolas };
}

// ---- 札幌：テレビ塔（デジタル時計）・時計台・イルミネーション ----
function buildSapporo(group, u) {
  const tv = new THREE.Group();
  tv.position.set(268, -2, -700);
  tv.rotation.y = -0.35;
  group.add(tv);
  addPad(group, u, 268, -700, 120, 90, -0.35, 1);
  const S = 1.5;
  const deckY = 90 * S;
  const lower = latticeVerts(deckY, 17, 6, 14, 0.8);
  const upper = latticeVerts(42 * S, 5, 2, 7, 1, deckY + 8);
  const verts = lower.verts.concat(upper.verts);
  verts.push(0, deckY + 8 + 42 * S, 0, 0, deckY + 8 + 42 * S + 25, 0);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  tv.add(new THREE.LineSegments(lg, lineMat(2.0, 1.25, 0.55, 0.9)));
  // 展望台
  const deck = new THREE.Mesh(new THREE.BoxGeometry(17, 8, 17), facadeMat(u, { lit: 0.55, warm: 0.7, cell: [1.6, 2.6] }));
  deck.position.y = deckY + 4;
  tv.add(deck);
  // デジタル時計（展望台の下の大きな電光板）
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 80;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(26, 8.2), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(2.2, 2.2, 2.2), fog: false, transparent: true, toneMapped: false }));
  const halfAtBoard = lower.halfAt(deckY - 16);
  board.position.set(0, deckY - 16, halfAtBoard + 0.6);
  tv.add(board);
  tv.add(makePoints([0, deckY + 8 + 42 * S + 24, 0], pointsMat(u, [[3.0, 0.25, 0.2]], { size: 8, blink: 1, twinkle: 0 })));

  // 時計台（白い下見板の洋館と赤い屋根、時計の塔）
  const ct = new THREE.Group();
  ct.position.set(128, -2, -420);
  ct.rotation.y = -0.45;
  ct.scale.setScalar(2.0);
  group.add(ct);
  addPad(group, u, 128, -420, 70, 50, -0.45, 1);
  // 投光器で照らした白い下見板と赤い屋根（高さ 0〜28 に 2.0 倍）
  const wallM = floodMat(u, [0.62, 0.64, 0.7], -2, 54, { fanW: 5 });
  const roofM = floodMat(u, [0.62, 0.1, 0.11], -2, 54, { fans: 0, snow: 0.7 });
  const winM = basic(1.8, 1.2, 0.55);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); ct.add(m); return m; };
  // 正面だけ明るく（投光器）、横と奥は暗く
  add(new THREE.BoxGeometry(18, 9, 10), wallM, 0, 4.5, 0);
  // 切妻屋根（三角形を長手方向に押し出す）
  const tri = new THREE.Shape([new THREE.Vector2(-5.8, 0), new THREE.Vector2(5.8, 0), new THREE.Vector2(0, 4.2)]);
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 19, bevelEnabled: false });
  gable.translate(0, 0, -9.5);
  gable.rotateY(Math.PI / 2);
  add(gable, roofM, 0, 9, 0);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    add(new THREE.BoxGeometry(1.2, 2.2, 0.15), winM, i * 2.4, 2.4, 5.05);
    add(new THREE.BoxGeometry(1.2, 2.2, 0.15), winM, i * 2.4, 6.4, 5.05);
  }
  // 時計の塔
  add(new THREE.BoxGeometry(4.6, 9, 4.6), wallM, 0, 14, 4.2);
  const face = basic(1.5, 1.4, 1.15);
  add(new THREE.CircleGeometry(1.6, 20), face, 0, 15.6, 6.55);
  const hand = basic(0.05, 0.05, 0.06);
  add(new THREE.BoxGeometry(0.18, 1.2, 0.05), hand, 0, 16.1, 6.6);
  add(new THREE.BoxGeometry(0.9, 0.16, 0.05), hand, 0.4, 15.6, 6.6);
  add(new THREE.BoxGeometry(3.6, 3.2, 3.6), wallM, 0, 20.1, 4.2);
  add(new THREE.ConeGeometry(2.9, 4.2, 4, 1).rotateY(Math.PI / 4), roofM, 0, 23.8, 4.2);
  add(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 4), hand, 0, 27, 4.2);
  // 玄関の庇と軒先の雪
  add(new THREE.BoxGeometry(5, 0.5, 2.2), roofM, 0, 5.2, 6.1);
  mergeByMaterial(ct);

  // 除雪で寄せた雪山（島の縁に沿って、低くつぶした丘を並べる）
  const piles = new THREE.Group();
  group.add(piles);
  const pileMat = floodMat(u, [0.42, 0.46, 0.56], -6, 8, { fans: 0, snow: 1 });
  const edges = [[128, -420, 70, 50, -0.45], [268, -700, 120, 90, -0.35]];
  let seed = 0.37;
  const rnd = () => { seed = (seed * 9301 + 0.49297) % 1; return seed; };
  for (const [px, pz, w, d, rot] of edges) {
    const c = Math.cos(rot); const sn = Math.sin(rot);
    for (let i = 0; i < 9; i++) {
      const lx = (i / 8 - 0.5) * (w - 8);
      const lz = d / 2 - 3;
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), pileMat);
      m.position.set(px + lx * c + lz * sn, -1.6, pz - lx * sn + lz * c);
      m.scale.set(3 + rnd() * 3, 1.2 + rnd() * 1.6, 2 + rnd() * 1.5);
      m.rotation.y = rot + (rnd() - 0.5) * 0.6;
      piles.add(m);
    }
  }
  mergeByMaterial(piles);

  // 白いイルミネーション（並木の光）
  const illum = [];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 26; i++) {
      const tx = 160 + i * 9 + row * 3;
      const tz = -440 - row * 18 - i * 3.2;
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4 + i;
        const r = 2.6 * (1 - k / 8);
        illum.push(tx + Math.cos(a) * r, 1.5 + k * 1.1, tz + Math.sin(a) * r);
      }
    }
  }
  group.add(makePoints(illum, pointsMat(u, [[1.6, 1.9, 2.6], [2.4, 2.2, 1.6]], { size: 2.4, twinkle: 0.55 })));

  return { clock: { ctx, tex, last: -1 } };
}

function drawClock(clock, minuteOfDay) {
  const { ctx } = clock;
  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, 256, 80);
  ctx.strokeStyle = '#1c2633';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 76);
  const hh = Math.floor(minuteOfDay / 60);
  const mm = minuteOfDay % 60;
  ctx.font = 'bold 58px "Orbitron", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb347';
  ctx.fillText(`${hh}:${mm < 10 ? '0' : ''}${mm}`, 128, 43);
  clock.tex.needsUpdate = true;
}

// ---- 窓口 ----

// scene.js の this.uniforms を受け取る。お台場の既存の物は groups.odaiba に足してから registerExisting で登録する
export function buildTitleLandmarks(scene, u, initialAreaId) {
  const groups = {};
  for (const id of AREA_IDS) {
    const g = new THREE.Group();
    g.name = `title-landmarks-${id}`;
    scene.add(g);
    groups[id] = g;
  }
  buildOdaiba(groups.odaiba, u);
  buildShinjuku(groups.shinjuku, u);
  const atami = buildAtami(groups.atami, u);
  const sapporo = buildSapporo(groups.sapporo, u);
  const lm = {
    groups, atami, sapporo,
    weights: Object.fromEntries(AREA_IDS.map((id) => [id, id === initialAreaId ? 1 : 0])),
    target: initialAreaId,
    fades: null,
    tzOffsetMs: new Date().getTimezoneOffset() * 60000,
  };
  return lm;
}

// 各グループの材質を集め、フェードの掛け方を決める（お台場の既存の物を足し終えてから1回呼ぶ）
export function finishTitleLandmarks(lm) {
  lm.fades = {};
  for (const id of AREA_IDS) {
    const shaders = [];
    const plain = [];
    const seen = new Set();
    const mats = [];
    lm.groups[id].traverse((o) => {
      if (Array.isArray(o.material)) mats.push(...o.material);
      else if (o.material) mats.push(o.material);
    });
    mats.forEach((m) => {
      if (seen.has(m)) return;
      seen.add(m);
      if (m.isShaderMaterial) {
        if (!m.uniforms.uFade) {
          // 既存のシェーダー（観覧車・橋の灯）に uFade を足す
          m.uniforms.uFade = { value: 1 };
          const fs = m.fragmentShader;
          const end = fs.lastIndexOf('}');
          const mul = m.blending === THREE.AdditiveBlending ? 'gl_FragColor *= uFade;' : 'gl_FragColor.a *= uFade;';
          m.fragmentShader = FADE_GLSL + fs.slice(0, end) + mul + fs.slice(end);
          m.transparent = true;
        }
        shaders.push(m.uniforms.uFade);
      } else {
        plain.push({ m, base: m.transparent ? m.opacity : 1 });
        m.transparent = true;
      }
    });
    lm.fades[id] = { shaders, plain };
  }
  applyWeights(lm);
}

function applyWeights(lm) {
  for (const id of AREA_IDS) {
    const w = lm.weights[id];
    const e = w * w * (3 - 2 * w);
    lm.groups[id].visible = w > 0.002;
    const f = lm.fades[id];
    for (let i = 0; i < f.shaders.length; i++) f.shaders[i].value = e;
    for (let i = 0; i < f.plain.length; i++) f.plain[i].m.opacity = f.plain[i].base * e;
  }
}

// 隠れている街のランドマークも、タイトルが出る前に1回描く（シェーダーの用意と GPU への転送）。
// 描くのは小さな画面で、終わったら今のエリアの表示に戻す。
export async function prewarmTitleLandmarks(lm, renderer, scene, camera) {
  for (const id of AREA_IDS) lm.groups[id].visible = true;
  drawClock(lm.sapporo.clock, Math.floor((Date.now() - lm.tzOffsetMs) / 60000) % 1440);
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(prev);
  rt.dispose();
  applyWeights(lm);
}

export function setTitleLandmarksArea(lm, areaId) {
  lm.target = areaId;
}

export function updateTitleLandmarks(lm, dt, time) {
  const k = Math.min(1, dt * 1.6);
  for (const id of AREA_IDS) {
    const goal = id === lm.target ? 1 : 0;
    const w = lm.weights[id];
    // 消える方を先に速く、現れる方は少し遅らせる
    lm.weights[id] = goal > w ? Math.min(1, w + k * 0.9) : Math.max(0, w - k * 1.4);
  }
  applyWeights(lm);

  if (lm.groups.atami.visible) {
    const { cable, gondolas } = lm.atami;
    const n = cable.length / 3 - 1;
    for (let g = 0; g < gondolas.length; g++) {
      // 2台が行き違う
      const p = 0.5 + 0.5 * Math.sin(time * 0.12 + g * Math.PI);
      const f = p * n;
      const i = Math.min(n - 1, Math.floor(f));
      const t = f - i;
      const a = i * 3; const b = a + 3;
      gondolas[g].position.set(
        cable[a] + (cable[b] - cable[a]) * t,
        cable[a + 1] + (cable[b + 1] - cable[a + 1]) * t - 3,
        cable[a + 2] + (cable[b + 2] - cable[a + 2]) * t,
      );
    }
  }
  if (lm.groups.sapporo.visible) {
    const minute = Math.floor((Date.now() - lm.tzOffsetMs) / 60000) % 1440;
    const clock = lm.sapporo.clock;
    if (minute !== clock.last) {
      clock.last = minute;
      drawClock(clock, minute);
    }
  }
}
