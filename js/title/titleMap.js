// スタート画面専用のマップの作り込み。街そのものは走行画面の街とは別だが、部品は同じものを使う：
//   - 左岸のビル街：走行画面と同じ窓の材質（実寸貼り・窓の奥の部屋・点け消し）、外壁のフィン・庇・角柱、
//     基壇のロビー、屋上の設備・広告塔・航空障害灯、建物の量感（接地の暗がり・汚れ筋）
//   - 車：走行画面と同じ車体モデル（vehicleParts.js）を車種×部位ごとの InstancedMesh にまとめる
//   - 灯火のにじみと、濡れた路面に縦へ伸びる映り込み
//   - 夜景HDRIの映り込み（車の塗装・ガラス・窓）と、壁・路面の実写テクスチャ
// 走行画面の描画（js/graphics.js）には依存しない。生成は build… を呼んだときだけ。
// 毎フレームの update… では new しない（作り置きの Object3D / Color を使い回す）。
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import {
  sharedMat, aviationBeaconMat, rooftopChaseMats, officeTowerMats, bayshoreBuildMats, shinjukuShopMats,
  buildRooftopBillboard, createSignTexture, makeHDRNeonMat, mergeGeos, addBoxToGeoList, updateWindowLife,
} from '../materials.js';
import {
  addRooftopSilhouette, addPodiumFacade, addFacadeRelief2, facadeGrid, getLobbyGlassMat, createVehiclePaint, modelMats,
} from '../modelDetails.js';
import { buildPassengerParts } from '../vehicleParts.js';
import { applyMassShadeTo, setMassShadeMood } from '../materials/massShade.js';
import { applyWallDetail } from '../materials/surfaceDetail.js';
import { setCityReflections } from '../reflections.js';

const TEXTURES = {
  asphaltNormal: 'assets/textures/asphalt025c_normal.jpg',
  asphaltRough: 'assets/textures/asphalt025c_rough.jpg',
  concreteNormal: 'assets/textures/concrete036_normal.jpg',
  concreteRough: 'assets/textures/concrete036_rough.jpg',
};
const NIGHT_HDRI_URL = 'assets/hdri/shanghai_bund_1k.hdr';
// 夜景HDRIの明るさ（graphics.js と同じ考え方：実写は手描きより一桁明るいので絞り、芯は頭打ち）
const HDRI_GAIN = 0.16;
const HDRI_CAP = 6.0;

// 実写テクスチャと夜景HDRIを読む。読めなかったものは手描きのまま（null）。
export async function loadTitleAssets() {
  const loader = new THREE.TextureLoader();
  const [maps, hdri] = await Promise.all([
    Promise.all(Object.values(TEXTURES).map((url) => loader.loadAsync(url))).catch((error) => {
      console.warn('Title surface textures unavailable:', error);
      return null;
    }),
    new RGBELoader().loadAsync(NIGHT_HDRI_URL).catch((error) => {
      console.warn('Title night HDRI unavailable:', error);
      return null;
    }),
  ]);
  let asphalt = null;
  if (maps) {
    const [aN, aR, cN, cR] = maps;
    for (const t of [aN, aR]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    applyWallDetail(cN, cR);
    asphalt = { normal: aN, rough: aR };
  }
  return { asphalt, hdri };
}

// 夜景HDRIをエリアの空の色で染めて PMREM にし、車の塗装・ガラス・窓（reflections.js の登録）へ差す。
// シーン全体（コンクリートなど）にも弱く効かせる。HDRIがなければ空の色のグラデーションだけ。
export function buildTitleEnvironment(renderer, scene, hdri, skyColor, horizonColor) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const disposables = [];
  const tint = new THREE.Color(0xffffff).lerp(skyColor, 0.35).multiplyScalar(HDRI_GAIN);
  const gradient = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: skyColor.clone().multiplyScalar(0.25) }, hor: { value: horizonColor.clone().multiplyScalar(0.6) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(hor, top, smoothstep(-0.05, 0.6, h)); c *= mix(0.15, 1.0, smoothstep(-0.4, 0.02, h)); gl_FragColor = vec4(c, 1.0); }',
    }),
  );
  envScene.add(gradient);
  disposables.push(gradient.geometry, gradient.material);
  if (hdri) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(60, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: { map: { value: hdri }, tint: { value: tint }, cap: { value: HDRI_CAP } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform vec3 tint; uniform float cap; varying vec2 vUv;'
          + 'void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb * tint, vec3(cap)), 1.0); }',
        side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true,
      }),
    );
    dome.rotation.y = Math.PI * 0.5;
    envScene.add(dome);
    disposables.push(dome.geometry, dome.material);
  }
  const rt = pmrem.fromScene(envScene, 0.04);
  for (const d of disposables) d.dispose();
  pmrem.dispose();
  scene.environment = rt.texture;
  scene.environmentIntensity = 0.45;
  setCityReflections(rt.texture);
  return rt;
}

