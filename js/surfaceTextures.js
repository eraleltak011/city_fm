// =========================================================================
// 実写の表面テクスチャ（ambientCG、CC0。assets/textures/）：路面のアスファルトと、ビルの壁のコンクリート。
//   法線（凹凸）と粗さのむらだけを使い、色は今の手描きのまま（街の配色を変えない）。
//   - 路面：約4.9m角でアスファルトの法線を繰り返し、路面と一緒に流す（scrollRoadDetail）。
//     濡れた路面の映り込みが粒立ち、粗さのむら（水たまり状）で照りがまだらになる。
//   - 窓のある壁（applyFacadeMapping の材質）：壁だけにコンクリートの法線と粗さを掛ける（ガラスには掛けない）。
//     貼り方は実寸（facadeMapping.js の vFacadeDetail。壁は横の位置と高さ、屋上は x・z）。
//   - 共有のコンクリート（高架・構造物）：手描きの凹凸（bumpMap）を法線に置き換える。
// 起動時に1回だけ読む（main.js の prepareRendering）。読めなければ何も変えない。
// 材質の onBeforeCompile は曲率などの既存の差し替えを包んでつなぐ。
// =========================================================================
import * as THREE from 'three';
import { roadMat } from './environment.js';
import { sharedMat } from './materials.js';
import { facadeMaterials, setFacadeMaterialHook } from './materials/facadeMapping.js';

const FILES = {
  asphaltNormal: 'assets/textures/asphalt025c_normal.jpg',
  asphaltRough: 'assets/textures/asphalt025c_rough.jpg',
  concreteNormal: 'assets/textures/concrete036_normal.jpg',
  concreteRough: 'assets/textures/concrete036_rough.jpg'
};
// 路面の繰り返し：幅 19.6m を4枚、長さ 580m を118枚（約4.9m角）
const ROAD_REPEAT = new THREE.Vector2(4, 118);
const ROAD_PER_METER = ROAD_REPEAT.y / 580;

let roadNormal = null;

function chainCompile(material, key, patch) {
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

function setupRoad(normal, rough) {
  for (const t of [normal, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.copy(ROAD_REPEAT);
    t.anisotropy = 8;
  }
  rough.offset = normal.offset; // 同じ位置を流す
  roadMat.normalMap = normal;
  roadMat.normalScale.set(0.55, 0.55);
  roadNormal = normal;
  chainCompile(roadMat, 'road_detail_v1', (shader) => {
    shader.uniforms.uRoadDetailRough = { value: rough };
    shader.fragmentShader = 'uniform sampler2D uRoadDetailRough;\n' + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      // 水たまり状のむら：粗いところはより粗く、滑らかなところはより鏡面に
      roughnessFactor *= mix(0.55, 1.45, texture2D(uRoadDetailRough, vNormalMapUv).g);`
    );
  });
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

let loadPromise = null;
export function loadSurfaceTextures() {
  if (loadPromise) return loadPromise;
  const loader = new THREE.TextureLoader();
  loadPromise = Promise.all(Object.values(FILES).map(url => loader.loadAsync(url))).then(([aN, aR, cN, cR]) => {
    // 法線・粗さはデータなので色空間の変換をしない（既定の NoColorSpace のまま）
    setupRoad(aN, aR);
    for (const t of [cN, cR]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    for (const m of facadeMaterials) setupFacade(m, cN, cR);
    // 後から作る街（js/cities.js の ensureCity）の窓の材質にも、作った時点で掛ける
    setFacadeMaterialHook(m => setupFacade(m, cN, cR));
    setupSharedConcrete(cN);
  }).catch((error) => {
    console.warn('Surface textures unavailable, keeping painted surfaces:', error);
  });
  return loadPromise;
}

// 路面と一緒にアスファルトを流す（main.js の roadTexture の更新と同じ dz）
export function scrollRoadDetail(dz) {
  if (roadNormal) roadNormal.offset.y = (roadNormal.offset.y + dz * ROAD_PER_METER) % 1;
}
