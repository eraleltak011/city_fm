// =========================================================================
// 周回サーキット空間曲率エンジン（お台場・新宿・熱海のS字カーブ＆起伏）
// =========================================================================

export const courseUniforms = {
  uCurveX: { value: 0.0 },
  uSlopeY: { value: 0.0 }
};

export function computeCourseCurvature(lapProgress, locKey) {
  const a = lapProgress * Math.PI * 2;
  if (locKey === 'bayshore') {
    // 湾岸お台場ループ：S字ベイサイド → レインボー大右旋回 → ストレート帰還
    const curveX =
      Math.sin(a) * 0.00056 +
      Math.sin(a * 2.0 - 0.5) * 0.00030 +
      Math.max(0, Math.sin(a - 1.2)) * 0.00038;
    // 水面下に沈まないよう主に上り〜フラットな湾岸アップダウン
    const slopeY = Math.max(-0.000035, Math.sin(a * 2.0) * 0.00014 + 0.00006);
    return { curveX, slopeY };
  } else if (locKey === 'atami') {
    // 熱海海岸ループ：国道135号の海沿いワインディング → 温泉街の緩い上り → サンビーチ沿いストレート
    const curveX =
      Math.sin(a * 3.0 + 0.4) * 0.00046 +
      Math.sin(a + 1.1) * 0.00024;
    // 海面へ沈み込まないよう上り基調のゆるやかなアップダウン
    const slopeY = Math.max(-0.00002, Math.sin(a * 2.0 + 1.0) * 0.00012 + 0.00005);
    return { curveX, slopeY };
  } else {
    // 新宿都心ループ：大ガードS字クランク → 都庁外周カーブ → 歌舞伎町ストレート
    const curveX = Math.sin(a * 2.0 + 0.3) * 0.00050 - Math.cos(a) * 0.00034;
    const slopeY = Math.max(-0.00003, Math.sin(a * 3.0) * 0.00011 + 0.00004);
    return { curveX, slopeY };
  }
}

// 安全な空間曲率シェーダー注入（標準マテリアルかつproject_vertex保持時のみ）
const patched = new Set();
export function patchCurvedMaterial(mat) {
  if (!mat || patched.has(mat) || mat.isShaderMaterial || mat.isRawShaderMaterial) return;
  patched.add(mat);
  const prevCompile = mat.onBeforeCompile;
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
  mat.customProgramCacheKey = () => 'citypop_curved_world_v2';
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