// 左岸のビル街
// 道路の左（x < 0）、ヤシ並木の奥に並ぶ。1周 LOOP_LEN のうち前半にビル街、後半は湾が開けて対岸の摩天楼が見える。
const DISTRICT = [
  // kind, 道路側の面の x, 奥行き（x）, 間口（z）, 高さ, 周回上の位置（z、0 が手前）, 材質番号
  ['shop', 52, 14, 16, 14, 0, 0],
  ['office', 56, 22, 26, 62, -24, 0],
  ['shop', 52, 12, 14, 18, -58, 1],
  ['hotel', 54, 20, 30, 44, -80, 0],
  ['shop', 52, 14, 12, 12, -118, 2],
  ['office', 58, 24, 28, 86, -138, 1],
  ['hotel', 54, 18, 24, 36, -176, 1],
  ['shop', 52, 14, 16, 22, -208, 3],
  ['office', 56, 22, 24, 54, -232, 0],
  ['hotel', 55, 22, 32, 50, -266, 2],
  ['shop', 52, 12, 14, 16, -306, 0],
  ['office', 60, 26, 30, 98, -330, 1],
];
const SHOP_SIGNS = ['喫茶 夜間飛行', 'DISCO J-TRIP', 'カラオケ 89', 'CAFE MIDNIGHT', 'レコード 湾岸', 'BAR NEON'];
const SIGN_COLORS = [['#160a24', '#ffffff', '#ff71ce'], ['#04162a', '#ffffff', '#01cdfe'], ['#1a1206', '#fff4dc', '#ffb830'], ['#061a12', '#eafff6', '#05ffa1']];

