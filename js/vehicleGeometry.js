import * as THREE from 'three';
import { mergeGeos } from './materials.js';

// 下辺をタイヤの円に沿って切り抜いたボディ。左右からホイールが見える。
export function wheelArchBody(width, height, length) {
  const bottom = -height / 2;
  const top = height / 2;
  const cy = -0.18;
  const radius = 0.405;
  const dy = Math.max(-radius + 0.001, Math.min(radius - 0.001, bottom - cy));
  const dx = Math.sqrt(radius * radius - dy * dy);
  const angle = Math.asin(dy / radius);
  const shape = new THREE.Shape();
  shape.moveTo(-length / 2, bottom);
  for (const z of [-length / 2 + 1.07, length / 2 - 1.07]) {
    shape.lineTo(z - dx, bottom);
    shape.absarc(z, cy, radius, Math.PI - angle, angle, true);
  }
  shape.lineTo(length / 2, bottom);
  shape.lineTo(length / 2, top - 0.07);
  shape.lineTo(length / 2 - 0.12, top);
  shape.lineTo(-length / 2 + 0.12, top);
  shape.lineTo(-length / 2, top - 0.07);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: width - 0.04,
    bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10, steps: 1 });
  geometry.translate(0, 0, -(width - 0.04) / 2);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

export function slopedCabin(width, height, length, direction, van = false) {
  const front = direction * length / 2;
  const rear = -front;
  const topFront = front - direction * length * (van ? 0.08 : 0.22);
  const topRear = rear + direction * length * (van ? 0.06 : 0.16);
  const vertices = [
    -width / 2, 0, front, width / 2, 0, front,
    -width / 2, 0, rear, width / 2, 0, rear,
    -width * 0.45, height, topFront, width * 0.45, height, topFront,
    -width * 0.45, height, topRear, width * 0.45, height, topRear
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const faces = [0,1,5, 0,5,4, 2,6,7, 2,7,3, 0,4,6, 0,6,2,
    1,3,7, 1,7,5, 4,5,7, 4,7,6, 0,2,3, 0,3,1];
  // 前後方向によって面の巻き順も反転させる。
  if (direction < 0) for (let i = 0; i < faces.length; i += 3) {
    const temp = faces[i + 1]; faces[i + 1] = faces[i + 2]; faces[i + 2] = temp;
  }
  geometry.setIndex(faces);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0,0,1,0,0,0,1,0,0,1,1,1,0,1,1,1], 2));
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

export function cabinFrame(width, height, length, direction, van = false) {
  const parts = [];
  const front = direction * length / 2;
  const rear = -front;
  for (const side of [-1, 1]) {
    for (const [bottomZ, topZ] of [[front, front - direction * length * (van ? 0.08 : 0.22)],
      [rear, rear + direction * length * (van ? 0.06 : 0.16)]]) {
      const start = new THREE.Vector3(side * width / 2, 0, bottomZ);
      const end = new THREE.Vector3(side * width * 0.45, height, topZ);
      const delta = end.clone().sub(start);
      const geometry = new THREE.CylinderGeometry(0.035, 0.045, delta.length(), 6);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), delta.clone().normalize()));
      geometry.translate((start.x + end.x) / 2, height / 2, (start.z + end.z) / 2);
      parts.push(geometry);
    }
  }
  return mergeGeos(parts);
}
