// スタート画面の景色：街ごとのランドマーク。選んだエリアのものだけが浮かび上がり、ほかは薄れて消える。
// 置き場所は道路の右手の海（観覧車と吊り橋のあたり）。左は大きなタイトル文字に隠れるので置かない。
//   お台場：電波塔・観覧車・吊り橋（scene.js が作って odaiba に入れる）＋球体展望台の放送局ビル
//   新宿　：双塔の都庁・繭の形の高層ビル
//   熱海　：岬の丘・丘の上の城・ロープウェイ・防波堤灯台・斜面のホテルの灯
//   札幌　：デジタル時計のテレビ塔・時計台・白いイルミネーション
// 消え方は材質ごとに：ShaderMaterial は uFade を掛け、それ以外は opacity を下げる。
// ループ内では new しない（時計の文字だけ1分に1回描き直す）。
import * as THREE from 'three';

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

// 丘・島：高さで色を変える暗い地面
function groundMat(u, top, snow = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uFog: u.uFog, uSkyHor: u.uSkyHor, uFade: { value: 1 }, uTopY: { value: top }, uSnowAmt: { value: snow } },
    transparent: true, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      ${FADE_GLSL}
      uniform vec3 uFog; uniform vec3 uSkyHor; uniform float uTopY; uniform float uSnowAmt;
      varying vec3 vW; varying vec3 vN;
      void main(){
        float t = clamp(vW.y / max(uTopY, 1.0), 0.0, 1.0);
        vec3 c = mix(uFog * 0.12, uFog * 0.3 + uSkyHor * 0.06, t);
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
  root.position.set(318, -2, -650);
  root.rotation.y = -0.45;
  group.add(root);
  addPad(group, u, 318, -650, 170, 110, -0.45);

  const wall = facadeMat(u, { lit: 0.45, warm: 0.35, cell: [2.4, 3.6] });
  const H = 150;
  for (const [x, h] of [[-34, H], [34, H - 18]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(26, h, 34), wall);
    b.position.set(x, h / 2, 0);
    root.add(b);
  }
  // 2つの棟をつなぐ格子の渡り廊下
  const frame = basic(0.07, 0.065, 0.12);
  for (const y of [34, 70, 106]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(44, 7, 30), frame);
    beam.position.set(0, y, 0);
    root.add(beam);
  }
  for (const x of [-10, 10]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(3, 110, 3), frame);
    post.position.set(x, 55, 15);
    root.add(post);
  }
  // 渡り廊下の明かりの帯
  const band = basic(1.6, 1.9, 2.4);
  for (const y of [34, 70, 106]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(42, 0.8, 0.3), band);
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
        float lat = asin(clamp(vL.y / 21.0, -1.0, 1.0)) * 8.0;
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
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(21, 32, 20), sphereMat);
  sphere.position.set(0, H - 10, 4);
  root.add(sphere);
  // 屋上の航空障害灯
  root.add(makePoints([-34, H + 1, 0, 34, H - 17, 0], pointsMat(u, [[3.0, 0.25, 0.2]], { size: 7, blink: 1, twinkle: 0 })));
}

// ---- 新宿：双塔の都庁・繭の形の高層ビル ----
function buildShinjuku(group, u) {
  // 都庁（低層部の上で2つの塔に分かれる）
  const tocho = new THREE.Group();
  tocho.position.set(590, -2, -840);
  tocho.rotation.y = -0.6; // 正面をカメラへ向けて、2つの塔の間の空を見せる
  group.add(tocho);
  addPad(group, u, 590, -840, 200, 120, -0.6);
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
  tocho.add(makePoints(tops, pointsMat(u, [[3.0, 0.25, 0.2]], { size: 8, blink: 1, twinkle: 0 })));

  // 繭の形の高層ビル（白い斜めの骨組み）
  const cocoon = new THREE.Group();
  cocoon.position.set(300, -2, -640);
  group.add(cocoon);
  addPad(group, u, 300, -640, 90, 80);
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
  return -7 + HILL.H * Math.pow(1 - r * r, 1.4) * bump;
}

