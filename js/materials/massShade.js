// =========================================================================
// 建物の量感（のっぺり対策）：街の Standard / Physical 材質の「立った面」だけに掛ける陰影
//   - 地面際の暗がり（接地の遮蔽）：地上 0〜9m を暗く
//   - 高さのグラデーション：昼は上ほど空の光で明るく、夜は上ほど闇に沈む
//   - 夜の照り返し：街灯・看板の光が低層の壁を下から照らす（ムードの色）
//   - 縦の汚れ筋：雨だれのような縦長のむらで、同じ色の大きな面を崩す
// 水平な面（道路・屋上・歩道）には効かない。窓の数は増やさない。
// 材質ごとに onBeforeCompile を1回差し替えるだけ。ムードの値は uniform で切り替える。
// 生成は applyMassShade を呼んだときだけ（読み込み時には何も作らない）。
// =========================================================================
import * as THREE from 'three';

export const massShadeUniforms = {
  uMassBounce: { value: new THREE.Color(0, 0, 0) },
  uMassSky: { value: 0 },
  uMassGrime: { value: 1 }
};

// ムードごとの値（照り返しの色×強さ、上下のグラデーション、汚れ筋）
const MOOD_SHADE = {
  midnight: { bounce: [1.0, 0.52, 0.66], k: 0.45, sky: -0.34 },
  rain: { bounce: [0.55, 0.66, 1.0], k: 0.4, sky: -0.36 },
  snow: { bounce: [0.85, 0.9, 1.0], k: 0.3, sky: -0.2 },
  sunset: { bounce: [1.0, 0.6, 0.4], k: 0.14, sky: 0.12 },
  daylight: { bounce: [0, 0, 0], k: 0, sky: 0.22 }
};

export function setMassShadeMood(moodKey) {
  const m = MOOD_SHADE[moodKey] || MOOD_SHADE.midnight;
  massShadeUniforms.uMassBounce.value.setRGB(m.bounce[0] * m.k, m.bounce[1] * m.k, m.bounce[2] * m.k);
  massShadeUniforms.uMassSky.value = m.sky;
}

const VERT_HEAD = 'varying float vMassY;\nvarying float vMassVert;\nvarying vec2 vMassH;\nvarying vec2 vMassXZ;\n';
const VERT_BODY = `
  {
    vec4 mLocal = vec4(transformed, 1.0);
    vec3 mNrm = objectNormal;
    #ifdef USE_INSTANCING
      mLocal = instanceMatrix * mLocal;
      mNrm = mat3(instanceMatrix) * mNrm;
    #endif
    vec3 mN = normalize(mat3(modelMatrix) * mNrm);
    vMassY = (modelMatrix * mLocal).y;
    vMassVert = 1.0 - smoothstep(0.45, 0.8, abs(mN.y));
    // 面に沿った横の座標（物体座標なので、走行で街が動いても筋は壁に貼りついたまま）
    vec2 mT = normalize(vec2(-mN.z, mN.x) + vec2(1e-4));
    vMassH = vec2(dot(mLocal.xz, mT), mLocal.y);
    vMassXZ = mLocal.xz;
  }`;

const FRAG_HEAD = `varying float vMassY;\nvarying float vMassVert;\nvarying vec2 vMassH;\nvarying vec2 vMassXZ;
uniform vec3 uMassBounce;\nuniform float uMassSky;\nuniform float uMassGrime;
float massHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float massNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(massHash(i), massHash(i + vec2(1.0, 0.0)), f.x),
             mix(massHash(i + vec2(0.0, 1.0)), massHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;
const FRAG_COLOR = `
  {
    float mAo = mix(0.5, 1.0, smoothstep(0.0, 10.0, vMassY));
    float mSky = 1.0 + uMassSky * smoothstep(12.0, 110.0, vMassY);
    // 縦に長い雨だれの筋＋大きなむら
    float mStreak = massNoise(vec2(vMassH.x * 1.3, vMassH.y * 0.05));
    float mBlotch = massNoise(vMassH * 0.07);
    float mGrime = 1.0 - uMassGrime * (0.22 * mStreak * mStreak + 0.1 * mBlotch);
    // 隣り合う建物で色味・明るさを少しずらす（同じ材質が並んでも1枚の壁に見えない）
    float mBlock = massNoise(vMassXZ * 0.035 + 7.0);
    vec3 mTone = mix(vec3(0.86, 0.9, 1.0), vec3(1.08, 1.02, 0.94), mBlock);
    diffuseColor.rgb *= mix(vec3(1.0), mAo * mSky * mGrime * mTone, vMassVert);
  }`;
const FRAG_BOUNCE = `
  totalEmissiveRadiance += diffuseColor.rgb * uMassBounce * (1.0 - smoothstep(0.5, 16.0, vMassY)) * vMassVert;
`;

const patched = new WeakSet();
export function applyMassShade(material) {
  if (!material || patched.has(material) || material.userData.noMassShade) return;
  if (!material.isMeshStandardMaterial) return; // Physical も含む
  patched.add(material);
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.hasOwnProperty('customProgramCacheKey') ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(material, shader, renderer);
    if (!shader.vertexShader.includes('#include <begin_vertex>') || !shader.fragmentShader.includes('#include <color_fragment>')) return;
    Object.assign(shader.uniforms, massShadeUniforms);
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
    shader.fragmentShader = FRAG_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>' + FRAG_COLOR)
      .replace('#include <lights_fragment_begin>', FRAG_BOUNCE + '#include <lights_fragment_begin>');
  };
  const key = prevKey ? `massshade_v2|${prevKey}` : 'massshade_v2';
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
}

// 街のグループ全体へ（車・人など動くものは街の外か、noMassShade で除く）
export function applyMassShadeTo(root) {
  root.traverse((obj) => {
    if (!obj.material || obj.isSkinnedMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < mats.length; i++) applyMassShade(mats[i]);
  });
}
