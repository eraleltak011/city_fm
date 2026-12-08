// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { makeHDRNeonMat } from '../../../materials.js';

export function buildTerrainContext(ctx) {
  const atamiTerrainGroup = new THREE.Group();
  const SEG_PER_M = 1 / 8;
  const runs = [];

  function addRun(group, start, len) {
    atamiTerrainGroup.add(group);
    runs.push({ group, start, len });
  }

  // -------------------------------------------------------------------------
  // 共有マテリアル
  // -------------------------------------------------------------------------
  const seawallMat = new THREE.MeshStandardMaterial({ color: 0x1d1c2a, roughness: 0.8, metalness: 0.12 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xc9d4e6, roughness: 0.35, metalness: 0.7 });
  const seawallNeonMat = new THREE.MeshStandardMaterial({ color: 0x777568, roughness: 0.8 });
  const embankMat = new THREE.MeshStandardMaterial({ color: 0x15141f, roughness: 0.88, metalness: 0.1 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.95, metalness: 0.02, emissive: 0x0b0806, emissiveIntensity: 0.6 });
  const tetraMat = new THREE.MeshStandardMaterial({ color: 0x8b8a86, roughness: 0.9, metalness: 0.02, emissive: 0x15141a, emissiveIntensity: 0.5 });
  const surfFoamMat = new THREE.MeshBasicMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false });
  seawallMat.userData.daylight = { color: 0xe2ece8 };
  embankMat.userData.daylight = { color: 0xc3d5d0 };
  rockMat.userData.daylight = { color: 0x9cafa4 };
  tetraMat.userData.daylight = { color: 0xd8dfd1 };

  const promenadeMats = [];
  // 雨ムードでは路面・舗装を濡れた質感に
  function setAtamiWet(isWet) {
    for (let i = 0; i < promenadeMats.length; i++) promenadeMats[i].roughness = isWet ? 0.12 : 0.55;
  }

  function makePromenadeTexture(len) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2c2723';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 64) {
        const off = (y / 32) % 2 === 0 ? 0 : 32;
        ctx.fillStyle = Math.random() > 0.5 ? '#36302a' : '#302a25';
        ctx.fillRect(x + off + 2, y + 2, 60, 28);
      }
    }
    ctx.fillStyle = '#4d3a2c';
    ctx.fillRect(0, 0, 18, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, len / 4.8);
    tex.anisotropy = 8;
    return tex;
  }

  function extrudeProfile(points, len) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: len, steps: Math.ceil(len * SEG_PER_M), bevelEnabled: false });
    geo.translate(0, 0, -len);
    return geo;
  }

  // 岩肌らしい凹凸（道路から離れるほど大きく揺らす）
  function roughen(geo, xFrom, dir, amp) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const depth = Math.max(0, (x - xFrom) * dir);
      if (depth <= 0.2) continue;
      const n = Math.sin(z * 0.13) + Math.sin(z * 0.37 + 1.7) * 0.6 + Math.sin(z * 0.91 + x) * 0.25;
      pos.setX(i, x + dir * n * amp * Math.min(1, depth / 6));
      pos.setY(i, pos.getY(i) + Math.sin(z * 0.53 + x * 0.7) * 0.5 * Math.min(1, depth / 6));
    }
    geo.computeVertexNormals();
    return geo;
  }


  return {
    atamiTerrainGroup,
    SEG_PER_M,
    runs,
    addRun,
    seawallMat,
    railMat,
    seawallNeonMat,
    embankMat,
    rockMat,
    tetraMat,
    surfFoamMat,
    promenadeMats,
    setAtamiWet,
    makePromenadeTexture,
    extrudeProfile,
    roughen,
  };
}
