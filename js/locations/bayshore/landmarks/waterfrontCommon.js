// お台場の追加景観専用。読み込み時には生成せず、街の組み立て時に共有する。
import * as THREE from 'three';
import { createSignTexture } from '../../../materials.js';
import { signPlane } from './common.js';

export function buildWaterfrontPalette() {
  const surface = (color, metalness = 0.12) => new THREE.MeshStandardMaterial({
    color, roughness: 0.65, metalness
  });
  return {
    ivory: surface(0xf6edcf), sail: new THREE.MeshStandardMaterial({ color: 0xfff5df,
      roughness: 0.8, side: THREE.DoubleSide }),
    coral: surface(0xd88f78), wood: surface(0xa87c56),
    teal: surface(0x348c99, 0.4), glass: surface(0x548fba, 0.55),
    roof: surface(0x426b79, 0.3), stone: surface(0xc5cec7),
    window: new THREE.MeshStandardMaterial({ color: 0x588eab, emissive: 0xffd89c,
      emissiveIntensity: 0.28, roughness: 0.3, metalness: 0.4 })
  };
}

export function addWaterfrontSign(group, text, y, width, x, z = 0, facing = -1) {
  const sign = signPlane(createSignTexture(text, '#123649', '#fff1cd', '#52ced4', false), width, 2.8);
  sign.position.set(x, y, z);
  sign.rotation.y = facing * Math.PI / 2;
  group.add(sign);
}
