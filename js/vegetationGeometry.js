import * as THREE from 'three';
import { isMobileDevice } from './config.js';
import { mergeGeos } from './materials.js';

export function addBranch(list, x1, y1, z1, x2, y2, z2, baseRadius, tipRadius) {
  const direction = new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1);
  const geometry = new THREE.CylinderGeometry(tipRadius, baseRadius, direction.length(), 7);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), direction.normalize()));
  geometry.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  list.push(geometry);
}

export function createTreeTrunkGeometry() {
  const branches = [];
  addBranch(branches, 0,-0.9,0, 0.06,1.2,0.03, 0.18,0.085);
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4;
    const x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72;
    addBranch(branches, 0.03,0.6,0, x,1.95 + i % 2 * 0.23,z, 0.085,0.025);
    addBranch(branches, x,1.95 + i % 2 * 0.23,z, x * 1.35,2.24,z * 1.3, 0.027,0.008);
  }
  return mergeGeos(branches);
}

export function createTreeCrownGeometry() {
  const parts = [];
  const count = isMobileDevice ? 7 : 11;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const radius = i === 0 ? 0 : 0.68 + (i % 3) * 0.14;
    const geometry = new THREE.SphereGeometry(1, isMobileDevice ? 6 : 8, 6);
    const positions = geometry.attributes.position;
    // 輪郭を小刻みに崩し、均一な球面の塊に見えるのを避ける。
    for (let v = 0; v < positions.count; v++) {
      const x = positions.getX(v), y = positions.getY(v), z = positions.getZ(v);
      const noise = 1 + Math.sin(x * 9 + i) * Math.cos(z * 7 + y * 6) * 0.14;
      positions.setXYZ(v, x * noise, y * noise, z * noise);
    }
    const size = i === 0 ? 0.84 : 0.47 + (i % 3) * 0.09;
    geometry.scale(size, size * (0.9 + (i % 2) * 0.18), size);
    geometry.translate(Math.cos(angle) * radius, i === 0 ? 0.38 : 0.13 + Math.sin(i * 1.3) * 0.44,
      Math.sin(angle) * radius * 0.85);
    geometry.computeVertexNormals();
    parts.push(geometry);
  }
  return mergeGeos(parts);
}

// 葉軸は上へ弧を描いて先端で垂れ、両側の小葉は羽状に分かれる。
export function palmFrondGeometry(length, seed = 0) {
  const positions = [], uvs = [], indices = [];
  function vertex(x,y,z,u,v) {
    const index = positions.length / 3;
    positions.push(x,y,z); uvs.push(u,v); return index;
  }
  function stemY(t) { return Math.sin(t * Math.PI) * 0.42 - t * t * 0.72; }
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    vertex(t * length, stemY(t), -0.035 * (1 - t) - 0.005, t,0);
    vertex(t * length, stemY(t), 0.035 * (1 - t) + 0.005, t,1);
    if (i) { const n=i*2;indices.push(n-2,n-1,n, n-1,n+1,n); }
  }
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const reach = Math.pow(Math.sin(Math.PI * t), 0.7) * (0.42 + seed % 3 * 0.035);
    for (const side of [-1,1]) {
      const a=vertex(t*length,stemY(t),0,t,0.5);
      const b=vertex(t*length+0.2,stemY(t+0.03)-0.08,side*reach,t,side>0?1:0);
      const c=vertex(t*length+0.28,stemY(t+0.06),side*0.025,t+0.06,0.5);
      indices.push(a,b,c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}
