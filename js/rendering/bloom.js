// ネオン・灯火のにじみ（ブルーム）。スマホの描画経路（mobile.js）用。
//   HDR のシーンから明るい所（1.0 付近より上＝光る材質の HDR 色）だけを 1/4 の画面へ取り出し、
//   1/8・1/16 へ縮めてから戻しながら足す。全部合わせても本描画の画素数の約 1/6、読むのは1画素あたり4〜8回。
//   出力シェーダーは結果（1/4）を1回読んで足すだけ。走行中は何も確保しない。
import * as THREE from 'three';

const VERTEX = `varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// 明るい所だけを取り出して 1/4 へ縮める。4回の読み出しで元の 4×4 画素を漏れなく平均するので、
// 小さな光点も走行中にちらつかない。しきい値の前後は KNEE の幅でなだらかにつなぐ。
const PREFILTER = `
  uniform sampler2D tSource;
  uniform vec2 uTexel;
  uniform float uThreshold, uKnee;
  varying vec2 vUv;
  vec3 bright(vec2 uv) {
    vec3 c = min(texture2D(tSource, uv).rgb, vec3(12.0));
    float level = max(c.r, max(c.g, c.b));
    float soft = clamp(level - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    soft = soft * soft / (4.0 * uKnee + 1e-4);
    return c * max(soft, level - uThreshold) / max(level, 1e-4);
  }
  void main() {
    vec3 c = bright(vUv + vec2(-1.0, -1.0) * uTexel) + bright(vUv + vec2(1.0, -1.0) * uTexel)
      + bright(vUv + vec2(-1.0, 1.0) * uTexel) + bright(vUv + vec2(1.0, 1.0) * uTexel);
    gl_FragColor = vec4(c * 0.25, 1.0);
  }`;

// 半分へ縮める（中心＋斜め4点）
const DOWN = `
  uniform sampler2D tSource;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSource, vUv).rgb * 4.0;
    c += texture2D(tSource, vUv + vec2(-1.0, -1.0) * uTexel).rgb;
    c += texture2D(tSource, vUv + vec2(1.0, -1.0) * uTexel).rgb;
    c += texture2D(tSource, vUv + vec2(-1.0, 1.0) * uTexel).rgb;
    c += texture2D(tSource, vUv + vec2(1.0, 1.0) * uTexel).rgb;
    gl_FragColor = vec4(c * 0.125, 1.0);
  }`;

// 倍へ戻しながら、同じ大きさの段（tBase）と混ぜる（uMix は戻した側の割合）
const UP = `
  uniform sampler2D tSource, tBase;
  uniform vec2 uTexel;
  uniform float uMix;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSource, vUv + vec2(-1.0, 0.0) * uTexel).rgb;
    c += texture2D(tSource, vUv + vec2(1.0, 0.0) * uTexel).rgb;
    c += texture2D(tSource, vUv + vec2(0.0, -1.0) * uTexel).rgb;
    c += texture2D(tSource, vUv + vec2(0.0, 1.0) * uTexel).rgb;
    c += texture2D(tSource, vUv + vec2(-0.5, -0.5) * uTexel).rgb * 2.0;
    c += texture2D(tSource, vUv + vec2(0.5, -0.5) * uTexel).rgb * 2.0;
    c += texture2D(tSource, vUv + vec2(-0.5, 0.5) * uTexel).rgb * 2.0;
    c += texture2D(tSource, vUv + vec2(0.5, 0.5) * uTexel).rgb * 2.0;
    gl_FragColor = vec4(mix(texture2D(tBase, vUv).rgb, c / 12.0, uMix), 1.0);
  }`;

export const BLOOM_THRESHOLD = 1.0;
export const BLOOM_KNEE = 0.35;

// source: HDR のシーン（mobile.js のターゲットのテクスチャ）
export function createBloom(renderer, source) {
  const makeTarget = () => {
    const t = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false
    });
    t.texture.colorSpace = THREE.LinearSRGBColorSpace;
    return t;
  };
  // 1/4・1/8・1/16 へ縮めた段と、戻した段（1/8・1/4）
  const quarter = makeTarget(), eighth = makeTarget(), sixteenth = makeTarget();
  const upEighth = makeTarget(), upQuarter = makeTarget();
  const targets = [quarter, eighth, sixteenth, upEighth, upQuarter];

  const make = (name, fragmentShader, uniforms) => new THREE.ShaderMaterial({
    name, uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false
  });
  const prefilter = make('BloomPrefilter', PREFILTER, {
    tSource: { value: source }, uTexel: { value: new THREE.Vector2() },
    uThreshold: { value: BLOOM_THRESHOLD }, uKnee: { value: BLOOM_KNEE }
  });
  const down = [eighth, sixteenth].map((_, i) => make('BloomDown', DOWN, {
    tSource: { value: (i ? eighth : quarter).texture }, uTexel: { value: new THREE.Vector2() }
  }));
  // 1/16 → 1/8 は半々、1/8 → 1/4 は広いにじみを 2/3（3段がほぼ同じ重みになる）
  const up = [
    make('BloomUp', UP, { tSource: { value: sixteenth.texture }, tBase: { value: eighth.texture }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 0.5 } }),
    make('BloomUp', UP, { tSource: { value: upEighth.texture }, tBase: { value: quarter.texture }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 2 / 3 } })
  ];
  const materials = [prefilter, ...down, ...up];

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, prefilter);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(triangle);
  const camera = new THREE.Camera();
  const pass = (material, target) => {
    triangle.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  };

  return {
    texture: upQuarter.texture,
    setSize(width, height) {
      const size = (target, divisor) => target.setSize(Math.max(1, Math.round(width / divisor)), Math.max(1, Math.round(height / divisor)));
      size(quarter, 4); size(upQuarter, 4);
      size(eighth, 8); size(upEighth, 8);
      size(sixteenth, 16);
      prefilter.uniforms.uTexel.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
      down[0].uniforms.uTexel.value.set(1 / quarter.width, 1 / quarter.height);
      down[1].uniforms.uTexel.value.set(1 / eighth.width, 1 / eighth.height);
      up[0].uniforms.uTexel.value.set(1 / sixteenth.width, 1 / sixteenth.height);
      up[1].uniforms.uTexel.value.set(1 / upEighth.width, 1 / upEighth.height);
    },
    // 呼ぶ側（mobile.js）が描画先と autoClear を元へ戻す
    render() {
      pass(prefilter, quarter);
      pass(down[0], eighth);
      pass(down[1], sixteenth);
      pass(up[0], upEighth);
      pass(up[1], upQuarter);
    },
    compile() {
      for (const material of materials) {
        triangle.material = material;
        renderer.compile(scene, camera);
      }
    },
    dispose() {
      for (const target of targets) target.dispose();
      for (const material of materials) material.dispose();
      geometry.dispose();
    }
  };
}
