// =========================================================================
// 霧の効き具合を材質ごとに弱める（遠景のランドマーク用）
//   遠くの塔はそのままだと霧に完全に沈むので、霧の距離を uFogScale 倍して計算する。
//   uFogScale = 1 で普通の霧、小さいほど霞が薄い。近づくにつれ 1 へ戻せば、
//   近景の建物と同じ見え方へつながる。uniform は呼び出し側で毎フレーム書き換える。
// =========================================================================

export function applyFogScale(material, uniform) {
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.hasOwnProperty('customProgramCacheKey') ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(material, shader, renderer);
    shader.uniforms.uFogScale = uniform;
    shader.fragmentShader = 'uniform float uFogScale;\n' + shader.fragmentShader.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        float fogDepthScaled = vFogDepth * uFogScale;
        #ifdef FOG_EXP2
          float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDepthScaled * fogDepthScaled );
        #else
          float fogFactor = smoothstep( fogNear, fogFar, fogDepthScaled );
        #endif
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
      #endif`);
  };
  const key = prevKey ? `fogscale|${prevKey}` : 'fogscale';
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
  return material;
}
