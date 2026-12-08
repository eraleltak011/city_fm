// 画面フィルターの色づくり（PC・スマホ共通の1シェーダー）。
//   画面の読み出し位置をずらす（ブラウン管の歪み・テープの揺れ・ピクセル化）→ 色にじみ →
//   HDRにブルームを色付きで足し → 露出 → ACES → 表示側（ガンマ空間）で
//   ホワイトバランス・黒の持ち上げ・影／ハイライトの色分け・彩度・コントラスト →
//   グラデーションマップ・減色ディザ・網点・光漏れ → 周辺減光・走査線・RGBマスク・フィルム粒子・シネスコ帯、の順。
//   値はフィルターの `grade`（filters.js）。
//   使う側は GRADE_GLSL より前に `vec3 gradeScene(vec2 uv)`（画面の読み出し）と
//   `vec3 gradeSceneRaw(vec2 uv)`（軽い読み出し。色にじみ用）を定義する。
//   PCは postprocessing の Effect（graphics.js）、スマホは rendering/mobile.js の出力シェーダー。
import * as THREE from 'three';

export const GRADE_DEFAULTS = {
  exposure: 1, contrast: 0, saturation: 1,
  gain: [1, 1, 1], lift: [0, 0, 0], shadows: [0, 0, 0], highlights: [0, 0, 0],
  vignette: 0.22, grain: 0, scan: 0, scanPx: 3, mask: 0,
  bloomTint: [1, 1, 1],
  barrel: 0, wobble: 0, bleed: 0, pixel: 0,
  levels: 0, dither: 0,
  mapMix: 0, map: [[0, 0, 0], [0.5, 0.5, 0.5], [1, 1, 1]],
  halftone: 0, leak: 0, letterbox: 0,
  tracking: 0, flash: 0, streak: 0, streakTint: [0.35, 0.6, 1.4], weave: 0, ghost: 0
};

export function createGradeUniforms() {
  const u = (v) => new THREE.Uniform(v);
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  return {
    tBloom: u(null), uBloom: u(0), uToneExposure: u(1.05),
    uExposure: u(1), uContrast: u(0), uSaturation: u(1),
    uGain: u(v3(1, 1, 1)), uLift: u(v3()), uShadowTint: u(v3()), uHighlightTint: u(v3()),
    uBloomTint: u(v3(1, 1, 1)),
    uVignette: u(0.22), uGrain: u(0), uScan: u(0), uScanLines: u(240), uMask: u(0), uMaskScale: u(1),
    uTime: u(0), uResolution: u(new THREE.Vector2(1, 1)),
    uBarrel: u(0), uWobble: u(0), uBleed: u(0), uPixel: u(0),
    uLevels: u(0), uDither: u(0),
    uMapMix: u(0), uMap0: u(v3()), uMap1: u(v3(0.5, 0.5, 0.5)), uMap2: u(v3(1, 1, 1)),
    uHalftone: u(0), uLeak: u(0), uLetterbox: u(0),
    uTracking: u(0), uFlash: u(0), uStreak: u(0), uStreakTint: u(v3(0.35, 0.6, 1.4)), uWeave: u(0), uGhost: u(0)
  };
}

// 昼は黒の持ち上げ・周辺減光・走査線を控えめにして、夏の青を濁らせない（`day` があればそちらを優先）
function resolveGrade(filter, daylight) {
  const g = { ...GRADE_DEFAULTS, ...filter.grade };
  if (!daylight) return g;
  if (filter.day) return { ...g, ...filter.day };
  return { ...g, lift: g.lift.map(v => v * 0.5), vignette: g.vignette * 0.6, scan: g.scan * 0.6, grain: g.grain * 0.7, leak: g.leak * 0.6 };
}

export function applyGradeUniforms(uniforms, filter, daylight, viewportHeight) {
  const g = resolveGrade(filter, daylight);
  uniforms.uExposure.value = g.exposure;
  uniforms.uContrast.value = g.contrast;
  uniforms.uSaturation.value = g.saturation;
  uniforms.uGain.value.fromArray(g.gain);
  uniforms.uLift.value.fromArray(g.lift);
  uniforms.uShadowTint.value.fromArray(g.shadows);
  uniforms.uHighlightTint.value.fromArray(g.highlights);
  uniforms.uBloomTint.value.fromArray(g.bloomTint);
  uniforms.uVignette.value = g.vignette;
  uniforms.uGrain.value = g.grain;
  uniforms.uScan.value = g.scan;
  uniforms.uScanLines.value = Math.max(120, viewportHeight / g.scanPx);
  uniforms.uMask.value = g.mask;
  uniforms.uBarrel.value = g.barrel;
  uniforms.uWobble.value = g.wobble;
  uniforms.uBleed.value = g.bleed;
  uniforms.uPixel.value = g.pixel;
  uniforms.uLevels.value = g.levels;
  uniforms.uDither.value = g.dither;
  uniforms.uMapMix.value = g.mapMix;
  uniforms.uMap0.value.fromArray(g.map[0]);
  uniforms.uMap1.value.fromArray(g.map[1]);
  uniforms.uMap2.value.fromArray(g.map[2]);
  uniforms.uHalftone.value = g.halftone;
  uniforms.uLeak.value = g.leak;
  uniforms.uLetterbox.value = g.letterbox;
  uniforms.uTracking.value = g.tracking;
  uniforms.uFlash.value = g.flash;
  uniforms.uStreak.value = g.streak;
  uniforms.uStreakTint.value.fromArray(g.streakTint);
  uniforms.uWeave.value = g.weave;
  uniforms.uGhost.value = g.ghost;
}

