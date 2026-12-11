// スタート画面の背景：真夜中の湾岸高速から、海の向こうの摩天楼へ走り続ける景色。
// 道路・街灯・車・ヤシ・左岸のビル街は「走った距離」でずらして無限に流し、遠景（街・橋・観覧車・塔）は固定する。
// 右手の海のランドマークは街ごと（js/title/landmarks.js）。お台場の電波塔・観覧車・吊り橋はここで作ってその組に入れる。
// ビル街・車・映り込みは走行画面と同じ部品で作る（js/title/titleMap.js）。
// ループ内では new しない（作り置きの Vector3 / Color / Object3D を使い回す）。
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect,
  ChromaticAberrationEffect, SMAAEffect,
} from 'postprocessing';
import { FilmGrainEffect } from '../filmGrain.js';
import {
  loadTitleAssets, buildTitleEnvironment, buildTitleDistrict, updateTitleDistrict, buildTitleTraffic, updateTitleTraffic,
} from './titleMap.js';
import {
  buildTitleLandmarks, finishTitleLandmarks, setTitleLandmarksArea, updateTitleLandmarks, prewarmTitleLandmarks,
} from './landmarks.js';

// 共通
const ROAD_HALF = 12.5;
const LAMP_SPACING = 36;
const LOOP_NEAR = 40;
const LOOP_LEN = 820;
const CITY_NEAR_Z = -460;
const CRUISE_SPEED = 26; // m/s（約94km/h）

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const wrapZ = (z) => {
  // [LOOP_NEAR - LOOP_LEN, LOOP_NEAR) に収める
  const lo = LOOP_NEAR - LOOP_LEN;
  return lo + ((((z - lo) % LOOP_LEN) + LOOP_LEN) % LOOP_LEN);
};

const GLSL_HASH = /* glsl */`
  float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++){ v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
`;

