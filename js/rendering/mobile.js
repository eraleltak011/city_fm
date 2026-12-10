// スマホ専用: HDRシーン1回＋画面全体の処理1回。
// 輪郭補正・ACES・色収差・周辺減光・フィルムの粒子を1つのシェーダーへまとめる。
import * as THREE from 'three';
import { FILM_GRAIN_GLSL, filmStrength, nextFilmSeed } from '../filmGrain.js';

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
    uGrain: { value: 0 }, uScan: { value: 0 }, uSeed: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    name: 'MobileClearOutput', uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tScene;
      uniform vec2 uTexel, uChroma;
      uniform float uFilm, uDaylight, uGrain, uScan, uSeed;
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
    },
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
      try {
        renderer.autoClear = true;
        if (previousInfoReset) renderer.info.reset();
        renderer.info.autoReset = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.setRenderTarget(previousTarget);
        renderer.render(output, outputCamera);
      } finally {
        renderer.setRenderTarget(previousTarget);
        renderer.autoClear = previousClear;
        renderer.info.autoReset = previousInfoReset;
      }
    },
    compile() { return renderer.compileAsync ? renderer.compileAsync(output, outputCamera) : renderer.compile(output, outputCamera); },
    dispose() { target.dispose(); geometry.dispose(); material.dispose(); }
  };
}