export const GRADE_GLSL = /* glsl */`
uniform sampler2D tBloom;
uniform float uBloom, uToneExposure, uExposure, uContrast, uSaturation;
uniform vec3 uGain, uLift, uShadowTint, uHighlightTint, uBloomTint;
uniform float uVignette, uGrain, uScan, uScanLines, uMask, uMaskScale, uTime;
uniform vec2 uResolution;
uniform float uBarrel, uWobble, uBleed, uPixel, uLevels, uDither, uMapMix, uHalftone, uLeak, uLetterbox;
uniform vec3 uMap0, uMap1, uMap2;
uniform float uTracking, uFlash, uStreak, uWeave, uGhost;
uniform vec3 uStreakTint;

vec3 gradeRRT(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}
// three.js の ACESFilmicToneMapping と同じ式
vec3 gradeACES(vec3 color) {
  const mat3 inM = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 outM = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= uToneExposure / 0.6;
  return clamp(outM * gradeRRT(inM * color), 0.0, 1.0);
}
float gradeHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float gradeLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// 4×4 のベイヤー行列（0〜1）。ファミコン・PC-98風の網目ディザ
float gradeBayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float gradeBayer4(vec2 a) { return gradeBayer2(0.5 * a) * 0.25 + gradeBayer2(a); }

// 読み出し位置：ブラウン管の歪み → テープのトラッキング揺れ → ピクセル化
vec2 gradeWarp(vec2 uv) {
  if (uBarrel > 0.0) {
    vec2 c = uv - 0.5;
    uv = 0.5 + c * (1.0 + uBarrel * dot(c, c));
  }
  // フィルムの揺れ（コマごとに画面全体がわずかにずれる）
  if (uWeave > 0.0) {
    float f = floor(uTime * 24.0);
    uv += (vec2(gradeHash(vec2(f, 3.0)), gradeHash(vec2(f, 7.0))) - 0.5) * vec2(0.0012, 0.0018) * uWeave;
  }
  // テープの揺れ（細かな横ずれ）と、流れるトラッキングノイズの帯（uTracking）
  if (uWobble > 0.0 || uTracking > 0.0) {
    float t = uTime;
    float jitter = gradeHash(vec2(floor(uv.y * uResolution.y / (3.0 * uMaskScale)), floor(t * 30.0))) - 0.5;
    float band = 1.0 - smoothstep(0.0, 0.045, abs(uv.y - fract(t * 0.13)));
    uv.x += (sin(uv.y * 9.0 + t * 1.7) * 0.0012 + jitter * 0.0009) * uWobble + band * (0.008 + jitter * 0.02) * uTracking;
  }
  if (uPixel > 0.0) {
    vec2 blk = vec2(uPixel * uMaskScale) / uResolution;
    uv = (floor(uv / blk) + 0.5) * blk;
  }
  return uv;
}

// 戻り値は表示用のリニア色（このあと sRGB へ変換される）。
vec3 gradeImage(vec2 uv, vec2 frag) {
  vec2 suv = gradeWarp(uv);
  if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) return vec3(0.0);
  if (abs(uv.y - 0.5) > 0.5 - uLetterbox) return vec3(0.0);
  vec3 c = gradeScene(suv);
  // VHSの色にじみ：明るさは鋭いまま、色だけを横へ流す
  if (uBleed > 0.0) {
    vec2 o = vec2(uBleed * 4.0 * uMaskScale / uResolution.x, 0.0);
    vec3 avg = (gradeSceneRaw(suv - o * 2.0) + gradeSceneRaw(suv - o) + c + gradeSceneRaw(suv + o)) * 0.25;
    c = max(avg + vec3(gradeLuma(c) - gradeLuma(avg)), vec3(0.0));
  }
  // アナログ放送のゴースト（少し右にずれた薄い二重像）
  if (uGhost > 0.0) c += gradeSceneRaw(suv - vec2(0.011, 0.0)) * uGhost;
  if (uBloom > 0.0) {
    c += texture2D(tBloom, suv).rgb * uBloomTint * uBloom;
    // アナモルフィックの横に伸びる光（ブルームを横へ引き伸ばす）
    if (uStreak > 0.0) {
      vec3 st = vec3(0.0);
      for (int i = 1; i <= 6; i++) {
        float o = float(i) * 0.016;
        float w = 1.0 - float(i) / 7.0;
        st += (texture2D(tBloom, suv + vec2(o, 0.0)).rgb + texture2D(tBloom, suv - vec2(o, 0.0)).rgb) * w;
      }
      c += dot(st, vec3(0.3333)) * uStreakTint * uStreak * uBloom * 0.25;
    }
  }
  // 正面からのストロボ：中央は白く飛び、周りは急に暗く落ちる
  if (uFlash > 0.0) {
    vec2 fc = (uv - vec2(0.5, 0.55)) * vec2(1.0, 1.25);
    c *= 1.0 + uFlash * (exp(-dot(fc, fc) * 7.0) * 1.6 - 0.45);
  }
  c = gradeACES(c * uExposure);
  c = pow(c, vec3(1.0 / 2.2));

  c *= uGain;
  c = uLift + c * (1.0 - uLift);
  float l = gradeLuma(c);
  c += uShadowTint * (1.0 - smoothstep(0.0, 0.6, l)) + uHighlightTint * smoothstep(0.35, 1.0, l);
  l = gradeLuma(c);
  c = mix(vec3(l), c, uSaturation);
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);

  // グラデーションマップ（デュオトーン・ゲームボーイの4階調など）
  if (uMapMix > 0.0) {
    l = gradeLuma(c);
    vec3 g = l < 0.5 ? mix(uMap0, uMap1, l * 2.0) : mix(uMap1, uMap2, l * 2.0 - 1.0);
    c = mix(c, g, uMapMix);
  }
  // 減色（ポスタライズ）＋ベイヤーディザ
  if (uLevels > 1.0) {
    float d = uDither > 0.0 ? (gradeBayer4(floor(frag / (uMaskScale * max(uPixel, 1.0)))) - 0.5) * uDither : 0.0;
    c = clamp(floor(c * (uLevels - 1.0) + 0.5 + d) / (uLevels - 1.0), 0.0, 1.0);
  }
  // 雑誌の網点：45°の格子に、明るいほど大きな光の点
  if (uHalftone > 0.0) {
    float cell = uHalftone * uMaskScale;
    vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * frag / cell;
    float dist = length(fract(p) - 0.5);
    float r = sqrt(gradeLuma(c)) * 0.62;
    float aa = 1.2 / cell;
    c = mix(uLift, min(c * 1.35, vec3(1.0)), 1.0 - smoothstep(r - aa, r + aa, dist));
  }
  // 使い捨てカメラの光漏れ（左上と右端から、ゆっくり揺らぐ橙の光）
  if (uLeak > 0.0) {
    vec2 p = uv - vec2(0.06 + 0.08 * sin(uTime * 0.23), 0.92);
    float lk = exp(-dot(p, p) * 5.0) * (0.75 + 0.25 * sin(uTime * 0.7));
    lk += exp(-pow((1.0 - uv.x) * 5.0, 2.0)) * (0.35 + 0.15 * sin(uTime * 0.41 + uv.y * 3.0));
    c = 1.0 - (1.0 - c) * (1.0 - clamp(vec3(1.0, 0.42, 0.14) * lk * uLeak, 0.0, 1.0));
  }

  vec2 centered = uv - 0.5;
  c *= 1.0 - smoothstep(0.22, 0.78, length(centered)) * uVignette;
  if (uScan > 0.0) {
    float s = 0.5 + 0.5 * cos(suv.y * uScanLines * 6.2831853);
    c *= 1.0 - uScan * s * (1.0 - l * 0.45);
  }
  if (uMask > 0.0) {
    float m = mod(floor(frag.x / uMaskScale), 3.0);
    vec3 mk = m < 0.5 ? vec3(1.0, 1.0 - uMask, 1.0 - uMask) : (m < 1.5 ? vec3(1.0 - uMask, 1.0, 1.0 - uMask) : vec3(1.0 - uMask, 1.0 - uMask, 1.0));
    c *= mk * (1.0 + uMask * 0.6);
  }
  if (uBarrel > 0.0) {
    // ブラウン管の丸い角
    vec2 e = smoothstep(vec2(0.0), vec2(0.02), suv) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - suv);
    c *= e.x * e.y;
  }
  if (uGrain > 0.0) {
    float n = gradeHash(floor(frag / uMaskScale) + mod(floor(uTime * 24.0), 61.0) * vec2(37.0, 17.0)) - 0.5;
    c += n * uGrain * (1.0 - l * 0.5);
  }
  return pow(max(c, vec3(0.0)), vec3(2.2));
}
`;
