// 区間専用景観の共通ヘルパー（生成はしない。呼び出し側の順番で生成される）
import * as THREE from 'three';
import { createSignTexture, mergeGeos } from '../../../materials.js';

// 同じ材質のジオメトリを結合して1メッシュにする
export function merged(parent, geos, material) {
  const geometry = mergeGeos(geos);
  if (geometry) parent.add(new THREE.Mesh(geometry, material));
}

export function sign(parent, text, width, height, x, y, z, materialColor = '#133748') {
  const texture = createSignTexture(text, materialColor, '#fff4d4', '#86e7b3', false);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function streetSign(parent, text, width, height, x, y, z, color = '#37271c', side = 1) {
  const mesh = sign(parent, text, width, height, x, y, z, color);
  mesh.rotation.y = side * Math.PI / 2;
  return mesh;
}

// 周回距離 distance に固定配置する景観として登録する（更新は landmarks/index.js）
export function fixture(ctx, group, distance, behind = 180) {
  ctx.fixtures.push({ group, distance, behind });
  ctx.group.add(group);
}