// 1つのジオメトリにまとめる（index なし・position/normal のみ）
function mergeSimple(geoms) {
  const parts = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
  let count = 0;
  for (const g of parts) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

// シーン本体
export class TitleScene {
  constructor(canvas, initialArea) {
    this.canvas = canvas;
    this.rand = mulberry32(1989);
    this.time = 0;
    this.travel = 0;
    this.speed = CRUISE_SPEED;
    this.speedTarget = CRUISE_SPEED;
    this.intro = 0; // 0→1 でカメラが空から道路へ降りてくる
    this.launch = 0; // 出発演出 0→1
    this.launching = false;
    this.pointer = new THREE.Vector2();
    this.pointerSmooth = new THREE.Vector2();
    this.lookShift = 0;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 配色（現在値と目標値）
    this.pal = this.makePalette(initialArea);
    this.palTarget = this.makePalette(initialArea);

    this.tmpObj = new THREE.Object3D();
    this.tmpVec = new THREE.Vector3();
    this.camLook = new THREE.Vector3();

    this.initRenderer();
    this.uniforms = this.makeSharedUniforms();
    this.buildSky();
    this.buildStars();
    this.buildMoon();
    this.buildMountains();
    this.buildWater();
    this.buildCity();
    // 街ごとのランドマーク（お台場の電波塔・観覧車・吊り橋もその1つ）
    this.landmarks = buildTitleLandmarks(this.scene, this.uniforms, initialArea.id);
    this.buildTower();
    this.buildWheel();
    this.buildBridge();
    finishTitleLandmarks(this.landmarks);
    this.buildLights();
    this.buildRoad();
    this.buildLamps();
    this.buildTraffic();
    this.district = buildTitleDistrict(this.scene);
    this.buildPalms();
    this.buildSnow();
    this.initPost();
    this.applyPalette(1);

    this.onResize = this.onResize.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
  }

  makePalette(a) {
    return {
      skyTop: new THREE.Color(a.sky[0]),
      skyMid: new THREE.Color(a.sky[1]),
      skyHor: new THREE.Color(a.sky[2]),
      fog: new THREE.Color(a.fog),
      water: new THREE.Color(a.water),
      glow: new THREE.Color(a.glow),
      accent: new THREE.Color(a.accent),
      lamp: new THREE.Color(a.lamp),
      moon: new THREE.Color(a.moon),
      warm: a.warm, lit: a.lit, height: a.height, mountain: a.mountain,
      snowCap: a.snowCap, snow: a.snow, palms: a.palms, cloud: a.cloud,
    };
  }

  setArea(area) {
    const t = this.palTarget;
    t.skyTop.set(area.sky[0]); t.skyMid.set(area.sky[1]); t.skyHor.set(area.sky[2]);
    t.fog.set(area.fog); t.water.set(area.water); t.glow.set(area.glow);
    t.accent.set(area.accent); t.lamp.set(area.lamp); t.moon.set(area.moon);
    t.warm = area.warm; t.lit = area.lit; t.height = area.height; t.mountain = area.mountain;
    t.snowCap = area.snowCap; t.snow = area.snow; t.palms = area.palms; t.cloud = area.cloud;
    if (this.landmarks) setTitleLandmarksArea(this.landmarks, area.id);
  }

  initRenderer() {
    const r = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: false, stencil: false, depth: true,
      powerPreference: 'high-performance',
    });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    r.setClearColor(0x05021a, 1);
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x3a1656, 120, 900);
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.3, 4000);
    this.camera.position.set(-6.2, 60, 30);
  }

  makeSharedUniforms() {
    const p = this.pal;
    return {
      uTime: { value: 0 },
      uTravel: { value: 0 },
      uSkyTop: { value: p.skyTop.clone() },
      uSkyMid: { value: p.skyMid.clone() },
      uSkyHor: { value: p.skyHor.clone() },
      uFog: { value: p.fog.clone() },
      uWater: { value: p.water.clone() },
      uGlow: { value: p.glow.clone() },
      uAccent: { value: p.accent.clone() },
      uLamp: { value: p.lamp.clone() },
      uMoonCol: { value: p.moon.clone() },
      uWarm: { value: p.warm },
      uLit: { value: p.lit },
      uHeight: { value: p.height },
      uMountain: { value: p.mountain },
      uSnowCap: { value: p.snowCap },
      uSnow: { value: p.snow },
      uCloud: { value: p.cloud },
      uMoonPos: { value: new THREE.Vector3(620, 300, -2100) },
      uPixelRatio: { value: this.renderer.getPixelRatio() },
    };
  }

  // 走行画面と同じ3灯（空の半球光・ネオンのキーライト・反対側のリム）。色はエリアに合わせる
  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x7d5fff, 0x09041c, 0.9);
    this.key = new THREE.DirectionalLight(0xff71ce, 1.3);
    this.key.position.set(-40, 65, -80);
    this.rim = new THREE.DirectionalLight(0x01cdfe, 1.1);
    this.rim.position.set(45, 35, 30);
    this.scene.add(this.hemi, this.key, this.rim);
  }

  // 実写の路面・壁テクスチャと夜景HDRI（読み込めなければ手描きのまま）
  async loadAssets() {
    const { asphalt, hdri } = await loadTitleAssets();
    if (asphalt) {
      this.roadMat.uniforms.uAsphaltN.value = asphalt.normal;
      this.roadMat.uniforms.uAsphaltR.value = asphalt.rough;
      this.roadMat.uniforms.uDetail.value = 1;
    }
    this.envRT = buildTitleEnvironment(this.renderer, this.scene, hdri, this.pal.skyMid, this.pal.skyHor);
    // シェーダーを先に作っておき、走り出してから引っかからないようにする（隠れている街のランドマークも含める）
    await prewarmTitleLandmarks(this.landmarks, this.renderer, this.scene, this.camera);
  }

  // 空
  buildSky() {
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: u.uTime, uSkyTop: u.uSkyTop, uSkyMid: u.uSkyMid, uSkyHor: u.uSkyHor,
        uCloud: u.uCloud, uGlow: u.uGlow, uMoonPos: u.uMoonPos, uMoonCol: u.uMoonCol,
      },
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main(){
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform float uCloud;
        uniform vec3 uSkyTop; uniform vec3 uSkyMid; uniform vec3 uSkyHor; uniform vec3 uGlow;
        uniform vec3 uMoonPos; uniform vec3 uMoonCol;
        varying vec3 vDir;
        ${GLSL_HASH}
        void main(){
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 c = mix(uSkyHor, uSkyMid, smoothstep(-0.01, 0.2, h));
          c = mix(c, uSkyTop, smoothstep(0.16, 0.62, h));
          c += uSkyHor * 0.55 * exp(-max(h, 0.0) * 22.0);
          // 月のまわりの大きな光の滲み
          vec3 md = normalize(uMoonPos);
          float mAng = max(dot(d, md), 0.0);
          c += uMoonCol * (pow(mAng, 90.0) * 0.35 + pow(mAng, 12.0) * 0.08);
          // 横に流れる薄い雲：下側が街明かりで染まる
          vec2 cp = vec2(atan(d.x, -d.z) * 3.0 + uTime * 0.004, h * 26.0);
          float n = fbm(cp * vec2(1.4, 0.9));
          float band = smoothstep(0.03, 0.12, h) * (1.0 - smoothstep(0.22, 0.42, h));
          float cl = smoothstep(0.5, 0.82, n) * band * uCloud;
          vec3 cloudCol = mix(uSkyMid * 0.55, uGlow * 0.9 + uSkyHor * 0.4, smoothstep(0.32, 0.03, h));
          cloudCol += uMoonCol * pow(mAng, 30.0) * 0.6;
          c = mix(c, cloudCol, cl * 0.85);
          // 地平線より下（海の向こう側）
          c = mix(c, uSkyHor * 0.25, smoothstep(0.0, -0.04, h));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), mat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.sky = sky;
    this.scene.add(sky);
  }

  buildStars() {
    const N = 1400;
    const pos = new Float32Array(N * 3);
    const size = new Float32Array(N);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const az = this.rand() * Math.PI * 2;
      const el = Math.asin(0.04 + this.rand() * 0.96);
      const r = 2600;
      pos[i * 3] = Math.cos(el) * Math.sin(az) * r;
      pos[i * 3 + 1] = Math.sin(el) * r;
      pos[i * 3 + 2] = -Math.cos(el) * Math.cos(az) * r;
      size[i] = 0.8 + Math.pow(this.rand(), 6) * 3.2;
      seed[i] = this.rand() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: u.uTime, uPixelRatio: u.uPixelRatio, uSnow: u.uSnow },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */`
        attribute float aSize; attribute float aSeed;
        uniform float uTime; uniform float uPixelRatio;
        varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_Position.z = gl_Position.w * 0.99999;
          float h = normalize(position).y;
          vA = smoothstep(0.03, 0.3, h) * (0.55 + 0.45 * sin(uTime * (1.0 + fract(aSeed) * 2.5) + aSeed));
          gl_PointSize = aSize * uPixelRatio;
        }`,
      fragmentShader: /* glsl */`
        uniform float uSnow;
        varying float vA;
        void main(){
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          float a = smoothstep(0.5, 0.0, d) * vA * (1.0 - uSnow * 0.7);
          gl_FragColor = vec4(vec3(0.95, 0.9, 1.0) * a, a);
        }`,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    this.scene.add(pts);
  }

  buildMoon() {
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMoonCol: u.uMoonCol, uTime: u.uTime, uSkyMid: u.uSkyMid },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main(){ vUv = uv; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; gl_Position.z = p.w * 0.99998; }`,
      fragmentShader: /* glsl */`
        uniform vec3 uMoonCol; uniform float uTime; uniform vec3 uSkyMid;
        varying vec2 vUv;
        ${GLSL_HASH}
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float disc = smoothstep(0.36, 0.345, r);
          // ほのかな模様
          float tex = 0.82 + 0.18 * fbm(p * 4.0 + 3.0);
          vec3 col = uMoonCol * disc * tex * 1.25;
          // 80年代イラスト風の、月を横切る細い雲の帯
          float stripes = smoothstep(0.02, 0.0, abs(fract(p.y * 3.2 + 0.15) - 0.5) - 0.035) * step(p.y, -0.02);
          col = mix(col, uSkyMid * 0.6 * disc, stripes * disc * 0.9);
          float halo = exp(-max(r - 0.33, 0.0) * 7.0) * (1.0 - disc) * 0.55;
          col += uMoonCol * halo;
          float a = clamp(max(disc, halo), 0.0, 1.0);
          gl_FragColor = vec4(col, a);
        }`,
    });
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), mat);
    moon.position.copy(u.uMoonPos.value);
    moon.renderOrder = -8;
    moon.frustumCulled = false;
    this.moon = moon;
    this.scene.add(moon);
  }

  buildMountains() {
    // 街の背後に山並み（熱海・札幌で強く見せる）
    const segs = 220;
    const pos = [];
    const R = 2200;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const az = -1.25 + t * 2.5; // 正面を中心に左右
      const x = Math.sin(az) * R;
      const z = -Math.cos(az) * R;
      const ridge = 0.5 + 0.5 * Math.sin(t * 9.0 + 1.3) * Math.sin(t * 3.1 + 0.4);
      const h = 60 + ridge * 190 + Math.sin(t * 41.0) * 18 + Math.sin(t * 97.0) * 7;
      pos.push(x, -10, z, x, h, z);
    }
    const idx = [];
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMountain: u.uMountain, uSnowCap: u.uSnowCap, uFog: u.uFog, uSkyHor: u.uSkyHor, uMoonCol: u.uMoonCol },
      transparent: true, depthWrite: false, fog: false,
      vertexShader: /* glsl */`
        varying vec3 vW; varying float vTop;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
          vTop = position.y;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform float uMountain; uniform float uSnowCap;
        uniform vec3 uFog; uniform vec3 uSkyHor; uniform vec3 uMoonCol;
        varying vec3 vW;
        ${GLSL_HASH}
        void main(){
          float y = vW.y;
          vec3 c = mix(uFog * 0.22, uFog * 0.5 + uSkyHor * 0.12, smoothstep(0.0, 260.0, y));
          float snow = smoothstep(150.0, 200.0, y + vnoise(vW.xz * 0.02) * 40.0) * uSnowCap;
          c = mix(c, uMoonCol * 0.55, snow);
          gl_FragColor = vec4(c, uMountain);
        }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = -7;
    m.frustumCulled = false;
    this.scene.add(m);
  }

  // 海
  buildWater() {
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: u.uTime, uWater: u.uWater, uGlow: u.uGlow, uAccent: u.uAccent, uFog: u.uFog,
        uSkyHor: u.uSkyHor, uMoonCol: u.uMoonCol, uMoonPos: u.uMoonPos, uWarm: u.uWarm, uLit: u.uLit,
        uLamp: u.uLamp,
      },
      fog: false,
      vertexShader: /* glsl */`
        varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform float uWarm; uniform float uLit;
        uniform vec3 uWater; uniform vec3 uGlow; uniform vec3 uAccent; uniform vec3 uFog;
        uniform vec3 uSkyHor; uniform vec3 uMoonCol; uniform vec3 uMoonPos; uniform vec3 uLamp;
        varying vec3 vW;
        ${GLSL_HASH}
        void main(){
          vec3 toCam = cameraPosition - vW;
          float dist = length(toCam.xz);
          float ripple = sin(vW.z * 0.09 + uTime * 1.2) * 0.6 + sin(vW.z * 0.23 - uTime * 1.9 + vW.x * 0.05) * 0.35;
          float x = vW.x + ripple * (1.0 + dist * 0.006);
          vec3 col = uWater * (0.7 + 0.3 * vnoise(vW.xz * 0.05 + uTime * 0.1));

          // 対岸の街明かりの縦長の映り込み
          float shore = smoothstep(-160.0, -440.0, vW.z) * (1.0 - smoothstep(-448.0, -462.0, vW.z));
          float cityMask = 1.0 - smoothstep(150.0, 230.0, x);
          float cell = floor(x / 5.0);
          float h = hash11(cell * 1.37 + 3.1);
          float lit = step(1.0 - uLit * 1.3, h);
          vec3 rc = mix(vec3(0.62, 0.82, 1.0), vec3(1.0, 0.66, 0.32), step(1.0 - uWarm, hash11(cell + 7.7)));
          rc = mix(rc, uGlow, step(0.78, hash11(cell + 2.2)));
          rc = mix(rc, uAccent, step(0.9, hash11(cell + 9.1)));
          float colMask = smoothstep(0.5, 0.3, abs(fract(x / 5.0) - 0.5));
          float breakup = smoothstep(0.35, 0.95, 0.5 + 0.5 * sin(vW.z * 0.7 + h * 50.0 + uTime * 1.7) + 0.35 * sin(vW.z * 2.1 - uTime * 2.6));
          col += rc * lit * colMask * breakup * shore * cityMask * (0.35 + 0.65 * hash11(cell + 5.0)) * 1.2;

          // 月の道
          float tz = (vW.z - cameraPosition.z) / (uMoonPos.z - cameraPosition.z);
          float mx = cameraPosition.x + (uMoonPos.x - cameraPosition.x) * tz;
          float w = 4.0 + dist * 0.06;
          float moonStreak = exp(-pow((x - mx) / w, 2.0));
          float sparkle = smoothstep(0.55, 1.0, vnoise(vec2(vW.x * 0.08, vW.z * 0.6 + uTime * 0.8)));
          float mFade = smoothstep(40.0, 400.0, dist);
          col += uMoonCol * moonStreak * (0.18 + sparkle * 0.9) * mFade * 0.9;

          // 遠くは空の色を映して地平線へ溶ける
          float fogF = smoothstep(250.0, 2000.0, dist);
          col = mix(col, uFog * 0.55 + uSkyHor * 0.25, fogF);
          col += uSkyHor * 0.35 * smoothstep(1200.0, 2400.0, dist);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(8000, 5000, 1, 1), mat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -7, -2400);
    this.scene.add(water);
  }

  // 対岸の街
  buildCity() {
    const u = this.uniforms;
    const boxes = [];
    const R = this.rand;
    const add = (x, z, w, d, h, tint) => boxes.push({ x, z, w, d, h, tint });
    // 中心の高層街
    for (let i = 0; i < 1100; i++) {
      const x = -1000 + R() * 1200;
      const z = CITY_NEAR_Z - 10 - Math.pow(R(), 0.8) * 760;
      if (Math.abs(x) < 20) continue; // 道路
      if (x > 120 && z > -520) continue; // 観覧車の広場
      const dx = (x + 180) / 380;
      const dz = (z + 760) / 260;
      const core = Math.exp(-(dx * dx + dz * dz));
      const h = 10 + R() * 30 + core * (60 + R() * 150) + (R() < 0.04 ? 60 : 0);
      const w = 10 + R() * 18;
      const d = 10 + R() * 18;
      add(x, z, w, d, h, R());
    }
    // 右手の低い港湾倉庫群
    for (let i = 0; i < 120; i++) {
      add(220 + R() * 700, -900 - R() * 300, 18 + R() * 30, 12 + R() * 22, 6 + R() * 18, R() * 0.5);
    }
    const N = boxes.length;
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: u.uTime, uFog: u.uFog, uWarm: u.uWarm, uLit: u.uLit, uGlow: u.uGlow,
        uAccent: u.uAccent, uHeight: u.uHeight, uSkyHor: u.uSkyHor,
      },
      fog: false,
      vertexShader: /* glsl */`
        uniform float uHeight;
        attribute float aTint;
        varying vec3 vW; varying vec3 vN; varying float vSeed; varying float vTop; varying float vTint;
        void main(){
          vec3 p = position; p.y *= uHeight;
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
          vW = w.xyz;
          vN = normal;
          vSeed = instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.731;
          vTop = instanceMatrix[3].y + instanceMatrix[1].y * uHeight;
          vTint = aTint;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform float uWarm; uniform float uLit;
        uniform vec3 uFog; uniform vec3 uGlow; uniform vec3 uAccent; uniform vec3 uSkyHor;
        varying vec3 vW; varying vec3 vN; varying float vSeed; varying float vTop; varying float vTint;
        ${GLSL_HASH}
        void main(){
          vec3 n = normalize(vN);
          float roof = step(0.5, n.y);
          float side = step(0.5, abs(n.x));
          float u = mix(vW.x, vW.z, side);
          vec2 g = vec2(u / 3.2, vW.y / 3.6);
          vec2 cell = floor(g); vec2 f = fract(g);
          float win = step(0.16, f.x) * step(f.x, 0.84) * step(0.22, f.y) * step(f.y, 0.78);
          float r = hash21(cell + vSeed);
          float lit = step(1.0 - uLit, r);
          float floorOn = step(0.18, hash21(vec2(cell.y, vSeed)));
          // ゆっくり点け消し
          float flick = step(0.995, hash21(cell + floor(uTime * 0.25 + vSeed)));
          lit = abs(lit - flick);
          vec3 cool = vec3(0.55, 0.78, 1.0);
          vec3 warm = vec3(1.0, 0.68, 0.34);
          vec3 wc = mix(cool, warm, step(1.0 - uWarm, hash21(cell.yx + vSeed * 3.1)));
          vec3 base = mix(vec3(0.018, 0.016, 0.04), vec3(0.04, 0.03, 0.07), vTint) * (0.8 + 0.4 * side);
          // 地平線の空を受ける面
          base += uSkyHor * 0.035 * (1.0 - side) * smoothstep(0.0, 200.0, vW.y);
          vec3 col = base + wc * win * lit * floorOn * (0.45 + 0.85 * hash21(cell * 1.7 + 0.3)) * 1.25;
          // 屋上近くのネオン帯（一部のビル）
          float crown = step(0.62, fract(vSeed * 7.13)) * step(vTop - 3.2, vW.y) * step(vW.y, vTop - 1.6);
          vec3 neon = mix(uGlow, uAccent, step(0.5, fract(vSeed * 3.7)));
          col += neon * crown * 1.8 * (1.0 - roof);
          col = mix(col, base * 0.7, roof);
          float dist = length(vW - cameraPosition);
          float fogF = smoothstep(380.0, 1500.0, dist) * 0.82;
          // 低い位置ほど霞む
          fogF = max(fogF, (1.0 - smoothstep(0.0, 40.0, vW.y)) * 0.35);
          col = mix(col, uFog * 0.75, fogF);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const mesh = new THREE.InstancedMesh(g, mat, N);
    const tint = new Float32Array(N);
    const tops = [];
    const o = this.tmpObj;
    boxes.forEach((b, i) => {
      o.position.set(b.x, -2, b.z);
      o.rotation.set(0, (R() < 0.15 ? (R() - 0.5) * 0.5 : 0), 0);
      o.scale.set(b.w, b.h, b.d);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      tint[i] = b.tint;
      if (b.h > 70) tops.push(b);
    });
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1));
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    // 高層ビルの屋上の航空障害灯（ゆっくり点滅）
    const bp = new Float32Array(tops.length * 3);
    const bs = new Float32Array(tops.length);
    tops.forEach((b, i) => {
      bp[i * 3] = b.x; bp[i * 3 + 1] = b.h; bp[i * 3 + 2] = b.z;
      bs[i] = R() * 6.28;
    });
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    bg.setAttribute('aSeed', new THREE.BufferAttribute(bs, 1));
    const bm = new THREE.ShaderMaterial({
      uniforms: { uTime: u.uTime, uHeight: u.uHeight, uPixelRatio: u.uPixelRatio },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */`
        attribute float aSeed; uniform float uTime; uniform float uHeight; uniform float uPixelRatio;
        varying float vA;
        void main(){
          vec3 p = position; p.y = (p.y * uHeight) - 2.0 + 1.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vA = smoothstep(0.2, 1.0, sin(uTime * 1.6 + aSeed));
          gl_PointSize = 9.0 * uPixelRatio;
        }`,
      fragmentShader: /* glsl */`
        varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(3.0, 0.25, 0.2) * a, a); }`,
    });
    const blink = new THREE.Points(bg, bm);
    blink.frustumCulled = false;
    this.scene.add(blink);
  }

  // 電波塔（オリジナルの格子タワー）
  buildTower() {
    const verts = [];
    const H = 250;
    const base = 22;
    const top = 2.4;
    const levels = 18;
    const halfAt = (y) => base + (top - base) * Math.pow(y / H, 0.75);
    const corner = (y, k) => {
      const s = halfAt(y);
      const cx = k === 0 || k === 3 ? -s : s;
      const cz = k < 2 ? -s : s;
      return [cx, y, cz];
    };
    for (let l = 0; l < levels; l++) {
      const y0 = (l / levels) * H;
      const y1 = ((l + 1) / levels) * H;
      for (let k = 0; k < 4; k++) {
        const a0 = corner(y0, k); const a1 = corner(y1, k);
        const b0 = corner(y0, (k + 1) % 4); const b1 = corner(y1, (k + 1) % 4);
        verts.push(...a0, ...a1); // 脚
        verts.push(...a1, ...b1); // 水平
        verts.push(...a0, ...b1, ...b0, ...a1); // X ブレース
      }
    }
    // アンテナ
    verts.push(0, H, 0, 0, H + 60, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 0.55, 0.25), transparent: true, opacity: 0.9, fog: false });
    const tower = new THREE.LineSegments(g, mat);
    tower.position.set(-300, -2, -820);
    this.landmarks.groups.odaiba.add(tower);

    // 展望台（光る帯）
    const deckMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.8), fog: false });
    for (const [y, s] of [[105, 1.0], [180, 0.7]]) {
      const half = halfAt(y) * 1.25 * s + 4;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(half, half * 0.92, 7, 8, 1, true), deckMat);
      deck.position.set(-300, y - 2, -820);
      this.landmarks.groups.odaiba.add(deck);
    }
    // 先端の赤い灯
    const tip = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.3, 0.2), fog: false }));
    tip.position.set(-300, H + 58, -820);
    this.towerTip = tip;
    this.landmarks.groups.odaiba.add(tip);
  }

  // 観覧車
  buildWheel() {
    const R = 52;
    const N = 120;
    const pos = new Float32Array(N * 3);
    const ang = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * R;
      pos[i * 3 + 1] = Math.sin(a) * R;
      pos[i * 3 + 2] = 0;
      ang[i] = a;
    }
    // スポーク上の灯
    const spokes = 24;
    const spokePts = [];
    const spokeAng = [];
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2;
      for (let k = 1; k < 8; k++) {
        const r = (k / 8) * R;
        spokePts.push(Math.cos(a) * r, Math.sin(a) * r, 0);
        spokeAng.push(a + 100.0 + k * 0.4);
      }
    }
    const allPos = new Float32Array(pos.length + spokePts.length);
    allPos.set(pos); allPos.set(spokePts, pos.length);
    const allAng = new Float32Array(ang.length + spokeAng.length);
    allAng.set(ang); allAng.set(spokeAng, ang.length);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(allPos, 3));
    g.setAttribute('aAng', new THREE.BufferAttribute(allAng, 1));
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: u.uTime, uPixelRatio: u.uPixelRatio },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */`
        attribute float aAng; uniform float uTime; uniform float uPixelRatio;
        varying vec3 vC;
        vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float spoke = step(50.0, aAng);
          float a = mod(aAng, 6.2831853);
          // 円周を色が回る（80年代のイルミネーション）
          float h = fract(a / 6.2831853 * 2.0 - uTime * 0.12);
          float wave = 0.5 + 0.5 * sin(a * 6.0 - uTime * 3.0);
          vC = mix(hue(h) * (0.8 + 1.6 * wave), vec3(1.6, 1.2, 2.2) * (0.5 + wave), spoke * 0.6);
          gl_PointSize = mix(7.0, 5.0, spoke) * uPixelRatio * (300.0 / -mv.z);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d); gl_FragColor = vec4(vC * a, a); }`,
    });
    const wheel = new THREE.Group();
    const lights = new THREE.Points(g, mat);
    lights.frustumCulled = false;
    const rim = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.cos(i / 96 * Math.PI * 2) * R, Math.sin(i / 96 * Math.PI * 2) * R, 0))),
      new THREE.LineBasicMaterial({ color: 0x3b3366, fog: false }),
    );
    wheel.position.set(175, R + 12, -500);
    wheel.rotation.y = -0.5;
    this.wheel = wheel;
    this.wheelSpin = new THREE.Group();
    this.wheelSpin.add(lights, rim);
    wheel.add(this.wheelSpin);
    // 支柱
    const legs = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-26, -R - 14, 6), new THREE.Vector3(0, 0, 0), new THREE.Vector3(26, -R - 14, 6), new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-26, -R - 14, -6), new THREE.Vector3(0, 0, 0), new THREE.Vector3(26, -R - 14, -6), new THREE.Vector3(0, 0, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0x4a3f7a, fog: false }),
    );
    wheel.add(legs);
    this.landmarks.groups.odaiba.add(wheel);
  }

  // 吊り橋（右手の湾をまたぐ）
  buildBridge() {
    const z = -760;
    const deckY = 32;
    const x0 = 160;
    const x1 = 1200;
    const tA = 420;
    const tB = 820;
    const tH = 150;
    const cable = (xa, ya, xb, yb, sag, n) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = xa + (xb - xa) * t;
        const y = ya + (yb - ya) * t - Math.sin(t * Math.PI) * sag;
        pts.push(x, y, z);
      }
      return pts;
    };
    const cables = [
      cable(x0, deckY + 4, tA, tH, -10, 40),
      cable(tA, tH, tB, tH, tH - deckY - 8, 80),
      cable(tB, tH, x1, deckY + 4, -10, 40),
    ];
    const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0.9, 1.4, 2.2), transparent: true, opacity: 0.75, fog: false });
    const lightPts = [];
    for (const c of cables) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
      this.landmarks.groups.odaiba.add(new THREE.Line(g, lineMat));
      for (let i = 0; i < c.length; i += 6) lightPts.push(c[i], c[i + 1], c[i + 2]);
    }
    // 橋桁と灯
    const deckG = new THREE.BufferGeometry();
    deckG.setAttribute('position', new THREE.Float32BufferAttribute([x0, deckY, z, x1, deckY, z, x0, deckY - 3, z, x1, deckY - 3, z], 3));
    this.landmarks.groups.odaiba.add(new THREE.LineSegments(deckG, new THREE.LineBasicMaterial({ color: new THREE.Color(2.0, 1.2, 0.6), fog: false })));
    for (let x = x0; x <= x1; x += 9) lightPts.push(x, deckY + 1, z);
    // 主塔
    const towerMat = new THREE.MeshBasicMaterial({ color: 0x1a1430, fog: false });
    for (const tx of [tA, tB]) {
      for (const dz of [-6, 6]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(5, tH + 9, 4), towerMat);
        leg.position.set(tx, (tH + 9) / 2 - 7, z + dz);
        this.landmarks.groups.odaiba.add(leg);
      }
      lightPts.push(tx, tH + 4, z);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lightPts, 3));
    const u = this.uniforms;
    const lm = new THREE.ShaderMaterial({
      uniforms: { uTime: u.uTime, uPixelRatio: u.uPixelRatio, uAccent: u.uAccent },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */`
        uniform float uTime; uniform float uPixelRatio; varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          vA = 0.65 + 0.35 * sin(position.x * 0.02 - uTime * 1.5);
          gl_PointSize = 6.0 * uPixelRatio * (500.0 / -mv.z);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uAccent; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4((uAccent * 0.8 + vec3(0.6)) * 2.0 * a, a); }`,
    });
    const lights = new THREE.Points(lg, lm);
    lights.frustumCulled = false;
    this.landmarks.groups.odaiba.add(lights);
  }

  // 道路（高架の湾岸線）
  buildRoad() {
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTravel: u.uTravel, uFog: u.uFog, uLamp: u.uLamp, uAccent: u.uAccent, uGlow: u.uGlow, uTime: u.uTime, uSnow: u.uSnow,
        uSkyHor: u.uSkyHor, uAsphaltN: { value: null }, uAsphaltR: { value: null }, uDetail: { value: 0 },
      },
      fog: false,
      vertexShader: /* glsl */`
        varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform float uTravel; uniform float uTime; uniform float uSnow; uniform float uDetail;
        uniform vec3 uFog; uniform vec3 uLamp; uniform vec3 uAccent; uniform vec3 uGlow; uniform vec3 uSkyHor;
        uniform sampler2D uAsphaltN; uniform sampler2D uAsphaltR;
        varying vec3 vW;
        ${GLSL_HASH}
        float band(float x, float c, float w){ return smoothstep(w, w * 0.4, abs(x - c)); }
        void main(){
          float s = vW.z - uTravel;
          float x = vW.x;
          float ax = abs(x);
          float dist = length(vW - cameraPosition);
          // 実写のアスファルト（走行画面と同じ約4.9m角）：粗さのむら＝水たまり、法線＝映り込みの粒立ち
          vec2 auv = vec2(x, s) / 4.9;
          float rough = mix(0.5, texture2D(uAsphaltR, auv).g, uDetail);
          vec2 nrm = mix(vec2(0.0), texture2D(uAsphaltN, auv).xy * 2.0 - 1.0, uDetail);
          float wet = clamp(1.25 - rough * 1.4, 0.0, 1.0);
          float near = 1.0 - smoothstep(30.0, 260.0, dist);
          wet = mix(0.55, wet, near);
          vec3 col = vec3(0.022, 0.02, 0.032) * (0.85 + 0.3 * hash21(floor(vec2(x, s) * 6.0))) * mix(1.0, 0.7 + rough * 0.6, uDetail);
          col = mix(col, vec3(0.06, 0.07, 0.09), uSnow * 0.5 * smoothstep(9.0, 12.0, ax));
          // 区画線
          float dash = step(fract(s / 20.0), 0.42);
          float lines = (band(ax, 4.15, 0.12) + band(ax, 8.15, 0.12)) * dash;
          lines += band(ax, 11.7, 0.13) + band(ax, 0.95, 0.11);
          vec3 lineCol = mix(vec3(0.8, 0.8, 0.85), vec3(1.0, 0.75, 0.25), band(ax, 0.95, 0.12));
          col = mix(col, lineCol * 0.55, clamp(lines, 0.0, 1.0) * (1.0 - smoothstep(60.0, 500.0, dist) * 0.6));
          // 濡れた路面に落ちる街灯の光だまりと、縦に伸びる映り込み
          float ls = mod(s, ${LAMP_SPACING.toFixed(1)});
          float dl = min(ls, ${LAMP_SPACING.toFixed(1)} - ls);
          float pool = exp(-dl * dl * 0.012) * exp(-pow(ax - 8.5, 2.0) * 0.03);
          float sx = ax + nrm.x * 0.45 * near;
          float streak = exp(-dl * dl * 0.0025) * exp(-pow(sx - 9.5, 2.0) * 0.25) * smoothstep(5.0, 40.0, dist);
          float gloss = mix(0.45, 1.6, wet);
          col += uLamp * (pool * 0.26 + streak * 0.22 * gloss);
          // 側壁ネオンの映り込み
          col += uAccent * exp(-pow(sx - 12.2, 2.0) * 2.2) * 0.35 * (0.7 + 0.3 * sin(s * 0.5)) * gloss;
          col += uGlow * exp(-pow(sx - 0.4, 2.0) * 3.0) * 0.18 * gloss;
          // 濡れた面に映る地平線の空（遠くほど強い）
          col += uSkyHor * 0.05 * wet * smoothstep(20.0, 400.0, dist);
          float fogF = smoothstep(80.0, 900.0, dist);
          col = mix(col, uFog * 0.65, fogF);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.roadMat = mat;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 1600, 1, 1), mat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -760);
    this.scene.add(road);

    // 側壁と中央分離帯：上面に光るライン
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x0b0918 });
    this.neonMatA = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.0, 2.4) });
    this.neonMatB = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 1.6) });
    const mk = (geo, m, x, y) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, -760); this.scene.add(mesh); return mesh; };
    const wallG = new THREE.BoxGeometry(0.5, 1.1, 1600);
    const neonG = new THREE.BoxGeometry(0.18, 0.1, 1600);
    for (const sx of [-1, 1]) {
      mk(wallG, wallMat, sx * (ROAD_HALF + 0.25), 0.55);
      mk(neonG, this.neonMatA, sx * (ROAD_HALF + 0.25), 1.15);
    }
    mk(new THREE.BoxGeometry(0.7, 0.9, 1600), wallMat, 0, 0.45);
    mk(neonG, this.neonMatB, 0, 0.95);
    // 高架橋の桁（海面まで）
    const girder = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 1.2, 2.2, 1600), new THREE.MeshBasicMaterial({ color: 0x07061a }));
    girder.position.set(0, -1.15, -760);
    this.scene.add(girder);
  }

  // 街灯（流れる）
  buildLamps() {
    const n = Math.ceil(LOOP_LEN / LAMP_SPACING);
    this.lampCount = n;
    const pole = new THREE.CylinderGeometry(0.12, 0.16, 10, 6);
    pole.translate(0, 5, 0);
    const arm = new THREE.BoxGeometry(3.4, 0.16, 0.16);
    arm.translate(-1.6, 10, 0);
    const poleGeo = mergeSimple([pole, arm]);
    const poleMat = new THREE.MeshBasicMaterial({ color: 0x120f22 });
    this.lampPoles = new THREE.InstancedMesh(poleGeo, poleMat, n * 2);
    const head = new THREE.BoxGeometry(1.3, 0.22, 0.5);
    head.translate(-3.0, 9.85, 0);
    this.lampHeadMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.8, 0.8) });
    this.lampHeads = new THREE.InstancedMesh(head, this.lampHeadMat, n * 2);
    for (const m of [this.lampPoles, this.lampHeads]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(m);
    }
  }

  // 車（走行画面と同じ車体モデル。同方向は尾灯、対向はヘッドライト）
  buildTraffic() {
    const R = this.rand;
    this.cars = [];
    const lanesSame = [-10.1, -2.3];
    const lanesOpp = [2.3, 6.2, 10.1];
    for (let i = 0; i < 16; i++) {
      this.cars.push({ x: lanesSame[i % 2], z: -40 - R() * 700, rel: -6 + R() * 13, opp: false });
    }
    for (let i = 0; i < 14; i++) {
      this.cars.push({ x: lanesOpp[i % 3], z: -R() * 760, rel: 50 + R() * 16, opp: true });
    }
    this.traffic = buildTitleTraffic(this.scene, this.cars);
  }

  // 左岸のヤシ並木（流れる）
  buildPalms() {
    const parts = [];
    // 少し反った幹
    const trunk = new THREE.CylinderGeometry(0.28, 0.45, 13, 6, 8, true);
    const tp = trunk.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const y = tp.getY(i) + 6.5;
      tp.setY(i, y);
      tp.setX(i, tp.getX(i) + Math.pow(y / 13, 2) * 1.6);
    }
    trunk.computeVertexNormals();
    parts.push(trunk);
    // 垂れた葉
    for (let k = 0; k < 9; k++) {
      const leaf = new THREE.PlaneGeometry(5.5, 0.9, 6, 1);
      const lp = leaf.attributes.position;
      for (let i = 0; i < lp.count; i++) {
        const x = lp.getX(i) + 2.75;
        const t = x / 5.5;
        lp.setXYZ(i, x, -t * t * 2.6 + lp.getY(i) * (1 - t) * 0.6, lp.getY(i) * (1 - t * 0.7));
      }
      leaf.rotateY((k / 9) * Math.PI * 2 + 0.3);
      leaf.rotateZ(0);
      leaf.translate(1.6, 13, 0);
      parts.push(leaf);
    }
    const palmGeo = mergeSimple(parts);
    const palmMat = new THREE.MeshBasicMaterial({ color: 0x07041a, side: THREE.DoubleSide });
    this.palmCount = 18;
    this.palms = new THREE.InstancedMesh(palmGeo, palmMat, this.palmCount);
    this.palms.frustumCulled = false;
    this.palms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.palmSeeds = Array.from({ length: this.palmCount }, () => ({ x: -34 - this.rand() * 14, rot: this.rand() * 6.28, s: 0.8 + this.rand() * 0.45 }));
    this.scene.add(this.palms);
    // 遊歩道の土手とガス灯
    const bank = new THREE.Mesh(new THREE.BoxGeometry(40, 6, 1600), new THREE.MeshBasicMaterial({ color: 0x060414 }));
    bank.position.set(-48, -4.2, -760);
    this.scene.add(bank);
    const glowLine = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 1600), this.neonMatB);
    glowLine.position.set(-28.2, -1.1, -760);
    this.scene.add(glowLine);
  }

  // 雪（札幌）
  buildSnow() {
    const N = 2200;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (this.rand() - 0.5) * 120;
      pos[i * 3 + 1] = this.rand() * 40;
      pos[i * 3 + 2] = -this.rand() * 160;
      seed[i] = this.rand();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: u.uTime, uTravel: u.uTravel, uSnow: u.uSnow, uPixelRatio: u.uPixelRatio },
      transparent: true, depthWrite: false, fog: false,
      vertexShader: /* glsl */`
        attribute float aSeed; uniform float uTime; uniform float uTravel; uniform float uPixelRatio;
        varying float vA;
        void main(){
          vec3 p = position;
          p.y = mod(p.y - uTime * (2.0 + aSeed * 2.0), 40.0) - 4.0;
          p.x += sin(uTime * 0.8 + aSeed * 30.0) * 1.5;
          p.z = mod(p.z + uTravel, 160.0) - 150.0;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vA = smoothstep(150.0, 40.0, -mv.z);
          gl_PointSize = (1.2 + aSeed * 2.0) * uPixelRatio * (150.0 / max(-mv.z, 1.0));
        }`,
      fragmentShader: /* glsl */`
        uniform float uSnow; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA * uSnow * 0.9; gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), a); }`,
    });
    const snow = new THREE.Points(g, mat);
    snow.frustumCulled = false;
    this.scene.add(snow);
  }

  initPost() {
    const composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType });
    composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new BloomEffect({ mipmapBlur: true, intensity: 1.35, luminanceThreshold: 0.32, luminanceSmoothing: 0.25, radius: 0.72 });
    const vignette = new VignetteEffect({ offset: 0.28, darkness: 0.72 });
    // 走行画面と同じフィルム感（粒子・ごく弱い走査線）
    this.film = new FilmGrainEffect();
    this.film.uniforms.get('grain').value = 0.04;
    this.film.uniforms.get('scan').value = 0.03;
    this.chroma = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0006, 0.0004), radialModulation: true, modulationOffset: 0.35 });
    // 畳み込み系（SMAA・色収差）は1パスに1つまで
    composer.addPass(new EffectPass(this.camera, new SMAAEffect()));
    composer.addPass(new EffectPass(this.camera, this.bloom, this.chroma, vignette, this.film));
    this.composer = composer;
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // 縦長画面：画角を広げるだけではランドマーク（正面から右へ17〜31°）が入らず、入れようとすると魚眼になる。
    // そこで上下の画角は 56〜78° に収め、足りない分はカメラを右へ振る（道路の消える点が左寄りになる斜めの構図）。
    // 横長（1.2 以上）は従来どおり 50° で正面を向く。
    const deg = Math.PI / 180;
    const wantHalfH = 20 * deg;
    this.baseFov = aspect >= 1.2 ? 50
      : THREE.MathUtils.clamp(2 * Math.atan(Math.tan(wantHalfH) / aspect) / deg, 56, 78);
    const halfH = Math.atan(Math.tan(this.baseFov * deg / 2) * aspect);
    const yaw = THREE.MathUtils.clamp(32 * deg - halfH, 0, halfH - 5 * deg);
    this.lookShift = Math.tan(yaw) * 406; // 注視点（z=-400）の横ずれ
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
  }

  setPointer(nx, ny) { this.pointer.set(nx, ny); }

  startLaunch() {
    this.launching = true;
    this.speedTarget = 150;
  }

  // 配色の補間
  applyPalette(k) {
    const p = this.pal;
    const t = this.palTarget;
    const lerpC = (c, tc) => c.lerp(tc, k);
    lerpC(p.skyTop, t.skyTop); lerpC(p.skyMid, t.skyMid); lerpC(p.skyHor, t.skyHor);
    lerpC(p.fog, t.fog); lerpC(p.water, t.water); lerpC(p.glow, t.glow);
    lerpC(p.accent, t.accent); lerpC(p.lamp, t.lamp); lerpC(p.moon, t.moon);
    for (const key of ['warm', 'lit', 'height', 'mountain', 'snowCap', 'snow', 'palms', 'cloud']) {
      p[key] += (t[key] - p[key]) * k;
    }
    const u = this.uniforms;
    u.uSkyTop.value.copy(p.skyTop); u.uSkyMid.value.copy(p.skyMid); u.uSkyHor.value.copy(p.skyHor);
    u.uFog.value.copy(p.fog); u.uWater.value.copy(p.water); u.uGlow.value.copy(p.glow);
    u.uAccent.value.copy(p.accent); u.uLamp.value.copy(p.lamp); u.uMoonCol.value.copy(p.moon);
    u.uWarm.value = p.warm; u.uLit.value = p.lit; u.uHeight.value = p.height;
    u.uMountain.value = p.mountain; u.uSnowCap.value = p.snowCap; u.uSnow.value = p.snow; u.uCloud.value = p.cloud;
    this.scene.fog.color.copy(p.fog);
    // 光るラインもエリアの色に
    this.neonMatA.color.copy(p.accent).multiplyScalar(2.2);
    this.neonMatB.color.copy(p.glow).multiplyScalar(2.0);
    this.lampHeadMat.color.copy(p.lamp).multiplyScalar(3.0);
    // 建物・車を照らす3灯もエリアの色に
    this.hemi.color.copy(p.skyMid).lerp(p.glow, 0.25);
    this.hemi.groundColor.copy(p.skyTop);
    this.key.color.copy(p.glow);
    this.rim.color.copy(p.accent);
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const u = this.uniforms;
    u.uTime.value = this.time;

    // 速度と走行距離
    this.speed += (this.speedTarget - this.speed) * Math.min(1, dt * (this.launching ? 1.4 : 2.0));
    const motion = this.reducedMotion ? 0.35 : 1;
    this.travel += this.speed * dt * motion;
    u.uTravel.value = this.travel;
    if (this.launching) this.launch = Math.min(1, this.launch + dt / 1.8);

    this.applyPalette(1 - Math.exp(-dt * 2.2));

    // カメラ：イントロで降下 → 走行中はわずかに揺れ、ポインタで視線が動く
    this.intro = Math.min(1, this.intro + dt / 4.2);
    const e = 1 - Math.pow(1 - this.intro, 3);
    this.pointerSmooth.lerp(this.pointer, Math.min(1, dt * 2.5));
    const bob = Math.sin(this.time * 7.1) * 0.025 + Math.sin(this.time * 1.3) * 0.05;
    const cam = this.camera;
    cam.position.set(
      -6.2 + this.pointerSmooth.x * 1.2,
      2.7 + (1 - e) * 70 + bob - this.pointerSmooth.y * 0.5,
      6 + (1 - e) * 40,
    );
    this.camLook.set(
      -4.5 + this.lookShift + this.pointerSmooth.x * 18,
      14 + (1 - e) * -20 + this.pointerSmooth.y * 10,
      -400,
    );
    cam.lookAt(this.camLook);
    cam.rotation.z += Math.sin(this.time * 0.37) * 0.004;
    const l = this.launch;
    const fov = this.baseFov + l * l * 30;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.bloom.intensity = 1.35 + l * 1.2;
    this.chroma.offset.set(0.0006 + l * 0.006, 0.0004 + l * 0.003);
    this.sky.position.copy(cam.position);

    this.updateLamps();
    this.updateTraffic(dt * motion);
    this.updatePalms();
    updateTitleDistrict(this.district, this.travel * 1.0, this.time, wrapZ);

    updateTitleLandmarks(this.landmarks, dt, this.time);
    this.wheelSpin.rotation.z = this.time * 0.05;
    this.towerTip.visible = Math.sin(this.time * 2.4) > -0.2;

    this.composer.render(dt);
  }

  updateLamps() {
    const o = this.tmpObj;
    const n = this.lampCount;
    for (let i = 0; i < n; i++) {
      const z = wrapZ(-i * LAMP_SPACING + this.travel);
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? -1 : 1;
        o.position.set(side * (ROAD_HALF + 0.4), 0, z);
        o.rotation.set(0, side < 0 ? Math.PI : 0, 0);
        o.scale.set(1, 1, 1);
        o.updateMatrix();
        this.lampPoles.setMatrixAt(i * 2 + s, o.matrix);
        this.lampHeads.setMatrixAt(i * 2 + s, o.matrix);
      }
    }
    this.lampPoles.instanceMatrix.needsUpdate = true;
    this.lampHeads.instanceMatrix.needsUpdate = true;
  }

  updateTraffic(dt) {
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      // 自車基準の相対速度：同方向は前後に、対向は手前へ流れる
      c.z += (c.opp ? c.rel + this.speed : this.speed - (CRUISE_SPEED + c.rel)) * dt;
      if (c.z > LOOP_NEAR) c.z -= LOOP_LEN;
      if (c.z < LOOP_NEAR - LOOP_LEN) c.z += LOOP_LEN;
    }
    updateTitleTraffic(this.traffic, this.travel);
  }

  updatePalms() {
    const o = this.tmpObj;
    const spacing = LOOP_LEN / this.palmCount;
    const vis = this.pal.palms;
    for (let i = 0; i < this.palmCount; i++) {
      const p = this.palmSeeds[i];
      const z = wrapZ(-i * spacing + this.travel * 1.0);
      o.position.set(p.x, -1.2, z);
      o.rotation.set(0, p.rot, 0);
      const s = p.s * vis;
      o.scale.set(s, s, s);
      o.updateMatrix();
      this.palms.setMatrixAt(i, o.matrix);
    }
    this.palms.instanceMatrix.needsUpdate = true;
  }

  get kmh() { return Math.round(this.speed * 3.6); }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    this.composer.dispose();
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose();
  }
}
