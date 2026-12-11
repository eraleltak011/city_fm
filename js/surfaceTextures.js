// 実写の表面テクスチャ（ambientCG、CC0。assets/textures/）：路面のアスファルトと、ビルの壁のコンクリート。
//   法線（凹凸）と粗さのむらだけを使い、色は今の手描きのまま（街の配色を変えない）。
//   - 路面：約4.9m角でアスファルトの法線を繰り返し、路面と一緒に流す（scrollRoadDetail）。
//     濡れた路面の映り込みが粒立ち、粗さのむら（水たまり状）で照りがまだらになる。
//   - 窓のある壁（applyFacadeMapping の材質）：壁だけにコンクリートの法線と粗さを掛ける（ガラスには掛けない）。
//     貼り方は実寸（facadeMapping.js の vFacadeDetail。壁は横の位置と高さ、屋上は x・z）。
//   - 共有のコンクリート（高架・構造物）：手描きの凹凸（bumpMap）を法線に置き換える。
// 起動時に1回だけ読む（main.js の prepareRendering）。読めなければ何も変えない。
// 材質の onBeforeCompile は曲率などの既存の差し替えを包んでつなぐ。
import * as THREE from 'three';
import { roadMat } from './environment.js';
import { chainCompile, applyWallDetail } from './materials/surfaceDetail.js';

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

let loadPromise = null;
export function loadSurfaceTextures() {
  if (loadPromise) return loadPromise;
  const loader = new THREE.TextureLoader();
  loadPromise = Promise.all(Object.values(FILES).map(url => loader.loadAsync(url))).then(([aN, aR, cN, cR]) => {
    // 法線・粗さはデータなので色空間の変換をしない（既定の NoColorSpace のまま）
    setupRoad(aN, aR);
    applyWallDetail(cN, cR);
  }).catch((error) => {
    console.warn('Surface textures unavailable, keeping painted surfaces:', error);
  });
  return loadPromise;
}

// 路面と一緒にアスファルトを流す（main.js の roadTexture の更新と同じ dz）
export function scrollRoadDetail(dz) {
  if (roadNormal) roadNormal.offset.y = (roadNormal.offset.y + dz * ROAD_PER_METER) % 1;
}
