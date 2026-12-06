import * as THREE from 'three';
import { roundedBox, batchStaticModelParts } from './modelDetails.js';

const skinMats = [0xd9ac8d, 0xe5bea0, 0xbc8f70, 0xf0cbb1].map(color =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.82 }));
const coats = [0x9d805f, 0x81394d, 0x48666b, 0x535065, 0x34383e, 0xa08c68].map(color =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
const pants = new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.94 });
const hairMat = new THREE.MeshStandardMaterial({ color: 0x201c1b, roughness: 0.98 });
const shirtMat = new THREE.MeshStandardMaterial({ color: 0xc8c7bd, roughness: 0.95 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1c1a1c, roughness: 0.4, metalness: 0.05 });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x211e20, roughness: 0.5 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0x8e969c, roughness: 0.35, metalness: 0.8 });
const bagMat = new THREE.MeshStandardMaterial({ color: 0x3b2b25, roughness: 0.7 });

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function ellipsoid(parent, material, x, y, z, sx, sy, sz) {
  const geometry = new THREE.SphereGeometry(1, 10, 8);
  geometry.scale(sx, sy, sz);
  return mesh(parent, geometry, material, x, y, z);
}

function limb(material, length, top, bottom) {
  const group = new THREE.Group();
  mesh(group, new THREE.CylinderGeometry(top, bottom, length, 8), material, 0, -length / 2, 0);
  ellipsoid(group, material, 0, -0.02, 0, top, top, top);
  batchStaticModelParts(group);
  return group;
}

