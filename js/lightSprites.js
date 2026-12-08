// =========================================================================
// 小さな光の点の共通描画（遠くの車の灯火・屋上の航空障害灯・道路鋲）
//   1つの InstancedBufferGeometry（描画1回）。点ごとにワールド座標・色・大きさ・近距離のフェードを持ち、
//   毎フレーム配列を書き換えて commit(n) で送る（走行中に new しない）。
//   頂点シェーダーで道路のカーブに沿わせ、カメラへ向けて広げる。遠いほど少し大きくして見失わない。
//   加算合成で霧が効かないので、距離で自前に減衰させる。
// =========================================================================
import * as THREE from 'three';
import { scene } from './graphics.js';
import { courseUniforms, CURVE_GLSL } from './curvature.js';

export function createLightSprites(max, { falloff = 0.0016, grow = 0.012, renderOrder = 5, soft = 4.0 } = {}) {
  const geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1);
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 4); // rgb + 近距離フェードの開始距離
  const size = new Float32Array(max);
  const aPos = new THREE.InstancedBufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.InstancedBufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  const aSize = new THREE.InstancedBufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPos', aPos);
  geo.setAttribute('aColor', aCol);
  geo.setAttribute('aSize', aSize);
  geo.instanceCount = 0;
  const uniforms = { ...courseUniforms, uFalloff: { value: falloff }, uGrow: { value: grow }, uIntensity: { value: 1 }, uSoft: { value: soft } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `${CURVE_GLSL}
      attribute vec3 aPos; attribute vec4 aColor; attribute float aSize;
      uniform float uFalloff, uGrow, uIntensity;
      varying vec3 vColor; varying vec2 vUv;
      void main() {
        vec4 mv = viewMatrix * curveWorld(vec4(aPos, 1.0));
        float dist = -mv.z;
        mv.xy += position.xy * aSize * (1.0 + dist * uGrow);
        gl_Position = projectionMatrix * mv;
        float nearFade = aColor.w > 0.0 ? smoothstep(aColor.w, aColor.w + 60.0, dist) : 1.0;
        vColor = aColor.rgb * uIntensity * exp(-dist * uFalloff) * nearFade;
        vUv = position.xy;
      }`,
    fragmentShader: `
      uniform float uSoft;
      varying vec3 vColor; varying vec2 vUv;
      void main() {
        float d2 = dot(vUv, vUv) * 4.0;
        float a = exp(-d2 * uSoft) + exp(-d2 * 40.0) * 0.8;
        gl_FragColor = vec4(vColor * a, 1.0);
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  scene.add(mesh);
  return {
    mesh, pos, col, size, uniforms, max,
    set(i, x, y, z, r, g, b, s, nearFade = 0) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 4] = r; col[i * 4 + 1] = g; col[i * 4 + 2] = b; col[i * 4 + 3] = nearFade;
      size[i] = s;
    },
    commit(n) {
      geo.instanceCount = n;
      if (n) { aPos.needsUpdate = true; aCol.needsUpdate = true; aSize.needsUpdate = true; }
    }
  };
}
