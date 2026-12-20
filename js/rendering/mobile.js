// スマホ専用: HDRシーン1回＋画面全体の処理1回。
// 輪郭補正・ACES・色収差・周辺減光・フィルムの粒子・フィルターの色調を1つのシェーダーへまとめる。
// ネオンのにじみ（ブルーム）は bloom.js の小さな画面で作り、出力で1回読んで足す。
import * as THREE from 'three';
import { FILM_GRAIN_GLSL, filmStrength, nextFilmSeed } from '../filmGrain.js';
import { FILTER_CONFIG } from '../filters.js';
import { gradeTransform } from './grade.js';
import { createBloom } from './bloom.js';

// フィルターごとの色調の行列（読み込み時に1回作る。走行中は参照するだけ）
const GRADES = {};
for (const key in FILTER_CONFIG) {
  const steps = FILTER_CONFIG[key].grade;
  if (!steps) continue;
  const { matrix: m, offset } = gradeTransform(steps);
  // Matrix3.set は行優先
  GRADES[key] = { matrix: new THREE.Matrix3().set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]), offset: new THREE.Vector3(...offset) };
}
const IDENTITY = new THREE.Matrix3();

// にじみの強さ（夜 / 昼）
const BLOOM_NIGHT = 0.7;
const BLOOM_DAY = 0.2;