export function createPedestrian(index) {
  const person = new THREE.Group();
  const skin = skinMats[index % skinMats.length];
  const coat = coats[index % coats.length];
  const torso = new THREE.Group();
  torso.position.y = 1.08;
  const body = new THREE.CylinderGeometry(0.245, 0.18, 0.45, 10);
  body.scale(1, 1, 0.64);
  mesh(torso, body, coat, 0, 0.12, 0);
  ellipsoid(torso, coat, 0, 0.29, -0.01, 0.25, 0.105, 0.15);
  mesh(torso, roundedBox(0.105, 0.28, 0.02, 0.008), shirtMat, 0, 0.22, 0.144);
  for (const side of [-1, 1]) {
    const lapel = mesh(torso, roundedBox(0.075, 0.23, 0.025, 0.008), coat, side * 0.07, 0.22, 0.155);
    lapel.rotation.z = side * -0.3;
  }
  // 襟、ボタン、コートの裾。衣服ごとの形の差を付ける。
  mesh(torso, new THREE.CylinderGeometry(0.063, 0.067, 0.1, 8), skin, 0, 0.4, 0);
  for (let b = 0; b < 3; b++) ellipsoid(torso, eyeMat, 0.04, 0.12 - b * 0.09, 0.14, 0.012, 0.012, 0.009);
  if (index % 3 === 0) {
    const hem = new THREE.CylinderGeometry(0.18, 0.22, 0.29, 10);
    hem.scale(1, 1, 0.65);
    mesh(torso, hem, coat, 0, -0.22, 0);
  }
  batchStaticModelParts(torso);
  person.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.54, 0);
  ellipsoid(head, skin, 0, 0, 0, 0.105, 0.14, 0.11);
  ellipsoid(head, skin, 0, -0.06, 0.018, 0.085, 0.079, 0.085);
  for (const side of [-1, 1]) {
    ellipsoid(head, skin, side * 0.104, -0.012, 0, 0.019, 0.036, 0.025);
    ellipsoid(head, eyeMat, side * 0.037, 0.016, 0.099, 0.012, 0.007, 0.006);
  }
  ellipsoid(head, skin, 0, -0.012, 0.105, 0.021, 0.031, 0.032);
  const hair = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.64);
  // 額を開け、髪の球面が目・鼻を覆わない生え際にする。
  const hairPositions = hair.attributes.position;
  for (let v = 0; v < hairPositions.count; v++) {
    const z = hairPositions.getZ(v);
    if (z > 0.15) hairPositions.setY(v, Math.max(hairPositions.getY(v), 0.35));
  }
  hair.computeVertexNormals();
  hair.scale(0.116, index % 4 === 0 ? 0.165 : 0.145, 0.12);
  mesh(head, hair, hairMat, 0, 0.015, -0.015);
  if (index % 4 === 0) {
    for (const side of [-1, 1]) mesh(head, roundedBox(0.062, 0.026, 0.013, 0.005), eyeMat, side * 0.038, 0.016, 0.11);
  }
  batchStaticModelParts(head);
  torso.add(head);

  const legs = [], knees = [], feet = [], arms = [], elbows = [];
  for (const side of [-1, 1]) {
    const thigh = limb(pants, 0.42, 0.087, 0.066);
    thigh.position.set(side * 0.105, 0.89, 0);
    const shin = limb(pants, 0.39, 0.066, 0.048);
    shin.position.y = -0.42;
    const foot = new THREE.Group();
    foot.position.y = -0.39;
    mesh(foot, roundedBox(0.12, 0.085, 0.235, 0.035), shoeMat, 0, -0.02, 0.054);
    mesh(foot, roundedBox(0.123, 0.02, 0.24, 0.008), eyeMat, 0, -0.063, 0.054);
    batchStaticModelParts(foot);
    shin.add(foot); thigh.add(shin); person.add(thigh);
    legs.push(thigh); knees.push(shin); feet.push(foot);

    const upper = limb(coat, 0.27, 0.074, 0.057);
    upper.position.set(side * 0.25, 0.32, 0);
    upper.rotation.z = side * 0.055;
    const forearm = limb(coat, 0.25, 0.057, 0.044);
    forearm.position.y = -0.27;
    ellipsoid(forearm, skin, 0, -0.28, 0, 0.043, 0.065, 0.035);
    if (side === -1 && index % 3 !== 1) {
      mesh(forearm, roundedBox(0.075, 0.22, 0.28, 0.025), bagMat, 0.03, -0.43, 0.02);
      mesh(forearm, new THREE.TorusGeometry(0.035, 0.009, 4, 8, Math.PI), metalMat, 0.03, -0.3, 0.02);
    }
    batchStaticModelParts(forearm);
    upper.add(forearm); torso.add(upper);
    arms.push(upper); elbows.push(forearm);
  }
  const umbrella = new THREE.Group();
  const canopy = new THREE.SphereGeometry(0.7, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.36);
  canopy.scale(1, 0.38, 1);
  const fabric = coat.clone(); fabric.side = THREE.DoubleSide;
  mesh(umbrella, canopy, fabric, 0, 1.92, 0);
  mesh(umbrella, new THREE.CylinderGeometry(0.009, 0.009, 1.12, 6), metalMat, 0, 1.53, 0);
  batchStaticModelParts(umbrella);
  umbrella.position.set(0.26, 0, 0.18); umbrella.visible = false;
  person.add(umbrella);
  const scale = 0.94 + (index % 5) * 0.035;
  person.scale.setScalar(scale);
  person.userData = { dir: index % 3 === 0 ? 1 : -1, walkSpeed: 1.05 + index % 4 * 0.15,
    phase: index * 2.399, umbrella, legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1],
    knees, feet, elbows, torso, head, stride: 0.28 + index % 3 * 0.035 };
  return person;
}

export function animatePedestrian(person, elapsed) {
  const rig = person.userData;
  const phase = elapsed * rig.walkSpeed * 5.2 + rig.phase;
  const swing = Math.sin(phase);
  rig.legL.rotation.x = -swing * rig.stride;
  rig.legR.rotation.x = swing * rig.stride;
  rig.knees[0].rotation.x = 0.08 + Math.max(0, -swing) * 0.6;
  rig.knees[1].rotation.x = 0.08 + Math.max(0, swing) * 0.6;
  rig.feet[0].rotation.x = -rig.knees[0].rotation.x * 0.45;
  rig.feet[1].rotation.x = -rig.knees[1].rotation.x * 0.45;
  rig.armL.rotation.x = swing * 0.24;
  rig.armR.rotation.x = rig.umbrella.visible ? -0.2 : -swing * 0.21;
  rig.elbows[0].rotation.x = -0.16 - Math.max(0, swing) * 0.12;
  rig.elbows[1].rotation.x = rig.umbrella.visible ? -1.1 : -0.18 - Math.max(0, -swing) * 0.1;
  rig.torso.rotation.y = -swing * 0.045;
  rig.torso.rotation.x = 0.025;
  rig.head.rotation.y = swing * 0.018;
  person.position.y = 0.31 + Math.cos(phase * 2) * 0.012;
  person.rotation.z = swing * 0.008;
}
