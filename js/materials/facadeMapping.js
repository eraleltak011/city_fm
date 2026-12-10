// =========================================================================
// 窓テクスチャの実寸貼り：箱の面ごとに 0〜1 で1枚引き伸ばすのをやめ、
// 1タイル = 決まった柱間（bays）× 階数（floors）として、面の実寸どおりに繰り返す。
//   - 横は物体座標（走行で動くグループの z に引きずられない）、高さはワールドの y（地面 = 階の境）。
//   - 面ごとに横のずれを柱間単位で、タイルの列ごとに縦のずれを階単位で変え、同じ窓並びが続かないようにする。
//   - 屋上（上向きの面）は腰壁の色の行だけを読む（屋上に窓が並ばない）。
//   - 面の種（seed）は flat で渡す。補間すると sin のハッシュが画素ごとにばらつき、窓が砂嵐になる。
//   - 窓の奥の部屋（インテリアマッピング）：ガラスの画素だけ、1柱間×1階を奥行きのある箱の部屋とみなし、
//     視線が当たる面（天井・奥の壁・横の壁・床）で明るさを変える。見る角度で天井の照明列や奥の壁が
//     ずれて見え、窓が「貼った絵」でなく奥行きのある部屋になる。点灯の色・点け消しは窓テクスチャのまま。
//     ガラスかどうかは metalnessMap の B（createFacadeSpecMap がガラスに 235 を書く）で見分ける。
//     遠くで1部屋が数画素になると模様がちらつくので、部屋の大きさが画面で小さいほど効きを弱める。
// 生成は材質ごとに1回（onBeforeCompile の差し替えのみ）。乱数は使わない。
// =========================================================================

// opts: tileW / tileH（1タイルのメートル）、bays / floors（タイル内の柱間・階数）、roofV（屋上で読む v）
import { useCityReflections } from '../reflections.js';

// 部屋の奥行き（柱間の幅に対する倍率）
const ROOM_DEPTH = 1.25;
// 壁の実写テクスチャ（js/surfaceTextures.js）1枚の大きさ（m）と、それを足す材質の一覧
const WALL_DETAIL_TILE = 3.2;
export const facadeMaterials = [];
// 壁の実写テクスチャを読み終えた後に作った材質（後から作る街）にも掛けるための受け口（surfaceTextures.js が設定）
let onFacadeMaterial = null;
export function setFacadeMaterialHook(fn) { onFacadeMaterial = fn; }
// 捨てた街の材質を一覧から外す（js/cities.js の disposeCity）
export function releaseFacadeMaterial(material) {
  const i = facadeMaterials.indexOf(material);
  if (i >= 0) facadeMaterials.splice(i, 1);
}

