// 壁の実写テクスチャ（コンクリートの法線・粗さ）を、窓のある壁（applyFacadeMapping の材質）と
// 共有のコンクリートに掛ける。走行画面（js/surfaceTextures.js）とスタート画面（js/title/）で共用するので、
// 描画（graphics.js）には依存しない。読み込み時には何も生成しない。
import * as THREE from 'three';
import { sharedMat } from '../materials.js';
import { facadeMaterials, setFacadeMaterialHook } from './facadeMapping.js';

// 材質の onBeforeCompile は曲率などの既存の差し替えを包んでつなぐ。
export function chainCompile(material, key, patch) {
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.hasOwnProperty('customProgramCacheKey') ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(material, shader, renderer);
    patch(shader);
  };
  const full = prevKey ? `${prevKey}|${key}` : key;
  material.customProgramCacheKey = () => full;
  material.needsUpdate = true;
}

function setupFacade(material, normal, rough) {
  material.normalMap = normal;
  material.normalScale.set(0.7, 0.7);
  chainCompile(material, 'facade_wall_detail_v1', (shader) => {
    shader.uniforms.uWallRough = { value: rough };
    // 壁の実寸座標 vFacadeDetail は facadeMapping.js が作る（1枚 = 3.2m）
    shader.fragmentShader = 'uniform sampler2D uWallRough;\n' + shader.fragmentShader
      // 接線の向きも実寸座標から作る（#include はこの後で展開されるので、ここで中身ごと差し替える）
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/vNormalMapUv/g, 'vFacadeDetail'))
      .replace('#include <normal_fragment_maps>', `
      {
        vec3 mapN = texture2D( normalMap, vFacadeDetail ).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale;
        // ガラスには掛けない（metalnessMap の B が高いのがガラス）
        float wallMask = 1.0;
        #ifdef USE_METALNESSMAP
          wallMask = 1.0 - smoothstep(0.62, 0.86, facadeSample(metalnessMap).b);
        #endif
        mapN = normalize(mix(vec3(0.0, 0.0, 1.0), mapN, wallMask));
        normal = normalize( tbn * mapN );
      }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      roughnessFactor *= mix(1.0, mix(0.75, 1.25, texture2D(uWallRough, vFacadeDetail).g), 1.0 - step(0.6, metalnessFactor));`);
  });
}

function setupSharedConcrete(normal) {
  const mat = sharedMat.concrete;
  const tex = normal.clone();
  tex.repeat.copy(mat.bumpMap ? mat.bumpMap.repeat : new THREE.Vector2(2, 2));
  mat.normalMap = tex;
  mat.normalScale.set(0.6, 0.6);
  mat.bumpMap = null;
  mat.needsUpdate = true;
}

// 読み込んだ法線（cN）・粗さ（cR）を、今ある窓の壁・後から作る窓の壁・共有のコンクリートへ
export function applyWallDetail(cN, cR) {
  for (const t of [cN, cR]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  for (const m of facadeMaterials) setupFacade(m, cN, cR);
  // 後から作る街（js/cities.js の ensureCity）の窓の材質にも、作った時点で掛ける
  setFacadeMaterialHook(m => setupFacade(m, cN, cR));
  setupSharedConcrete(cN);
}
