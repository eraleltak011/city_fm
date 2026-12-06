// 新宿主役①：ゴジラ広場（シネマビルの屋上から身を乗り出す怪獣＋背びれチャージ＆放射熱線）
//   頭と下顎は横顔の輪郭を押し出して作り、鼻先へ向かって幅を絞る。首は太さの変わる管、
//   背びれは炎形の板を3列。チャージで背びれが根元から頭へ光り、顎が開いて熱線を吐く。
import * as THREE from 'three';
import {
  sharedMat,
  createSignTexture,
  shinjukuShopMats,
  makeHDRNeonMat,
  mergeGeos,
  addBoxToGeoList
} from '../../../materials.js';
import { addRoadLight } from '../../../roadGlow.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// 頭が走行中の視界（追従カメラ）に収まる高さに抑える
const CINEMA = { w: 24, h: 15, d: 24 };

// 鱗の凹凸（bumpMap）。暗い地に大小の鱗を散らす。
function createScaleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    const x = rand() * 256, y = rand() * 256, r = 2 + rand() * 7;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, '#d0d0d0');
    g.addColorStop(0.7, '#707070');
    g.addColorStop(1, '#303030');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

// 横顔の輪郭（x: 前方、y: 上）を幅 width で押し出し、x が大きいほど幅を絞る
function profileGeometry(points, width, taperFrom, taperTo, minScale) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.55, bevelSegments: 5, curveSegments: 8
  });
  geo.translate(0, 0, -width / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getX(i) - taperFrom) / (taperTo - taperFrom)));
    pos.setZ(i, pos.getZ(i) * (1 - (1 - minScale) * t * t));
  }
  // 側面は頂点を共有させて滑らかな陰影に（UV の継ぎ目＝輪郭の縁は角のまま残る）
  geo.deleteAttribute('normal');
  const smooth = mergeVertices(geo, 1e-4);
  smooth.computeVertexNormals();
  return smooth;
}

// 太さが変わる管（首・腕）
function taperedTube(points, r0, r1, segments = 24, radial = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, segments, 1, radial, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, center);
    const r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return { geo, curve };
}

// 炎形（楓の葉のようなギザギザ）の背びれ1枚。原点が根元、+y が外向き。
function finShape(size) {
  const p = [[-0.75, 0], [-0.95, 0.9], [-0.45, 0.85], [-0.7, 1.75], [-0.15, 1.45], [0.05, 2.7],
    [0.35, 1.5], [0.9, 1.95], [0.7, 0.95], [1.05, 0.8], [0.7, 0]];
  return new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x * size, y * size)));
}

