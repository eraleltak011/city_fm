// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { makeHDRNeonMat, mergeGeos } from '../../../materials.js';
import { SAPPORO_LANDMARK_POS } from '../../../sapporoSections.js';

export function buildLandmarkContext(ctx) {
  const sapporoLandmarkGroup = new THREE.Group();
  const P = SAPPORO_LANDMARK_POS;

  function addMerged(parent, geos, mat) {
    const g = mergeGeos(geos);
    if (!g) return null;
    const m = new THREE.Mesh(g, mat);
    parent.add(m);
    return m;
  }

  // 2点を結ぶ円柱（鉄骨部材・アーチ部材）
  const _up = new THREE.Vector3(0, 1, 0);
  function addBeam(list, ax, ay, az, bx, by, bz, r, seg = 5) {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(r, r, len, seg);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, dir.normalize()));
    geo.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    list.push(geo);
  }

  function makeCanvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  // -------------------------------------------------------------------------
  // 共有マテリアル
  // -------------------------------------------------------------------------
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6eef8, roughness: 0.85, metalness: 0.0, emissive: 0x3a4a66, emissiveIntensity: 0.6 });
  // 雪像のプロジェクション照明（毎フレーム色相を変える）
  const sculptMat = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.8, metalness: 0.0, emissive: 0x6a7cff, emissiveIntensity: 0.6 });
  const towerOrangeMat = makeHDRNeonMat(0xff8a2a, 1.35);
  const towerWhiteMat = makeHDRNeonMat(0xfff1d6, 2.2);
  const woodWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f2f6, roughness: 0.6, metalness: 0.02, emissive: 0x8090b0, emissiveIntensity: 0.42 });
  const redRoofMat = new THREE.MeshStandardMaterial({ color: 0x8a2a2a, roughness: 0.55, metalness: 0.2, emissive: 0x3a0a0a, emissiveIntensity: 0.5 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8a3a2a, roughness: 0.85, metalness: 0.02, emissive: 0x401408, emissiveIntensity: 0.55 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x2a3a40, roughness: 0.5, metalness: 0.35, emissive: 0x0a1418, emissiveIntensity: 0.4 });
  const concMat = new THREE.MeshStandardMaterial({ color: 0x2a2c38, roughness: 0.85, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14151f, roughness: 0.85, metalness: 0.1 });
  const warmWinMat = makeHDRNeonMat(0xffcf8a, 1.7);
  const uplightMat = makeHDRNeonMat(0xffd9a0, 2.4);
  const arcLampMat = makeHDRNeonMat(0xbfe4ff, 2.6);
  const slopeLightMat = makeHDRNeonMat(0xf2f6ff, 2.2);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x0a1428, roughness: 0.12, metalness: 0.7, envMapIntensity: 1.6 });

  function uplight(parent, x, z, r = 0.5) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 10), uplightMat);
    m.position.set(x, 0.06, z);
    parent.add(m);
  }

  return { sapporoLandmarkGroup, P, addMerged, addBeam, makeCanvasTex, uplight, snowMat, sculptMat, towerOrangeMat, towerWhiteMat, woodWhiteMat, redRoofMat, brickMat, slateMat, concMat, darkMat, warmWinMat, uplightMat, arcLampMat, slopeLightMat, waterMat };
}