export function buildTitleDistrict(scene) {
  const lobbyMat = getLobbyGlassMat();
  const lightMat = makeHDRNeonMat(0xffd9a8, 1.5);
  const plinthMat = sharedMat.concrete;
  const buildings = [];
  const root = new THREE.Group();
  root.name = 'title-district';
  const signTextures = [];

  DISTRICT.forEach(([kind, faceX, depth, len, height, z, matIdx], i) => {
    const g = new THREE.Group();
    const cx = -(faceX + depth / 2);
    const lists = { conc: [], glass: [], metal: [], light: [], roof: [] };
    // 岸の基礎（海面から道路の高さまで）
    addBoxToGeoList(lists.conc, depth + 6, 7.2, len + 4, 0, -3.6, 0);

    const facadeMat = kind === 'office' ? officeTowerMats[matIdx % officeTowerMats.length]
      : kind === 'hotel' ? bayshoreBuildMats[matIdx % bayshoreBuildMats.length]
        : shinjukuShopMats[matIdx % shinjukuShopMats.length];
    const grid = facadeGrid(facadeMat);
    const podH = kind === 'shop' ? 0 : 5.2;
    const towerW = kind === 'shop' ? depth : depth - 2;
    const towerD = kind === 'shop' ? len : len - 3;

    // 窓の面（箱1つ）
    const tower = new THREE.Mesh(new THREE.BoxGeometry(towerW, height - podH, towerD), facadeMat);
    tower.position.y = podH + (height - podH) / 2;
    g.add(tower);

    const faces = [[1, 0], [0, 1]]; // 道路側と手前側
    if (podH > 0) {
      // 基壇：明るいロビーのガラス、柱型、胴帯、玄関の庇
      addBoxToGeoList(lists.conc, depth - 0.6, podH, len - 0.6, 0, podH / 2, 0);
      addPodiumFacade(lists, { w: depth - 0.6, d: len - 0.6, h: podH, faces, entrance: 0 });
    } else {
      // 1階の店先：明かりの点いたショーウィンドウと庇
      addBoxToGeoList(lists.glass, 0.1, 2.4, len - 2, depth / 2 + 0.06, 1.5, 0);
      addBoxToGeoList(lists.metal, 1.1, 0.14, len - 1, depth / 2 + 0.55, 3.0, 0);
      addBoxToGeoList(lists.light, 0.06, 0.05, len - 1.4, depth / 2 + 1.05, 2.92, 0);
    }
    // 外壁の凹凸：方立のフィン・庇・角の柱（窓テクスチャの柱間・階高にそろえる）
    addFacadeRelief2({ fins: kind === 'shop' ? null : lists.metal, ledges: lists.conc, corners: lists.conc }, {
      w: towerW, d: towerD, y0: podH, y1: height, faces, bay: grid.bay, floor: grid.floor,
      ledgeEvery: kind === 'office' ? 3 : 1, finDepth: 0.34, finW: 0.18, cornerSize: kind === 'shop' ? 0.5 : 0.9,
    });
    // 屋上：パラペット・機械室・室外機とアンテナ
    addBoxToGeoList(lists.conc, towerW + 0.3, 0.9, towerD + 0.3, 0, height + 0.45, 0);
    if (kind !== 'shop') addBoxToGeoList(lists.conc, towerW * 0.36, 3.2, towerD * 0.3, -towerW * 0.15, height + 1.6, -towerD * 0.12);
    addRooftopSilhouette(lists.roof, towerW - 1.4, towerD - 1.4, height + 0.9, i * 7 + 3);

    const meshes = [[lists.conc, plinthMat], [lists.glass, lobbyMat], [lists.metal, sharedMat.parapetCap], [lists.light, lightMat], [lists.roof, sharedMat.hvacBox]];
    for (const [list, mat] of meshes) {
      const geo = mergeGeos(list);
      if (geo) g.add(new THREE.Mesh(geo, mat));
    }

    // 看板：雑居ビルは縦の袖看板、ホテルは屋上の広告塔、高いビルは航空障害灯
    if (kind === 'shop') {
      const [bg, fg, border] = SIGN_COLORS[i % SIGN_COLORS.length];
      const tex = createSignTexture(SHOP_SIGNS[i % SHOP_SIGNS.length], bg, fg, border, true);
      signTextures.push(tex);
      const sh = Math.min(height - 4, 10);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, sh, 2.2), [
        new THREE.MeshBasicMaterial({ color: 0x0a0a12 }), new THREE.MeshBasicMaterial({ color: 0x0a0a12 }),
        new THREE.MeshBasicMaterial({ color: 0x0a0a12 }), new THREE.MeshBasicMaterial({ color: 0x0a0a12 }),
        new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
      ]);
      sign.rotation.y = Math.PI / 2; // 看板の面を道路の進行方向へ向ける
      sign.position.set(depth / 2 + 1.3, height - sh / 2 - 1.2, len * 0.25);
      g.add(sign);
    } else if (kind === 'hotel') {
      const bb = buildRooftopBillboard(Math.min(towerD * 0.8, 16), 6, i, Math.PI / 2 - 0.35);
      bb.position.set(towerW * 0.1, height + 0.9, 0);
      g.add(bb);
    }
    if (height > 50) {
      for (const sz of [-1, 1]) {
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), aviationBeaconMat);
        beacon.position.set(towerW / 2 - 0.6, height + 1.2, sz * (towerD / 2 - 0.6));
        g.add(beacon);
      }
    }

    g.position.set(cx, 0, z);
    root.add(g);
    buildings.push({ group: g, baseZ: z });
  });

  // 建物の量感（接地の暗がり・高さのグラデーション・夜の照り返し・縦の汚れ筋）
  setMassShadeMood('midnight');
  applyMassShadeTo(root);
  scene.add(root);

  const chaseBase = rooftopChaseMats.map((m) => m.color.clone());
  return { root, buildings, chaseBase, signTextures };
}