export function applyFacadeMapping(material, { tileW, tileH, bays, floors, roofV, interior = true }) {
  const cellW = tileW / bays, cellH = tileH / floors;
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(material, shader, renderer);
    shader.vertexShader = 'varying vec2 vFacadeUv;\nflat varying float vFacadeSeed;\nflat varying float vFacadeRoof;\nvarying vec3 vFacadeView;\nvarying vec2 vFacadeDetail;\n'
      + shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        vec3 fScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        vec3 fp = position * fScale;
        vec3 fn = normal;
        float fy = (modelMatrix * vec4(position, 1.0)).y;
        float along, plane, side;
        vec3 fT;
        if (abs(fn.x) >= abs(fn.z)) { along = -sign(fn.x) * fp.z; plane = fp.x; side = sign(fn.x); fT = vec3(0.0, 0.0, -sign(fn.x)); }
        else { along = sign(fn.z) * fp.x; plane = fp.z; side = 2.0 * sign(fn.z); fT = vec3(sign(fn.z), 0.0, 0.0); }
        // 視線を面の座標（横 = along、縦 = ワールドの y、奥 = 面の内側）へ。位置の一次式なので補間しても正確
        {
          vec3 wT = normalize(mat3(modelMatrix) * fT);
          vec3 wN = normalize(mat3(modelMatrix) * vec3(fn.x, 0.0, fn.z) + vec3(1e-5, 0.0, 0.0));
          vec3 vd = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
          vFacadeView = vec3(dot(vd, wT), vd.y, -dot(vd, wN));
        }
        vFacadeRoof = abs(fn.y) > 0.6 ? 1.0 : 0.0;
        float seed = floor(plane * 2.0 + 0.5) * 0.731 + side * 17.13;
        float uShift = floor(fract(sin(seed * 12.9898) * 43758.5453) * ${bays.toFixed(1)}) / ${bays.toFixed(1)};
        vFacadeUv = vec2(along / ${tileW.toFixed(3)} + uShift, fy / ${tileH.toFixed(3)});
        if (vFacadeRoof > 0.5) vFacadeUv = vec2(fp.x / ${tileW.toFixed(3)}, ${roofV.toFixed(4)});
        // 壁の凹凸テクスチャ用の実寸座標（m）：壁は横の位置と高さ、屋上は x・z
        vFacadeDetail = (vFacadeRoof > 0.5 ? vec2(fp.x, fp.z) : vec2(along, fy)) / ${WALL_DETAIL_TILE.toFixed(2)};
        vFacadeSeed = seed;
      }`);
    const sampleFn = `varying vec2 vFacadeUv;\nflat varying float vFacadeSeed;\nflat varying float vFacadeRoof;\nvarying vec3 vFacadeView;\nvarying vec2 vFacadeDetail;
      vec2 facadeUvShifted() {
        vec2 uv = vFacadeUv;
        if (vFacadeRoof < 0.5) {
          float col = floor(uv.x);
          float h = fract(sin(dot(vec2(col, vFacadeSeed), vec2(12.9898, 78.233))) * 43758.5453);
          uv.y += floor(h * ${floors.toFixed(1)}) / ${floors.toFixed(1)};
        }
        return uv;
      }
      vec4 facadeSample(sampler2D tex) {
        return textureGrad(tex, facadeUvShifted(), dFdx(vFacadeUv), dFdy(vFacadeUv));
      }
      float facadeHash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 15731.743); }
      // 窓の奥の部屋の明るさ（1 = テクスチャのまま）。glass: ガラスらしさ 0〜1
      float facadeInterior(float glass) {
        if (vFacadeRoof > 0.5 || glass < 0.01) return 1.0;
        vec2 cellF = facadeUvShifted() * vec2(${bays.toFixed(1)}, ${floors.toFixed(1)});
        // 1部屋が画面で小さすぎるときは効かせない（ちらつき防止）
        vec2 fw = fwidth(cellF);
        float lod = 1.0 - smoothstep(0.06, 0.22, max(fw.x, fw.y));
        if (lod <= 0.0) return 1.0;
        vec2 cell = floor(cellF);
        vec2 f = fract(cellF);
        float rh = facadeHash(cell + vFacadeSeed);
        float rh2 = facadeHash(cell.yx * 1.7 + vFacadeSeed + 3.1);
        // 部屋の箱 [-1,1]^3（z = -1 が窓、+1 が奥の壁）
        vec3 v = normalize(vFacadeView);
        vec3 d = vec3(v.x / ${(cellW * 0.5).toFixed(4)}, v.y / ${(cellH * 0.5).toFixed(4)}, max(v.z, 0.02) / ${(cellW * ROOM_DEPTH * 0.5).toFixed(4)});
        vec3 p = vec3(f * 2.0 - 1.0, -1.0);
        vec3 id = 1.0 / d;
        vec3 k = abs(id) - p * id;
        float t = min(min(k.x, k.y), k.z);
        vec3 h = p + t * d;
        float depth = h.z * 0.5 + 0.5;
        float shade;
        if (t == k.z) {
          // 奥の壁：腰の高さに机・パーテーションの暗い帯（部屋ごとに高さと幅が違う）
          shade = 1.0;
          float deskTop = -0.55 + rh * 0.35;
          float deskSpan = step(abs(h.x - (rh2 - 0.5)), 0.35 + rh * 0.5);
          shade *= mix(1.0, 0.32, step(h.y, deskTop) * deskSpan);
        } else if (t == k.y) {
          if (d.y > 0.0) {
            // 天井：蛍光灯の列（奥行き方向に2本、部屋ごとにずらす）
            float row = abs(fract(h.z * 1.0 + rh * 0.5) - 0.5);
            shade = 1.0 + 1.6 * (1.0 - smoothstep(0.05, 0.12, row)) * step(abs(h.x), 0.8);
          } else {
            shade = 0.3; // 床
          }
        } else {
          shade = 0.5 + 0.2 * rh2; // 横の壁（隣室との仕切り）
        }
        // 奥ほど暗く、窓ぎわは明るい（平均がテクスチャの明るさから下がりすぎないよう全体を持ち上げる）
        shade *= mix(1.45, 0.75, depth);
        return mix(1.0, shade, glass * lod);
      }
`;
    shader.fragmentShader = sampleFn + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
        totalEmissiveRadiance *= facadeSample(emissiveMap).rgb;
        ${interior ? `#ifdef USE_METALNESSMAP
          totalEmissiveRadiance *= facadeInterior(smoothstep(0.62, 0.86, facadeSample(metalnessMap).b));
        #endif` : ''}
      #endif`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
      #ifdef USE_ROUGHNESSMAP
        roughnessFactor *= facadeSample(roughnessMap).g;
      #endif`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = metalness;
      #ifdef USE_METALNESSMAP
        metalnessFactor *= facadeSample(metalnessMap).b;
      #endif`);
  };
  const key = `facade-${tileW}-${tileH}-${bays}-${floors}-${roofV}-${interior ? 'room' : 'flat'}`;
  material.customProgramCacheKey = () => key;
  material.userData.facadeMapping = { tileW, tileH, bays, floors };
  facadeMaterials.push(material);
  if (onFacadeMaterial) onFacadeMaterial(material);
  // 窓ガラス・方立に夜景HDRIの光の点を映す
  return useCityReflections(material);
}