export function createMobilePipeline(renderer, scene, camera) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null;
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: true, stencilBuffer: false, generateMipmaps: false
  });
  target.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const previous = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(target);
    const gl = renderer.getContext();
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      target.dispose();
      return null;
    }
  } catch (error) {
    target.dispose();
    console.warn('Mobile HDR unavailable:', error);
    return null;
  } finally { renderer.setRenderTarget(previous); }

  const offset = new THREE.Vector2();
  const film = { grain: 0, scan: 0 };
  const uniforms = {
    tScene: { value: target.texture }, uTexel: { value: new THREE.Vector2(1, 1) },
    uChroma: { value: offset }, toneMappingExposure: { value: 1.05 },
    uFilm: { value: 0 }, uDaylight: { value: 0 },
    uGrain: { value: 0 }, uScan: { value: 0 }, uSeed: { value: 0 },
    tBloom: { value: null }, uBloom: { value: 0 },
    uGrade: { value: 0 }, uGradeMatrix: { value: IDENTITY }, uGradeOffset: { value: new THREE.Vector3() }
  };
  let bloom = null;
  let bloomOn = true;
  try { bloom = createBloom(renderer, target.texture); }
  catch (error) { console.warn('Bloom unavailable:', error); }
  if (bloom) uniforms.tBloom.value = bloom.texture;
  const material = new THREE.ShaderMaterial({
    name: 'MobileClearOutput', uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tScene, tBloom;
      uniform vec2 uTexel, uChroma;
      uniform float uFilm, uDaylight, uGrain, uScan, uSeed, uBloom, uGrade;
      uniform mat3 uGradeMatrix;
      uniform vec3 uGradeOffset;
      varying vec2 vUv;
      ${FILM_GRAIN_GLSL}
      #include <tonemapping_pars_fragment>
      vec3 readScene(vec2 uv) { return texture2D(tScene, uv).rgb; }
      float luma(vec3 c) { float l = dot(c, vec3(0.299, 0.587, 0.114)); return l / (1.0 + l); }
      // FXAAの方向に沿うサンプル。低コントラストの画素は補間せず文字を保つ。
      vec3 antialias(vec2 uv) {
        vec3 m = readScene(uv);
        float nw = luma(readScene(uv + vec2(-1.0, 1.0) * uTexel));
        float ne = luma(readScene(uv + vec2(1.0, 1.0) * uTexel));
        float sw = luma(readScene(uv + vec2(-1.0, -1.0) * uTexel));
        float se = luma(readScene(uv + vec2(1.0, -1.0) * uTexel));
        float lm = luma(m);
        float lo = min(lm, min(min(nw, ne), min(sw, se)));
        float hi = max(lm, max(max(nw, ne), max(sw, se)));
        if (hi - lo < max(0.0312, hi * 0.125)) return m;
        vec2 dir = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
        float reduce = max((nw + ne + sw + se) * 0.03125, 0.0078125);
        dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), vec2(-4.0), vec2(4.0)) * uTexel;
        vec3 a = 0.5 * (readScene(uv - dir / 6.0) + readScene(uv + dir / 6.0));
        vec3 b = a * 0.5 + 0.25 * (readScene(uv - dir * 0.5) + readScene(uv + dir * 0.5));
        float lb = luma(b);
        return lb < lo || lb > hi ? a : b;
      }
      void main() {
        vec3 color = antialias(vUv);
        vec2 centered = vUv - 0.5;
        // 色にじみは描画画素0.65pxまで。高DPRでも看板や計器の文字が割れない。
        vec2 shift = clamp(uChroma / uTexel, vec2(-0.65), vec2(0.65)) * uTexel;
        shift *= smoothstep(0.08, 0.65, length(centered));
        if (dot(shift, shift) > 0.0) {
          color.r = mix(color.r, readScene(vUv + shift).r, 0.45);
          color.b = mix(color.b, readScene(vUv - shift).b, 0.45);
        }
        // ネオン・灯火のにじみ（HDRのまま足してからトーンマップ）
        if (uBloom > 0.0) color += texture2D(tBloom, vUv).rgb * uBloom;
        color = ACESFilmicToneMapping(color);
        if (uFilm > 0.5) {
          float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
          color = mix(vec3(gray), color, 1.12);
          color *= mix(vec3(1.025, 1.0, 0.985), vec3(1.0), uDaylight);
        }
        color *= 1.0 - smoothstep(0.2, 0.72, length(centered)) * 0.22;
        color = applyFilm(color, gl_FragCoord.xy, uGrain, uScan, uSeed);
        gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
        #include <colorspace_fragment>
        // フィルターの色調は CSS と同じく sRGB の色に掛ける
        if (uGrade > 0.5) gl_FragColor.rgb = clamp(uGradeMatrix * gl_FragColor.rgb + uGradeOffset, 0.0, 1.0);
      }`
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const output = new THREE.Scene();
  const triangle = new THREE.Mesh(geometry, material);
  triangle.frustumCulled = false;
  output.add(triangle);
  const outputCamera = new THREE.Camera();

  return {
    offset,
    setSize(width, height) {
      target.setSize(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)));
      uniforms.uTexel.value.set(1 / target.width, 1 / target.height);
      if (bloom) bloom.setSize(target.width, target.height);
    },
    // にじみの入切（軽量モードでは切る）
    setBloom(enabled) { bloomOn = !!enabled; },
    hasBloom: () => !!bloom && bloomOn,
    render(filter, daylight) {
      const previousTarget = renderer.getRenderTarget();
      const previousClear = renderer.autoClear;
      const previousInfoReset = renderer.info.autoReset;
      uniforms.uFilm.value = filter === 'tokyo_static' ? 1 : 0;
      uniforms.uDaylight.value = daylight ? 1 : 0;
      filmStrength(filter, daylight, film);
      // スマホは描画倍率が低く1画素が大きいので、粒子は控えめ・走査線は出さない
      uniforms.uGrain.value = film.grain * 0.7;
      uniforms.uScan.value = 0;
      uniforms.uSeed.value = nextFilmSeed(uniforms.uSeed.value);
      uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
      const grade = GRADES[filter];
      uniforms.uGrade.value = grade ? 1 : 0;
      if (grade) {
        uniforms.uGradeMatrix.value = grade.matrix;
        uniforms.uGradeOffset.value = grade.offset;
      }
      const useBloom = !!bloom && bloomOn;
      // 昼は空や白い壁まで光らせないように弱める
      uniforms.uBloom.value = useBloom ? (daylight ? BLOOM_DAY : BLOOM_NIGHT) : 0;
      try {
        renderer.autoClear = true;
        if (previousInfoReset) renderer.info.reset();
        renderer.info.autoReset = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        if (useBloom) bloom.render();
        renderer.setRenderTarget(previousTarget);
        renderer.render(output, outputCamera);
      } finally {
        renderer.setRenderTarget(previousTarget);
        renderer.autoClear = previousClear;
        renderer.info.autoReset = previousInfoReset;
      }
    },
    compile() {
      if (bloom) bloom.compile();
      return renderer.compileAsync ? renderer.compileAsync(output, outputCamera) : renderer.compile(output, outputCamera);
    },
    dispose() { target.dispose(); geometry.dispose(); material.dispose(); if (bloom) bloom.dispose(); }
  };
}