// 周回位置へ並べる（wrap は scene.js の wrapZ）、航空障害灯・広告塔の外枠・窓の点け消しを動かす
export function updateTitleDistrict(district, travel, time, wrap) {
  for (const b of district.buildings) {
    b.group.position.z = wrap(b.baseZ + travel);
  }
  const beacon = time % 1.2 < 0.75 ? 3.4 : 0.18;
  aviationBeaconMat.color.setRGB(beacon, 0.08 * beacon, 0.12 * beacon);
  const step = Math.floor(time * 7.2) % 4;
  for (let c = 0; c < rooftopChaseMats.length; c++) {
    const active = (c + step) % 4;
    const mult = active === 0 ? 1.2 : (active === 1 ? 0.6 : 0.15);
    rooftopChaseMats[c].color.copy(district.chaseBase[c]).multiplyScalar(mult);
  }
  updateWindowLife(time, 0.6);
}

// 車（走行画面と同じ車体モデル）
// 0: セダン / 1: クーペ / 2: タクシー / 3: 1BOX。車種×部位ごとに InstancedMesh 1つ。
const CAR_TYPES = 4;
const PAINT_COLORS = [0xe9e6df, 0x1d2333, 0x8c1f2b, 0xc7ccd4, 0x2e4d6e, 0xf2c14e, 0x5b2a4a, 0x101216];
const ROLE_OF = {
  paint: 'paint', stripe: 'paint', glass: 'glass', dark: 'dark', grille: 'dark', lantern: 'lens', cabin: 'dark',
  chrome: 'chrome', head: 'head', plate: 'lens', amber: 'amber', tail: 'tail', blinkL: 'amber', blinkR: 'amber',
};

