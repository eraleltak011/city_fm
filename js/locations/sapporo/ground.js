// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeGeos } from '../../materials.js';
import { sapporoCourse } from '../../sapporoSections.js';

// 路肩の排雪の雪山：起伏のある断面を長さ方向に揺らし、ところどころ盛り上げる。
// 車道側の裾は排気と泥で灰色に汚す（頂点カラー）。端はなだらかに落とす。
function snowBankGeometry(side, length, z0, rand) {
  const NU = 10;
  const NV = Math.max(4, Math.ceil(length / 1.2));
  const table = Array.from({ length: 24 }, () => rand());
  const noise = (t) => {
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
    const a = table[((i % 24) + 24) % 24], b = table[(((i + 1) % 24) + 24) % 24];
    return a + (b - a) * u;
  };
  const off = rand() * 100;
  const pos = [], col = [], idx = [];
  for (let v = 0; v <= NV; v++) {
    const t = v / NV;
    const zz = z0 - t * length;
    const ends = Math.min(1, t * length / 3.0, (1 - t) * length / 3.0);
    const h = (0.5 + 0.28 * noise(off + v * 0.11) + 0.16 * noise(off * 2 + v * 0.45)) * Math.sqrt(Math.max(0, ends));
    const wide = 0.85 + 0.25 * noise(off * 3 + v * 0.17);
    const shift = (noise(off * 5 + v * 0.09) - 0.5) * 0.35;
    const dirt = 0.35 + 0.65 * noise(off * 7 + v * 0.3);
    for (let u = 0; u <= NU; u++) {
      const a = u / NU;
      const lump = 1 + (noise(off * 11 + v * 0.8 + u * 1.7) - 0.5) * 0.35;
      const y = Math.pow(Math.sin(Math.PI * a), 0.75) * h * lump;
      // a = 0 が車道側の裾
      const x = side * (10.7 + shift + (a - 0.5) * 1.9 * wide) ;
      pos.push(x, 0.12 + y, zz);
      const road = side > 0 ? 1 - a : a;
      const grime = Math.max(0, 1 - y / 0.35) * (0.4 + road * 0.6) * dirt;
      col.push(1 - grime * 0.42, 1 - grime * 0.44, 1 - grime * 0.4);
    }
  }
  for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) {
    const i = v * (NU + 1) + u;
    if (side > 0) idx.push(i, i + 1, i + NU + 1, i + 1, i + NU + 2, i + NU + 1);
    else idx.push(i, i + NU + 1, i + 1, i + 1, i + NU + 1, i + NU + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 雪のきらめき：雪面の固定の粒が、見る角度で一瞬だけ光る（街灯・ライトの下で効く）
function addSnowSparkle(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vSnowLocal;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSnowLocal = position;');
    shader.fragmentShader = 'varying vec3 vSnowLocal;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      {
        vec3 cell = floor(vSnowLocal * 14.0);
        float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 vd = normalize(vViewPosition);
        float tw = fract(h * 17.0 + dot(vd, vec3(5.3, 3.1, 4.7)) * 3.0);
        gl_FragColor.rgb += vec3(step(0.975, h) * smoothstep(0.86, 1.0, tw) * 1.6);
      }`);
  };
  mat.customProgramCacheKey = () => 'snow_sparkle_v1';
}

export function buildGround(ctx) {
  const {
    snowMat,
    groundMat,
    walkMat,
    curbMat,
    sapporoGroup,
    rand,
  } = ctx;
  const groundRuns = [];
  const SEG_PER_M = 1 / 8;
  const bankMat = snowMat.clone();
  bankMat.vertexColors = true;
  addSnowSparkle(bankMat);

  function buildGroundRun(len) {
    const g = new THREE.Group();
    const segs = Math.max(4, Math.ceil(len * SEG_PER_M));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, len, 1, segs), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.15, -len / 2);
    g.add(ground);

    const walkGeos = [];
    const curbGeos = [];
    [-1, 1].forEach(s => {
      const walk = new THREE.BoxGeometry(3.6, 0.36, len, 1, 1, segs);
      walk.translate(s * 11.8, 0.02, -len / 2);
      walkGeos.push(walk);
      const curb = new THREE.BoxGeometry(0.24, 0.42, len, 1, 1, segs);
      curb.translate(s * 9.95, 0.05, -len / 2);
      curbGeos.push(curb);
    });
    g.add(new THREE.Mesh(mergeGeos(walkGeos), walkMat));
    g.add(new THREE.Mesh(mergeGeos(curbGeos), curbMat));

    // 路肩の排雪：ベースの雪の帯＋不揃いな雪の塊（交差点ごとに切れ目）
    const snowGeos = [];
    const bankGeos = [];
    [-1, 1].forEach(s => {
      let z = 0;
      while (z < len - 4) {
        const blockLen = Math.min(len - z, 34 + rand() * 30);
        bankGeos.push(snowBankGeometry(s, blockLen - 6, -z, rand));
        z += blockLen;
      }
      const back = new THREE.BoxGeometry(1.4, 0.5, len, 1, 1, segs);
      back.translate(s * 13.4, 0.3, -len / 2);
      snowGeos.push(back);
    });
    g.add(new THREE.Mesh(mergeGeos(bankGeos), bankMat));
    g.add(new THREE.Mesh(mergeGeos(snowGeos), snowMat));
    return g;
  }

  sapporoCourse.collectRuns('ground', true).forEach(run => {
    const len = run.end - run.start;
    const g = buildGroundRun(len);
    sapporoGroup.add(g);
    groundRuns.push({ group: g, start: run.start, len });
  });

  return { groundRuns };
}
