// =========================================================================
// 80年代のフィルム感：粒子のノイズと、ごく弱い走査線
// PCは後処理の EffectPass（トーンマップの後）に1つ足し、スマホは出力シェーダーに同じ GLSL を混ぜる。
// 強さはフィルターごと（filters.js の film）。CSS で走査線を描くフィルターでは走査線を0にする。
// =========================================================================

import { Uniform } from 'three';
import { Effect, BlendFunction } from 'postprocessing';
import { FILTER_CONFIG } from './filters.js';

// 動きを減らす設定では粒子を止める（毎フレームのちらつきを出さない）
const reducedMotion = typeof window !== 'undefined' && window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// トーンマップ後（0〜1）の色に掛ける。gl_FragCoord は描画画素なので、DPRに関係なく1画素の粒になる。
export const FILM_GRAIN_GLSL = `
  float filmHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  vec3 applyFilm(vec3 color, vec2 fragCoord, float grain, float scan, float seed) {
    if (grain > 0.0) {
      float n = filmHash(fragCoord + seed * vec2(37.0, 17.0)) - 0.5;
      // 色はリニア。そのまま足すと出力時の変換で暗部の粒が何倍にも膨らむので、見た目の明るさ（≒ガンマ2）で足す
      vec3 g = sqrt(max(color, vec3(0.0)));
      float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
      // 中間で目立ち、真っ暗な所と明るいネオンの芯では弱い（フィルムの粒の出方）
      g += n * grain * smoothstep(0.0, 0.2, l) * (1.0 - 0.6 * smoothstep(0.5, 1.0, l));
      color = g * g;
    }
    if (scan > 0.0) {
      // 3画素ごとに1本だけ少し暗い線
      color *= 1.0 - scan * step(2.0, mod(floor(fragCoord.y), 3.0));
    }
    return max(color, vec3(0.0));
  }
`;

const fragmentShader = `
  uniform float grain;
  uniform float scan;
  uniform float seed;
  ${FILM_GRAIN_GLSL}
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    outputColor = vec4(applyFilm(inputColor.rgb, gl_FragCoord.xy, grain, scan, seed), inputColor.a);
  }
`;

export class FilmGrainEffect extends Effect {
  constructor() {
    super('FilmGrainEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([['grain', new Uniform(0)], ['scan', new Uniform(0)], ['seed', new Uniform(0)]])
    });
    this.frame = 0;
  }
  update() {
    if (!reducedMotion) this.frame = (this.frame + 1) % 997;
    this.uniforms.get('seed').value = this.frame;
  }
}

// フィルター・昼夜から粒子と走査線の強さを決めて、uniform の入れ物に書く（毎フレーム、確保なし）
export function filmStrength(filterKey, daylight, out) {
  const cfg = FILTER_CONFIG[filterKey] || FILTER_CONFIG.none;
  const film = cfg.film || DEFAULT_FILM;
  out.grain = film[0] * (daylight ? 0.5 : 1);
  out.scan = film[1] * (daylight ? 0.6 : 1);
  return out;
}
const DEFAULT_FILM = [0.035, 0.03];

export function nextFilmSeed(seed) {
  return reducedMotion ? seed : (seed + 1) % 997;
}