export function buildTitleTraffic(scene, cars) {
  const mats = {
    paint: createVehiclePaint(0xffffff),
    glass: modelMats.glass,
    dark: new THREE.MeshStandardMaterial({ color: 0x0c0d12, roughness: 0.7, metalness: 0.2 }),
    chrome: sharedMat.silverMetal,
    head: makeHDRNeonMat(0xeef6ff, 2.6),
    tail: makeHDRNeonMat(0xff1a2c, 2.4),
    amber: makeHDRNeonMat(0xff9a2a, 1.2),
    lens: new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.5, metalness: 0.1, emissive: 0x2a2a2a }),
  };
  const perType = Array.from({ length: CAR_TYPES }, () => []);
  cars.forEach((c, i) => {
    c.index = i;
    c.type = i % CAR_TYPES;
    c.slot = perType[c.type].length;
    perType[c.type].push(c);
  });
  const types = [];
  for (let t = 0; t < CAR_TYPES; t++) {
    const { parts, info } = buildPassengerParts(t);
    const box = new THREE.Box3();
    for (const g of parts.paint) { g.computeBoundingBox(); box.union(g.boundingBox); }
    // タイヤ
    const W = box.max.x - box.min.x;
    for (const u of [info.wheelU, -info.wheelU]) {
      for (const s of [-1, 1]) {
        const tire = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14);
        tire.rotateZ(Math.PI / 2);
        tire.translate(s * (W / 2 - 0.06), 0.33, -u);
        parts.dark.push(tire);
        const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12);
        hub.rotateZ(Math.PI / 2);
        hub.translate(s * (W / 2 + 0.05), 0.33, -u);
        parts.chrome.push(hub);
      }
    }
    const byRole = {};
    for (const [key, list] of Object.entries(parts)) {
      const role = ROLE_OF[key];
      if (!role || !list.length) continue;
      (byRole[role] || (byRole[role] = [])).push(...list);
    }
    const count = Math.max(1, perType[t].length);
    const meshes = [];
    for (const [role, list] of Object.entries(byRole)) {
      const geo = mergeGeos(list);
      if (!geo) continue;
      const mesh = new THREE.InstancedMesh(geo, mats[role], count);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (role === 'paint') {
        const col = new THREE.Color();
        perType[t].forEach((c, k) => mesh.setColorAt(k, col.setHex(t === 2 ? 0xf0c419 : PAINT_COLORS[(c.slot * 3 + t) % PAINT_COLORS.length])));
      }
      scene.add(mesh);
      meshes.push(mesh);
    }
    types.push({ meshes, info, half: box.max.z, cars: perType[t] });
  }

  // 灯火のにじみ（テールは赤、対向のヘッドライトは白）と、濡れた路面に縦へ伸びる映り込み
  const N = cars.length * 2;
  const flareMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = uv; vCol = instanceColor;
        // 画面へ向けた板（中心だけ instanceMatrix から取る）
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float s = length(instanceMatrix[0].xyz);
        c.xy += position.xy * s;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vCol;
      void main(){
        vec2 p = vUv - 0.5; float d = length(p);
        float a = exp(-d * d * 46.0) + exp(-abs(p.y) * 70.0) * exp(-abs(p.x) * 6.0) * 0.35;
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
  });
  const flares = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), flareMat, N);
  const streakMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTravel: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vCol; varying vec3 vW;
      void main(){
        vUv = uv; vCol = instanceColor;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTravel;
      varying vec2 vUv; varying vec3 vCol; varying vec3 vW;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        // 根元（灯火の真下、v=1）から手前（v=0）へ伸びて薄れる。横は細く、縦は路面の凹凸でちらつく
        float along = vUv.y;
        float across = exp(-pow((vUv.x - 0.5) * 5.0, 2.0));
        float ripple = 0.65 + 0.35 * h(floor((vW.z - uTravel) * 2.6) + floor(vW.x * 3.0) * 7.1);
        float a = across * pow(along, 1.6) * ripple;
        gl_FragColor = vec4(vCol * a * 0.55, 1.0);
      }`,
  });
  const streakGeo = new THREE.PlaneGeometry(1, 1);
  streakGeo.rotateX(-Math.PI / 2);
  streakGeo.translate(0, 0, 0.5); // 根元（v=1）を原点に、+z（手前、v=0）へ伸ばす
  const streaks = new THREE.InstancedMesh(streakGeo, streakMat, N);
  const red = new THREE.Color(2.6, 0.18, 0.22);
  const white = new THREE.Color(1.5, 1.45, 1.7);
  cars.forEach((c, i) => {
    for (let k = 0; k < 2; k++) {
      flares.setColorAt(i * 2 + k, c.opp ? white : red);
      streaks.setColorAt(i * 2 + k, c.opp ? white : red);
    }
  });
  for (const m of [flares, streaks]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.renderOrder = 4;
    scene.add(m);
  }
  return { types, flares, streaks, streakMat, tmp: new THREE.Object3D() };
}

// 車の位置（c.x, c.z, c.opp）を全部の InstancedMesh へ書く
export function updateTitleTraffic(traffic, travel) {
  const o = traffic.tmp;
  for (const t of traffic.types) {
    for (const c of t.cars) {
      o.position.set(c.x, 0, c.z);
      o.rotation.set(0, c.opp ? Math.PI : 0, 0);
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      for (const m of t.meshes) m.setMatrixAt(c.slot, o.matrix);
    }
    for (const m of t.meshes) m.instanceMatrix.needsUpdate = true;
  }
  for (const t of traffic.types) {
    const { info, half } = t;
    for (const c of t.cars) {
      const i = c.index;
      // 手前（+z）を向く灯火：同方向はテール、対向はヘッドライト
      const lx = c.opp ? info.hlX : info.tailX;
      const ly = c.opp ? info.hlY : info.tailY;
      const lz = c.z + half + 0.08;
      for (let k = 0; k < 2; k++) {
        const x = c.x + (k === 0 ? -lx : lx);
        o.rotation.set(0, 0, 0);
        o.position.set(x, ly, lz);
        const fs = c.opp ? 2.6 : 1.1;
        o.scale.set(fs, fs, fs);
        o.updateMatrix();
        traffic.flares.setMatrixAt(i * 2 + k, o.matrix);
        // 映り込みは灯火の真下から手前へ。遠い車ほど長く伸びる（見かけの長さをそろえる）
        o.position.set(x, 0.03, lz);
        o.scale.set(c.opp ? 0.9 : 0.6, 1, (c.opp ? 9 : 6) + Math.min(14, -c.z * 0.02));
        o.updateMatrix();
        traffic.streaks.setMatrixAt(i * 2 + k, o.matrix);
      }
    }
  }
  traffic.flares.instanceMatrix.needsUpdate = true;
  traffic.streaks.instanceMatrix.needsUpdate = true;
  traffic.streakMat.uniforms.uTravel.value = travel;
}
