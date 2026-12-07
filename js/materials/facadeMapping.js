// =========================================================================
// 窓テクスチャの実寸貼り：箱の面ごとに 0〜1 で1枚引き伸ばすのをやめ、
// 1タイル = 決まった柱間（bays）× 階数（floors）として、面の実寸どおりに繰り返す。
//   - 横は物体座標（走行で動くグループの z に引きずられない）、高さはワールドの y（地面 = 階の境）。
//   - 面ごとに横のずれを柱間単位で、タイルの列ごとに縦のずれを階単位で変え、同じ窓並びが続かないようにする。
//   - 屋上（上向きの面）は腰壁の色の行だけを読む（屋上に窓が並ばない）。
//   - 面の種（seed）は flat で渡す。補間すると sin のハッシュが画素ごとにばらつき、窓が砂嵐になる。
// 生成は材質ごとに1回（onBeforeCompile の差し替えのみ）。乱数は使わない。
// =========================================================================

// opts: tileW / tileH（1タイルのメートル）、bays / floors（タイル内の柱間・階数）、roofV（屋上で読む v）
export function applyFacadeMapping(material, { tileW, tileH, bays, floors, roofV }) {
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(material, shader, renderer);
    shader.vertexShader = 'varying vec2 vFacadeUv;\nflat varying float vFacadeSeed;\nflat varying float vFacadeRoof;\n'
      + shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        vec3 fScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        vec3 fp = position * fScale;
        vec3 fn = normal;
        float fy = (modelMatrix * vec4(position, 1.0)).y;
        float along, plane, side;
        if (abs(fn.x) >= abs(fn.z)) { along = -sign(fn.x) * fp.z; plane = fp.x; side = sign(fn.x); }
        else { along = sign(fn.z) * fp.x; plane = fp.z; side = 2.0 * sign(fn.z); }
        vFacadeRoof = abs(fn.y) > 0.6 ? 1.0 : 0.0;
        float seed = floor(plane * 2.0 + 0.5) * 0.731 + side * 17.13;
        float uShift = floor(fract(sin(seed * 12.9898) * 43758.5453) * ${bays.toFixed(1)}) / ${bays.toFixed(1)};
        vFacadeUv = vec2(along / ${tileW.toFixed(3)} + uShift, fy / ${tileH.toFixed(3)});
        if (vFacadeRoof > 0.5) vFacadeUv = vec2(fp.x / ${tileW.toFixed(3)}, ${roofV.toFixed(4)});
        vFacadeSeed = seed;
      }`);
    const sampleFn = `varying vec2 vFacadeUv;\nflat varying float vFacadeSeed;\nflat varying float vFacadeRoof;
      vec4 facadeSample(sampler2D tex) {
        vec2 uv = vFacadeUv;
        vec2 gx = dFdx(uv), gy = dFdy(uv);
        if (vFacadeRoof < 0.5) {
          float col = floor(uv.x);
          float h = fract(sin(dot(vec2(col, vFacadeSeed), vec2(12.9898, 78.233))) * 43758.5453);
          uv.y += floor(h * ${floors.toFixed(1)}) / ${floors.toFixed(1)};
        }
        return textureGrad(tex, uv, gx, gy);
      }\n`;
    shader.fragmentShader = sampleFn + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
        totalEmissiveRadiance *= facadeSample(emissiveMap).rgb;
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
  const key = `facade-${tileW}-${tileH}-${bays}-${floors}-${roofV}`;
  material.customProgramCacheKey = () => key;
  material.userData.facadeMapping = { tileW, tileH, bays, floors };
  return material;
}