function buildAtami(group, u) {
  // 丘
  const seg = 48; const rings = 16;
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
  group.add(new THREE.Mesh(hg, groundMat(u, HILL.H)));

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
  const cx = HILL.x - 40; const cz = HILL.z + 70;
  const castle = new THREE.Group();
  castle.position.set(cx, hillHeight(cx, cz) - 2, cz);
  castle.rotation.y = -0.35;
  castle.scale.setScalar(1.55);
  group.add(castle);
  const stone = basic(0.16, 0.15, 0.2);
  const white = basic(0.62, 0.6, 0.56);
  const roof = basic(0.1, 0.13, 0.16);
  const sqFrustum = (rTop, rBot, h) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 4, 1);
    g.rotateY(Math.PI / 4);
    return g;
  };
  const addPart = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; castle.add(m); };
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
  castle.add(makePoints([-2.6, y + 5.2, 0, 2.6, y + 5.2, 0], pointsMat(u, [[3.0, 2.1, 0.6]], { size: 4, twinkle: 0.5 })));

  // ロープウェイ（海辺の駅から城の脇へ）
  const sx = 238; const sz = -690; const sy = 6;
  const ex = cx + 28; const ez = cz - 12; const ey = hillHeight(ex, ez) + 14;
  const cable = [];
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    cable.push(sx + (ex - sx) * t, sy + (ey - sy) * t - Math.sin(t * Math.PI) * 9, sz + (ez - sz) * t);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cable, 3));
  group.add(new THREE.Line(cg, lineMat(0.9, 0.85, 1.1, 0.7)));
  const station = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 12), facadeMat(u, { lit: 0.8, warm: 0.8, cell: [2.2, 2.6] }));
  station.position.set(sx, 3, sz);
  group.add(station);
  const gondolaMat = basic(2.4, 1.7, 0.9);
  const gondolas = [];
  for (let k = 0; k < 2; k++) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(4, 3.4, 3.4), gondolaMat);
    group.add(g);
    gondolas.push(g);
  }

  // 防波堤と灯台（赤い灯が点滅）
  const pier = new THREE.Mesh(new THREE.BoxGeometry(150, 4, 7), groundMat(u, 4));
  pier.position.set(190, -4.6, -440);
  pier.rotation.y = 0.12;
  group.add(pier);
  const lh = new THREE.Group();
  lh.position.set(262, -2.5, -449);
  group.add(lh);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 22, 12), basic(0.85, 0.12, 0.14));
  tower.position.y = 11;
  lh.add(tower);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 3, 10), basic(0.9, 0.9, 0.95));
  lamp.position.y = 23.5;
  lh.add(lamp);
  lh.add(makePoints([0, 24, 0], pointsMat(u, [[4.0, 0.4, 0.3]], { size: 12, blink: 1, twinkle: 0 })));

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
  const wallM = basic(0.42, 0.44, 0.5);
  const wallSide = basic(0.26, 0.28, 0.34);
  const roofM = basic(0.36, 0.06, 0.07);
  const winM = basic(1.8, 1.2, 0.55);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); ct.add(m); return m; };
  // 正面だけ明るく（投光器）、横と奥は暗く
  add(new THREE.BoxGeometry(18, 9, 10), [wallSide, wallSide, wallSide, wallSide, wallM, wallSide], 0, 4.5, 0);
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
  add(new THREE.BoxGeometry(4.6, 9, 4.6), [wallSide, wallSide, wallSide, wallSide, wallM, wallSide], 0, 14, 4.2);
  const face = basic(1.5, 1.4, 1.15);
  add(new THREE.CircleGeometry(1.6, 20), face, 0, 15.6, 6.55);
  const hand = basic(0.05, 0.05, 0.06);
  add(new THREE.BoxGeometry(0.18, 1.2, 0.05), hand, 0, 16.1, 6.6);
  add(new THREE.BoxGeometry(0.9, 0.16, 0.05), hand, 0.4, 15.6, 6.6);
  add(new THREE.BoxGeometry(3.6, 3.2, 3.6), [wallSide, wallSide, wallSide, wallSide, wallM, wallSide], 0, 20.1, 4.2);
  add(new THREE.ConeGeometry(2.9, 4.2, 4, 1).rotateY(Math.PI / 4), roofM, 0, 23.8, 4.2);
  add(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 4), hand, 0, 27, 4.2);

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
