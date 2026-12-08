// =========================================================================
// 周回サーキット空間曲率エンジン（お台場・新宿・熱海・札幌のS字カーブ＆起伏）
// =========================================================================

import { computeBayshoreCurvature, BAYSHORE_LAP } from './bayshoreSections.js';
import { computeAtamiCurvature, ATAMI_LAP } from './atamiSections.js';
import { computeSapporoCurvature, SAPPORO_LAP } from './sapporoSections.js';

import { computeShinjukuCurvature, SHINJUKU_LAP } from './shinjukuSections.js';

export const courseUniforms = {
  uCurveX: { value: 0.0 },
  uSlopeY: { value: 0.0 }
};

export function computeCourseCurvature(lapProgress, locKey) {
  if (locKey === 'bayshore') {
    // 湾岸お台場：セクション（芝浦ループ・レインボーブリッジ・青海S字…）駆動の曲率
    return computeBayshoreCurvature(lapProgress * BAYSHORE_LAP);
  } else if (locKey === 'atami') {
    // 熱海：セクション（温泉街・港・サンビーチ・錦ヶ浦のワインディング・ニューアカオ・海岸線）駆動の曲率
    return computeAtamiCurvature(lapProgress * ATAMI_LAP);
  } else if (locKey === 'sapporo') {
    // 札幌：セクション（駅前通・大通公園・すすきの・豊平橋・北3条通・北大通）駆動の曲率
    return computeSapporoCurvature(lapProgress * SAPPORO_LAP);
  } else {
    return computeShinjukuCurvature(lapProgress * SHINJUKU_LAP);
  }
}

// 安全な空間曲率シェーダー注入（標準マテリアルかつproject_vertex保持時のみ）
const patched = new WeakSet();
export function patchCurvedMaterial(mat) {
  if (!mat || patched.has(mat) || mat.isShaderMaterial || mat.isRawShaderMaterial) return;
  patched.add(mat);
  const prevCompile = mat.onBeforeCompile;
  // 先に別の差し替え（窓の実寸貼りなど）を持つ材質は、その区別をキャッシュキーに残す
  const prevKey = mat.hasOwnProperty('customProgramCacheKey') ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (shader, rendererRef) => {
    if (prevCompile) prevCompile(shader, rendererRef);
    if (!shader.vertexShader.includes('#include <project_vertex>')) return;
    shader.uniforms.uCurveX = courseUniforms.uCurveX;
    shader.uniforms.uSlopeY = courseUniforms.uSlopeY;
    shader.vertexShader =
      `uniform float uCurveX;\nuniform float uSlopeY;\n` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 worldPosCurved = modelMatrix * mvPosition;
        float distAhead = max(0.0, 12.0 - worldPosCurved.z);
        float distSq = distAhead * distAhead;
        worldPosCurved.x += uCurveX * distSq;
        worldPosCurved.y += uSlopeY * distSq;
        mvPosition = viewMatrix * worldPosCurved;
        gl_Position = projectionMatrix * mvPosition;
        `
      );
  };
  const key = prevKey ? `citypop_curved_world_v2|${prevKey}` : 'citypop_curved_world_v2';
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
}

export function applyWorldCurvature(scene, excludeObjects = [], extraMaterials = []) {
  const excludeSet = new Set(excludeObjects);
  scene.traverse((obj) => {
    if (excludeSet.has(obj)) return;
    if (!obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < mats.length; i++) patchCurvedMaterial(mats[i]);
  });
  extraMaterials.forEach(patchCurvedMaterial);
}

// 自前の ShaderMaterial 用：ワールド座標を道路と同じカーブ・起伏で曲げる関数（uniforms に courseUniforms を入れる）
export const CURVE_GLSL = `
uniform float uCurveX;
uniform float uSlopeY;
vec4 curveWorld(vec4 wp) {
  float d = max(0.0, 12.0 - wp.z);
  wp.x += uCurveX * d * d;
  wp.y += uSlopeY * d * d;
  return wp;
}`;
