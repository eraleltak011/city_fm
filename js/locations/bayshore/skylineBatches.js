// 遠景の輪郭・UV・材質を保ったまま、6クラスターを材質単位にまとめる。
// クラスターの視差とカーブ追従は、6個のオフセットをGPUへ渡して再現する。
import * as THREE from 'three';
import { mergeGeos } from '../../materials.js';

// クラスターの折り返し直前と、遠方で再登場する直後を連続的につなぐ。
export function skylineFadeAt(z, wrap, cutoff, fadeIn, fadeOut) {
  const smooth = (lo, hi, value) => {
    const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
    return t * t * (3 - 2 * t);
  };
  return smooth(cutoff - wrap, cutoff - wrap + fadeIn, z) * (1 - smooth(cutoff - fadeOut, cutoff, z));
}

export function batchSkyline(group, clusters, noCurveMeshes, wrap, cutoff, fadeIn, fadeOut) {
  const offsets = clusters.map(g => g.position.clone());
  const buckets = new Map();
  const remaining = [];
  const batches = [];
  // 隣接する3クラスターごとにまとめる。1つにまとめたときより視野外を切りやすい。
  const clustersPerBatch = 3;
  for (let index = 0; index < clusters.length; index++) {
    const cluster = clusters[index];
    for (const mesh of [...cluster.children]) {
      // 透明なサーチライトはソートと個別の回転を保つ。
      if (!mesh.isMesh || mesh.material.transparent) {
        if (mesh.isMesh) remaining.push(mesh);
        continue;
      }
      const geo = mesh.geometry;
      geo.setAttribute('skylineCluster', new THREE.Float32BufferAttribute(
        new Float32Array(geo.attributes.position.count).fill(index), 1
      ));
      geo.computeBoundingBox();
      if (!buckets.has(mesh.material)) buckets.set(mesh.material, new Map());
      const bucket = buckets.get(mesh.material);
      const segment = Math.floor(index / clustersPerBatch);
      if (!bucket.has(segment)) bucket.set(segment, []);
      bucket.get(segment).push({ geometry: geo, index, bounds: geo.boundingBox.clone() });
      cluster.remove(mesh);
    }
  }
  for (const [material, segments] of buckets) {
    const previousCompile = material.onBeforeCompile;
    const previousCacheKey = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      previousCompile.call(material, shader, renderer);
      shader.uniforms.skylineOffsets = { value: offsets };
      shader.vertexShader = `attribute float skylineCluster;\nuniform vec3 skylineOffsets[${clusters.length}];\nvarying float vSkylineFade;\n`
        + shader.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>
          vec3 skylineOffset = skylineOffsets[int(skylineCluster)];
          transformed += skylineOffset;
          vSkylineFade = smoothstep(${(cutoff - wrap).toFixed(1)}, ${(cutoff - wrap + fadeIn).toFixed(1)}, skylineOffset.z)
            * (1.0 - smoothstep(${(cutoff - fadeOut).toFixed(1)}, ${cutoff.toFixed(1)}, skylineOffset.z));`);
      // 半透明化による奥行きソートの崩れを避け、画面上の細かな点で被覆率を変える。
      shader.fragmentShader = 'varying float vSkylineFade;\n' + shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float skylineNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (skylineNoise >= vSkylineFade) discard;`
      );
    };
    material.customProgramCacheKey = () => `${previousCacheKey}|skyline-fade-${clusters.length}-${wrap}-${cutoff}-${fadeIn}-${fadeOut}`;
    material.needsUpdate = true;
    for (const parts of segments.values()) {
      const mesh = new THREE.Mesh(mergeGeos(parts.map(part => part.geometry)), material);
      mesh.name = 'bayshore-skyline-batch';
      // GPU上の移動を含む範囲を updateSkylineBounds が毎フレーム書き込む。
      mesh.geometry.boundingSphere = new THREE.Sphere();
      group.add(mesh);
      remaining.push(mesh);
      batches.push({ mesh, parts: parts.map(({ index, bounds }) => ({ index, bounds })), bounds: new THREE.Box3() });
    }
  }
  noCurveMeshes.splice(0, noCurveMeshes.length, ...remaining);
  const result = { offsets, batches, point: new THREE.Vector3() };
  updateSkylineBounds(result);
  return result;
}

// シェーダーと同じクラスタ移動量を使い、各バッチの安全な包含球を求める。
// 判定自体はThree.jsに任せるため、メインカメラと後方ミラーの両方に対応する。
export function updateSkylineBounds({ offsets, batches, point }) {
  for (const { mesh, parts, bounds } of batches) {
    bounds.makeEmpty();
    for (const part of parts) {
      const offset = offsets[part.index];
      bounds.expandByPoint(point.copy(part.bounds.min).add(offset));
      bounds.expandByPoint(point.copy(part.bounds.max).add(offset));
    }
    // 浮動小数点の丸めに余裕を持たせ、画面端での欠けを防ぐ。
    bounds.expandByScalar(0.1).getBoundingSphere(mesh.geometry.boundingSphere);
  }
}
