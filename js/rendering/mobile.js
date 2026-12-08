// スマホ専用: HDRシーン1回＋軽いブルーム＋画面全体の処理1回。
// 輪郭補正・色収差・フィルターの色づくり（ブルーム合成・ACES・周辺減光など、grade.js）を1つのシェーダーへまとめる。
// ブルームは 1/4 解像度で明るい部分を抜き出し、Dual Kawase で 1/32 まで縮小→拡大してぼかす
// （小さなターゲットへの描画 7 回。フル解像度の描画は増えない）。
import * as THREE from 'three';
import { GRADE_GLSL } from './grade.js';

// grade: rendering/grade.js の createGradeUniforms()（PCと共有。tBloom はここで差し込む）
export function createMobilePipeline(renderer, scene, camera, grade) {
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

  // ---- ブルーム ----
  const BLOOM_LEVELS = 4; // 1/4, 1/8, 1/16, 1/32
  const bloomOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
  const down = [], up = [], downTexel = [];
  for (let i = 0; i < BLOOM_LEVELS; i++) {
    down.push(new THREE.WebGLRenderTarget(1, 1, bloomOpts));
    downTexel.push(new THREE.Vector2(1, 1));
    if (i < BLOOM_LEVELS - 1) up.push(new THREE.WebGLRenderTarget(1, 1, bloomOpts));
  }
  const sceneTexel = new THREE.Vector2(1, 1);
  const bloom = { intensity: 1, threshold: 0.6, knee: 0.3, radius: 0.72 };
  const quadVertex = `varying vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const passMat = (name, passUniforms, body) => new THREE.ShaderMaterial({
    name, uniforms: passUniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: quadVertex,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
      vec3 tap(vec2 o) { return texture2D(tSrc, vUv + o * uTexel).rgb; }
      ${body}`
  });
  // 4タップ（各タップが2×2を線形補間）で16画素を平均し、明るい部分だけを残す
  const prefilterMat = passMat('MobileBloomPrefilter',
    { tSrc: { value: null }, uTexel: { value: sceneTexel }, uThreshold: { value: 0.6 }, uKnee: { value: 0.3 } },
    `uniform float uThreshold, uKnee;
      void main() {
        vec3 c = 0.25 * (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0)));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= smoothstep(uThreshold, uThreshold + uKnee, l);
        gl_FragColor = vec4(min(c, vec3(24.0)), 1.0);
      }`);
  const downMat = passMat('MobileBloomDown', { tSrc: { value: null }, uTexel: { value: sceneTexel } },
    `void main() {
        vec3 c = tap(vec2(0.0)) * 4.0 + tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, 1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0));
        gl_FragColor = vec4(c * 0.125, 1.0);
      }`);
  const upMat = passMat('MobileBloomUp',
    { tSrc: { value: null }, uTexel: { value: sceneTexel }, tCur: { value: null }, uRadius: { value: 0.72 } },
    `uniform sampler2D tCur; uniform float uRadius;
      void main() {
        vec3 c = tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))
          + 2.0 * (tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, -1.0)));
        gl_FragColor = vec4(mix(texture2D(tCur, vUv).rgb, c / 12.0, uRadius), 1.0);
      }`);

  const offset = new THREE.Vector2();
  grade.tBloom.value = up[0].texture;
  const uniforms = {
    ...grade,
    tScene: { value: target.texture }, uTexel: { value: new THREE.Vector2(1, 1) },
    uChroma: { value: offset }
  };
  const material = new THREE.ShaderMaterial({
    name: 'MobileClearOutput', uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tScene;
      uniform vec2 uTexel, uChroma;
      varying vec2 vUv;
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
      // フィルター（grade.js）からの読み出し：輪郭補正＋色収差
      vec3 gradeScene(vec2 uv) {
        vec3 color = antialias(uv);
        // 色にじみは描画画素0.65pxまで。高DPRでも看板や計器の文字が割れない。
        vec2 shift = clamp(uChroma / uTexel, vec2(-0.65), vec2(0.65)) * uTexel;
        shift *= smoothstep(0.08, 0.65, length(uv - 0.5));
        if (dot(shift, shift) > 0.0) {
          color.r = mix(color.r, readScene(uv + shift).r, 0.45);
          color.b = mix(color.b, readScene(uv - shift).b, 0.45);
        }
        return color;
      }
      vec3 gradeSceneRaw(vec2 uv) { return readScene(uv); }
      ${GRADE_GLSL}
      void main() {
        vec3 color = gradeImage(vUv, gl_FragCoord.xy);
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
  // 縮小ターゲットへの1パス（同じ三角形に材質を差し替えて描く）
  function pass(mat, rt) {
    triangle.material = mat;
    renderer.setRenderTarget(rt);
    renderer.render(output, outputCamera);
  }
  function renderBloom() {
    prefilterMat.uniforms.tSrc.value = target.texture;
    prefilterMat.uniforms.uTexel.value = sceneTexel;
    prefilterMat.uniforms.uThreshold.value = bloom.threshold;
    prefilterMat.uniforms.uKnee.value = bloom.knee;
    pass(prefilterMat, down[0]);
    for (let i = 1; i < BLOOM_LEVELS; i++) {
      downMat.uniforms.tSrc.value = down[i - 1].texture;
      downMat.uniforms.uTexel.value = downTexel[i - 1];
      pass(downMat, down[i]);
    }
    upMat.uniforms.uRadius.value = bloom.radius;
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
      const low = i === BLOOM_LEVELS - 2 ? down[i + 1] : up[i + 1];
      upMat.uniforms.tSrc.value = low.texture;
      upMat.uniforms.uTexel.value = downTexel[i + 1];
      upMat.uniforms.tCur.value = down[i].texture;
      pass(upMat, up[i]);
    }
    triangle.material = material;
  }

  return {
    offset,
    setSize(width, height) {
      target.setSize(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)));
      uniforms.uTexel.value.set(1 / target.width, 1 / target.height);
      sceneTexel.copy(uniforms.uTexel.value);
      for (let i = 0; i < BLOOM_LEVELS; i++) {
        const w = Math.max(1, Math.floor(target.width / (4 << i))), h = Math.max(1, Math.floor(target.height / (4 << i)));
        down[i].setSize(w, h);
        if (i < BLOOM_LEVELS - 1) up[i].setSize(w, h);
        downTexel[i].set(1 / w, 1 / h);
      }
    },
    setBloom(intensity, threshold) {
      bloom.intensity = intensity;
      bloom.threshold = threshold;
    },
    render() {
      const previousTarget = renderer.getRenderTarget();
      const previousClear = renderer.autoClear;
      const previousInfoReset = renderer.info.autoReset;
      grade.uToneExposure.value = renderer.toneMappingExposure;
      try {
        renderer.autoClear = true;
        if (previousInfoReset) renderer.info.reset();
        renderer.info.autoReset = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        if (bloom.intensity > 0) renderBloom();
        renderer.setRenderTarget(previousTarget);
        renderer.render(output, outputCamera);
      } finally {
        triangle.material = material;
        renderer.setRenderTarget(previousTarget);
        renderer.autoClear = previousClear;
        renderer.info.autoReset = previousInfoReset;
      }
    },
    async compile() {
      for (const mat of [prefilterMat, downMat, upMat, material]) {
        triangle.material = mat;
        if (renderer.compileAsync) await renderer.compileAsync(output, outputCamera);
        else renderer.compile(output, outputCamera);
      }
      triangle.material = material;
    },
    dispose() {
      target.dispose(); geometry.dispose(); material.dispose();
      for (const rt of down) rt.dispose();
      for (const rt of up) rt.dispose();
      prefilterMat.dispose(); downMat.dispose(); upMat.dispose();
    }
  };
}
