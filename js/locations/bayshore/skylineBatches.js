// 遠景の輪郭・UV・材質を保ったまま、6クラスターを材質単位にまとめる。
// クラスターの視差とカーブ追従は、6個のオフセットをGPUへ渡して再現する。
import * as THREE from 'three';
import { mergeGeos } from '../../materials.js';

export function batchSkyline(group, clusters, noCurveMeshes) {
  const offsets = clusters.map(g => g.position.clone());
  const buckets = new Map();
  const remaining = [];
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
      if (!buckets.has(mesh.material)) buckets.set(mesh.material, []);
      buckets.get(mesh.material).push(geo);
      cluster.remove(mesh);
    }
  }
  for (const [material, geometries] of buckets) {
    const previousCompile = material.onBeforeCompile;
    const previousCacheKey = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      previousCompile.call(material, shader, renderer);
      shader.uniforms.skylineOffsets = { value: offsets };
      shader.vertexShader = `attribute float skylineCluster;\nuniform vec3 skylineOffsets[${clusters.length}];\n`
        + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed += skylineOffsets[int(skylineCluster)];');
    };
    material.customProgramCacheKey = () => `${previousCacheKey}|skyline-batch-${clusters.length}`;
    material.needsUpdate = true;
    const mesh = new THREE.Mesh(mergeGeos(geometries), material);
    mesh.name = 'bayshore-skyline-batch';
    // 頂点をシェーダー内で動かすため、静止状態のboundsでは判定しない。
    mesh.frustumCulled = false;
    group.add(mesh);
    remaining.push(mesh);
  }
  noCurveMeshes.splice(0, noCurveMeshes.length, ...remaining);
  return offsets;
}