export function buildGodzilla(ctx) {
  const godzillaPlaza = new THREE.Group();

  // ---- 1. シネマビル ----
  const cinema = new THREE.Mesh(new THREE.BoxGeometry(CINEMA.w, CINEMA.h, CINEMA.d), shinjukuShopMats[0]);
  cinema.position.set(0, CINEMA.h / 2, 0);
  const marqueeTex = createSignTexture('CINEMA 89 // SHINJUKU', '#1c0726', '#ffd166', '#ff3596', false);
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.6), new THREE.MeshBasicMaterial({ map: marqueeTex, toneMapped: false }));
  marquee.position.set(CINEMA.w / 2 + 0.2, 6.2, 0);
  marquee.rotation.y = Math.PI / 2;
  // 道路側の縦型映画ポスター3枚（上映中の作品）
  const posters = [['怪獣大決戦', '#120818', '#ffe9a8', '#00e5ff'], ['TOKYO 1989', '#1a0420', '#ffffff', '#ff2a8d'],
    ['真夜中の恋人', '#1c1002', '#fff6cc', '#ffb300']];
  posters.forEach(([text, bg, fg, border], k) => {
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.4), new THREE.MeshBasicMaterial({
      map: createSignTexture(text, bg, fg, border, true, { subText: 'NOW SHOWING' }), toneMapped: false }));
    poster.position.set(CINEMA.w / 2 + 0.25, 11.0, -7 + k * 7);
    poster.rotation.y = Math.PI / 2;
    godzillaPlaza.add(poster);
  });
  const conc = [], steel = [];
  // 屋上テラスのパラペットと手すり
  addBoxToGeoList(conc, 0.6, 1.4, CINEMA.d, CINEMA.w / 2 + 0.1, CINEMA.h + 0.7, 0);
  addBoxToGeoList(conc, CINEMA.w, 1.4, 0.6, 0, CINEMA.h + 0.7, -CINEMA.d / 2 + 0.2);
  addBoxToGeoList(conc, CINEMA.w, 1.4, 0.6, 0, CINEMA.h + 0.7, CINEMA.d / 2 - 0.2);
  addBoxToGeoList(steel, 0.08, 0.08, CINEMA.d - 0.4, CINEMA.w / 2 + 0.1, CINEMA.h + 1.7, 0);
  for (let pz = -10; pz <= 10; pz += 2.5) addBoxToGeoList(steel, 0.08, 0.8, 0.08, CINEMA.w / 2 + 0.1, CINEMA.h + 1.3, pz);
  // 1Fロビーの庇
  addBoxToGeoList(conc, 2.4, 0.4, CINEMA.d * 0.8, CINEMA.w / 2 + 1.2, 4.6, 0);
  godzillaPlaza.add(new THREE.Mesh(mergeGeos(conc), sharedMat.concrete));
  godzillaPlaza.add(new THREE.Mesh(mergeGeos(steel), sharedMat.silverMetal));
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, CINEMA.d * 0.7), makeHDRNeonMat(0xffc479, 1.6));
  lobby.position.set(CINEMA.w / 2 + 0.15, 2.2, 0);
  godzillaPlaza.add(cinema, marquee, lobby);

  // ---- 2. 怪獣 ----
  const scaleTex = createScaleTexture();
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x3a435c, roughness: 0.6, metalness: 0.25, bumpMap: scaleTex, bumpScale: 2.2,
    emissive: 0x112244, emissiveIntensity: 0.9
  });
  // 夜空に溶けないよう、輪郭（視線と接する面）を青白く光らせるリムライト。
  // 光源を足すと全材質のシェーダーが変わるので、この材質の中だけで足す。
  skinMat.defines = { KAIJU_RIM: 1 }; // 他の材質とシェーダーを共有しないための目印
  skinMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float kaijuRim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += vec3(0.12, 0.62, 1.0) * pow(kaijuRim, 2.6) * 1.8;`);
  };
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x15161c, roughness: 0.3, metalness: 0.8 });
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xf2efe0, roughness: 0.35, emissive: 0x2a2a20, emissiveIntensity: 0.4 });

  const body = new THREE.Group();
  body.position.set(1, 0, 0);
  godzillaPlaza.add(body);

  // 胸と肩（屋上から盛り上がる）
  const chestGeo = new THREE.SphereGeometry(1, 18, 14);
  chestGeo.scale(6.2, 4.6, 7.4);
  chestGeo.translate(2.5, CINEMA.h + 1.6, 0);
  // 首：胸から前上方へ伸び、頭の付け根で細くなる
  // 首は前へ大きく倒し、頭を道路側へ突き出す（近づいても視界に残る高さ）
  const neckPts = [new THREE.Vector3(-1.5, CINEMA.h + 1, 0), new THREE.Vector3(2.5, CINEMA.h + 6, 0),
    new THREE.Vector3(6.5, CINEMA.h + 8.6, 0), new THREE.Vector3(10, CINEMA.h + 9.4, 0)];
  const neck = taperedTube(neckPts, 5.2, 3.0);
  // 腕：肩からテラスの縁へ。手首から指が垂れ下がる
  const skinGeos = [chestGeo.toNonIndexed(), neck.geo.toNonIndexed()];
  const clawGeos = [];
  for (const side of [-1, 1]) {
    const arm = taperedTube([new THREE.Vector3(4, CINEMA.h + 2.5, side * 5.4),
      new THREE.Vector3(8, CINEMA.h + 2.2, side * 6.6), new THREE.Vector3(10.8, CINEMA.h + 1.3, side * 6.8)], 1.7, 1.15, 10, 10);
    skinGeos.push(arm.geo.toNonIndexed());
    for (const fz of [-1.1, 0, 1.1]) {
      const finger = new THREE.CylinderGeometry(0.42, 0.5, 2.6, 7);
      finger.rotateZ(-0.25);
      finger.translate(11.6, CINEMA.h + 0.1, side * 6.8 + fz);
      skinGeos.push(finger.toNonIndexed());
      const claw = new THREE.ConeGeometry(0.36, 1.3, 6);
      claw.rotateZ(Math.PI + 0.35);
      claw.translate(11.95, CINEMA.h - 1.6, side * 6.8 + fz);
      clawGeos.push(claw.toNonIndexed());
    }
  }
  body.add(new THREE.Mesh(mergeGeos(skinGeos), skinMat));
  body.add(new THREE.Mesh(mergeGeos(clawGeos), clawMat));

  // 頭（首の先。走ってくる車の方へ少し向けて見下ろす）
  const head = new THREE.Group();
  head.position.copy(neckPts[3]).add(new THREE.Vector3(0.6, 0.6, 0));
  head.rotation.set(0, -0.38, -0.12);
  body.add(head);
  const skull = profileGeometry([[-4, 1.6], [-2.4, 3.9], [1.2, 4.3], [3.3, 3.9], [4.1, 3.0], [6.3, 2.6], [8.6, 2.1],
    [9.4, 1.3], [9.1, 0.35], [5, 0.25], [1.4, 0], [-1.2, -1.4], [-3.6, -1.1]], 6.2, 2, 9.5, 0.5);
  head.add(new THREE.Mesh(skull, skinMat));
  // 下顎（蝶番 = (1.2, 0)。放射の間に大きく開く）
  const jaw = new THREE.Group();
  jaw.position.set(1.2, 0.1, 0);
  head.add(jaw);
  const jawGeo = profileGeometry([[0, 0], [3.8, -0.15], [7.2, -0.35], [7.6, -1.0], [7.0, -1.8], [3.2, -2.2], [-0.4, -2.0],
    [-1.6, -1.0]], 4.8, 1, 8, 0.55);
  jaw.add(new THREE.Mesh(jawGeo, skinMat));
  // 牙（上顎・下顎の縁にずらり）
  const upperTeeth = [], lowerTeeth = [];
  for (let k = 0; k < 7; k++) {
    const x = 3.4 + k * 0.82;
    const w = 2.6 * (1 - 0.5 * Math.pow(Math.min(1, (x - 2) / 7.5), 2));
    for (const s of [-1, 1]) {
      const up = new THREE.ConeGeometry(0.2, 0.85, 5);
      up.rotateZ(Math.PI);
      up.translate(x, -0.1, s * w * 0.95);
      upperTeeth.push(up.toNonIndexed());
      const lo = new THREE.ConeGeometry(0.18, 0.75, 5);
      lo.translate(x - 1.2 - 0.2, 0.15, s * w * 0.85);
      lowerTeeth.push(lo.toNonIndexed());
    }
  }
  head.add(new THREE.Mesh(mergeGeos(upperTeeth), teethMat));
  jaw.add(new THREE.Mesh(mergeGeos(lowerTeeth), teethMat));
  // 眉の下で光るアンバーの目
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), sharedMat.neonAmber);
    eye.scale.set(1.3, 0.6, 1);
    eye.position.set(3.7, 2.65, s * 2.35);
    head.add(eye);
  }
  // 口の中の光（チャージで強まる）
  const godzillaMouthGlow = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 10), makeHDRNeonMat(0x00e5ff, 0.2));
  godzillaMouthGlow.scale.set(2.2, 0.8, 1.2);
  godzillaMouthGlow.position.set(4.6, -0.6, 0);
  head.add(godzillaMouthGlow);

  // ---- 3. 背びれ（首の背に沿って3列。根元→頭の順に7段で光る）----
  const godzillaSpines = [];
  const finExtrude = { depth: 0.32, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1 };
  const tangent = new THREE.Vector3(), point = new THREE.Vector3();
  const STEPS = 7;
  for (let s = 0; s < STEPS; s++) {
    const t = 0.04 + s * 0.135;
    neck.curve.getPointAt(t, point);
    neck.curve.getTangentAt(t, tangent);
    const radius = 5.2 + (3.0 - 5.2) * t;
    const back = new THREE.Vector2(-tangent.y, tangent.x).normalize(); // 首の背側
    const angle = Math.atan2(back.y, back.x) - Math.PI / 2;
    const geos = [];
    for (const row of [-1, 0, 1]) {
      const size = (row === 0 ? 1.9 : 1.15) * (1.15 - t * 0.55);
      const geo = new THREE.ExtrudeGeometry(finShape(size), finExtrude);
      geo.translate(0, 0, -0.16);
      geo.rotateX(row * 0.38);
      geo.rotateZ(angle);
      const off = radius * (row === 0 ? 0.92 : 0.8);
      geo.translate(point.x + back.x * off, point.y + back.y * off, row * radius * 0.45);
      geos.push(geo); // ExtrudeGeometry は非インデックス
    }
    const mat = makeHDRNeonMat(0x00d9ff, 0.45);
    const mesh = new THREE.Mesh(mergeGeos(geos), mat);
    body.add(mesh);
    godzillaSpines.push({ mesh, mat });
  }

  // ---- 4. 放射熱線（芯の細い光＋外側の淡い光）----
  const beamLen = 140;
  const beamCore = new THREE.CylinderGeometry(0.7, 1.4, beamLen, 12, 1, true);
  beamCore.translate(0, beamLen / 2, 0);
  const beamGlow = new THREE.CylinderGeometry(2.0, 4.2, beamLen, 14, 1, true);
  beamGlow.translate(0, beamLen / 2, 0);
  const beamMat = (color, mult) => new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(mult), transparent: true, opacity: 0, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  });
  const godzillaBeam = new THREE.Group();
  godzillaBeam.add(new THREE.Mesh(beamCore, beamMat(0xe8ffff, 3.2)), new THREE.Mesh(beamGlow, beamMat(0x00c8ff, 2.0)));
  godzillaBeam.position.set(8.2, -0.6, 0);
  // 口から道路の上空へ（頭の座標系で前方やや上）
  godzillaBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0.32, 0).normalize());
  godzillaBeam.visible = false;
  head.add(godzillaBeam);

  // 広場のアップライト光柱×3本
  for (let b = -1; b <= 1; b++) {
    const pillar = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 58, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38b6ff, transparent: true, opacity: 0.05, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending })
    );
    pillar.position.set(b * 6, 29, b * 4);
    godzillaPlaza.add(pillar);
  }

  // 運転席から近づくと、斜めに振り向いた顔と映画館の正面が見える向き（+x＝道路、+z＝手前の車）
  godzillaPlaza.rotation.y = -0.55;
  godzillaPlaza.position.set(-46, 0, -210); // ルームミラーに隠れない角度まで道路から離す
  ctx.group.add(godzillaPlaza);
  const parts = { godzillaPlaza, godzillaSpines, godzillaBeam, godzillaMouthGlow, head, jaw, firing: 0 };
  // 熱線の青白い光を濡れた路面に映す（放射中だけ）
  addRoadLight(godzillaPlaza, CINEMA.w / 2, CINEMA.h + 14, 0, 0x7ff6ff, {
    edge: true, strength: 2.2, colorFn: out => { out.setHex(0x7ff6ff); return parts.firing; }
  });
  return parts;
}

// 背びれチャージ＆放射熱線サイクル（10秒周期）
export function updateGodzilla(parts, elapsed) {
  const { godzillaSpines, godzillaMouthGlow, godzillaBeam, head, jaw } = parts;
  const c = elapsed % 10.0;
  const charge = c > 4.2 && c < 6.4 ? (c - 4.2) / 2.2 : (c >= 6.4 && c < 8.4 ? 1.0 : 0.0);
  const firing = c >= 6.4 && c < 8.4;
  for (let s = 0; s < godzillaSpines.length; s++) {
    const thresh = s / godzillaSpines.length;
    const glow = charge > thresh ? 2.6 + (firing ? Math.sin(elapsed * 30 + s) * 0.5 : 0) : 0.42;
    godzillaSpines[s].mat.color.setHex(0x00e5ff).multiplyScalar(glow);
  }
  godzillaMouthGlow.material.color.setHex(0x00f0ff).multiplyScalar(firing ? 3.0 : charge * 1.5);
  // 顎：チャージで少し開き、放射で大きく開く。頭は放射の反動で持ち上がる。
  const open = firing ? 0.55 : charge * 0.18;
  jaw.rotation.z += (-open - jaw.rotation.z) * 0.2;
  head.rotation.z += ((firing ? 0.06 : -0.12 + Math.sin(elapsed * 0.7) * 0.03) - head.rotation.z) * 0.08;
  godzillaBeam.visible = firing;
  parts.firing = firing ? 1 : 0;
  if (firing) {
    const flicker = Math.sin(elapsed * 40) * 0.15;
    godzillaBeam.children[0].material.opacity = 0.85 + flicker;
    godzillaBeam.children[1].material.opacity = 0.35 + flicker;
    const w = 1.0 + Math.sin(elapsed * 30) * 0.12;
    godzillaBeam.scale.set(w, Math.min(1, (c - 6.4) * 4), w);
  }
}
