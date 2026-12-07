// =========================================================================
// お台場主役③：海上の浮島に立つ巨大ロボット像「湾岸ガーディアン」（オリジナルデザイン）
//   既存作品のロボットの再現ではなく、港湾の作業機をモチーフにした独自の造形。
//   - 丸い兜に横一文字の発光バイザー、前後に走る1枚のとさか、側頭部のセンサーとアンテナ
//   - 樽形の胸と中央の発光コア、球形の肩当てと投光器、段の付いた腹部
//   - 角丸の装甲と球の関節、すねの裏の油圧シリンダー、つま先の分かれた大きな足
//   - 右手を高く挙げて走る車へ手を振るポーズ、背中の排気筒と冷却フィン
//   - 全身の発光ライン（シアン↔マゼンタでゆっくり呼吸）
//   部品は材質ごとに結合する（白・青緑・橙・関節・発光ライン・バイザー・浮島）。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { roundedBox } from '../../../modelDetails.js';
import { addTaperBeam, placeGeo } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildMechaStatue({ group }) {
  const mechaStatue = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xecf0f6, roughness: 0.3, metalness: 0.45,
    emissive: 0x3c4658, emissiveIntensity: 0.45 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x2a8f9a, roughness: 0.35, metalness: 0.5,
    emissive: 0x0b3238, emissiveIntensity: 0.5 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff7a2e, roughness: 0.4, metalness: 0.3,
    emissive: 0x4a1a00, emissiveIntensity: 0.6 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3a3f4c, roughness: 0.5, metalness: 0.75,
    emissive: 0x10131a, emissiveIntensity: 0.5 });
  const glowMat = makeHDRNeonMat(0x00e5ff, 2.1);  // 呼吸する発光ライン（update で色を変える）
  const visorMat = makeHDRNeonMat(0x7ff6ff, 2.6);
  const mechaPsychoMats = [glowMat];               // 互換：export 名は旧モデルのまま
  const L = { white: [], teal: [], orange: [], frame: [], glow: [], visor: [], island: [], rail: [] };
  // 角丸の箱（共有ジオメトリを複製してから置く）
  const rb = (k, w, h, d, r, x, y, z, rx = 0, ry = 0, rz = 0) => placeGeo(L[k], roundedBox(w, h, d, r).clone(), x, y, z, rx, ry, rz);
  const ball = (k, r, x, y, z, sx = 1, sy = 1, sz = 1) => placeGeo(L[k], new THREE.SphereGeometry(r, 14, 10), x, y, z, 0, 0, 0, sx, sy, sz);

  // 1. 浮島と展示ステージ（手すり・足元の照明）
  addCylinderToGeoList(L.island, 13, 15, 2.8, 24, 0, -2.0, 0);
  addCylinderToGeoList(L.island, 9.5, 10, 0.6, 24, 0, -0.3, 0);
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    addBoxToGeoList(L.rail, 0.08, 1.0, 0.08, Math.cos(a) * 12.6, 0.1, Math.sin(a) * 12.6);
  }
  {
    const ring = new THREE.TorusGeometry(12.6, 0.06, 4, 64);
    placeGeo(L.rail, ring, 0, 0.6, 0, Math.PI / 2);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    addCylinderToGeoList(L.glow, 0.35, 0.45, 0.3, 10, Math.cos(a) * 8.5, 0.15, Math.sin(a) * 8.5);
  }

  // 2. 脚（左右）：足・足首・すね・膝・もも・股関節
  for (const s of [-1, 1]) {
    const x = s * 2.9;
    rb('white', 2.6, 1.0, 3.4, 0.25, x, 0.5, 0.1);
    rb('teal', 1.1, 0.8, 1.4, 0.2, x - 0.65, 0.42, 2.25);           // つま先（2つに分かれる）
    rb('teal', 1.1, 0.8, 1.4, 0.2, x + 0.65, 0.42, 2.25);
    rb('frame', 1.4, 0.8, 1.0, 0.2, x, 0.45, -1.9);                  // かかと
    ball('frame', 0.9, x, 1.6, 0);                                    // 足首
    rb('white', 2.2, 4.6, 2.4, 0.4, x, 4.0, 0.05);                    // すね
    rb('teal', 1.6, 3.6, 0.5, 0.2, x, 4.2, 1.3, -0.08);               // すねの前板
    rb('orange', 2.3, 0.45, 2.5, 0.15, x, 2.2, 0.05);                 // すねの裾の帯
    for (const dx of [-0.55, 0.55]) {
      // すねの裏の油圧シリンダー（太い筒と細いロッド）
      addTaperBeam(L.frame, V(x + dx, 2.0, -1.3), V(x + dx, 4.4, -1.45), 0.26, 0.26, 8);
      addTaperBeam(L.white, V(x + dx, 4.4, -1.45), V(x + dx, 6.4, -1.2), 0.12, 0.12, 6);
    }
    addBoxToGeoList(L.glow, 0.12, 3.0, 0.5, x + s * 1.12, 4.2, 0.1);  // すね外側の発光ライン
    ball('frame', 1.0, x, 6.8, 0);                                    // 膝
    rb('orange', 1.6, 1.5, 0.8, 0.3, x, 6.95, 1.05, 0.15);            // 膝当て
    rb('white', 2.3, 3.8, 2.5, 0.45, x, 9.2, 0);                      // もも
    rb('teal', 0.5, 3.0, 1.9, 0.18, x + s * 1.2, 9.2, 0);             // もも外側の板
    addBoxToGeoList(L.glow, 0.1, 2.4, 0.3, x + s * 1.48, 9.2, 0);
    ball('frame', 1.1, s * 2.4, 11.3, 0);                             // 股関節
  }

  // 3. 腰・腹
  rb('frame', 4.4, 1.6, 2.8, 0.4, 0, 11.6, 0);
  rb('teal', 5.4, 1.0, 3.4, 0.35, 0, 12.5, 0);                        // 腰のベルト
  addCylinderToGeoList(L.glow, 0.42, 0.42, 0.2, 14, 0, 12.5, 1.72, Math.PI / 2);  // ベルトの留め具
  for (const [y, w] of [[13.3, 3.6], [14.0, 3.8], [14.7, 4.0]]) {
    rb('frame', w, 0.55, 2.5, 0.2, 0, y, 0);                          // 段の付いた腹部
    addBoxToGeoList(L.glow, w - 0.6, 0.08, 0.1, 0, y + 0.34, 1.22);
  }

  // 4. 胸：樽形の胴・中央のコア・吸気口・襟
  rb('white', 6.0, 3.4, 3.9, 0.7, 0, 16.6, 0);
  rb('teal', 4.2, 1.2, 0.6, 0.25, 0, 17.6, 1.85);
  addCylinderToGeoList(L.glow, 0.75, 0.75, 0.25, 18, 0, 16.2, 2.0, Math.PI / 2);   // 発光コア
  placeGeo(L.orange, new THREE.TorusGeometry(0.95, 0.16, 6, 20), 0, 16.2, 2.02);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) rb('frame', 1.1, 0.16, 0.3, 0.05, s * 1.9, 15.6 + k * 0.35, 1.95);  // 吸気口のルーバー
  }
  rb('frame', 3.6, 0.8, 3.0, 0.25, 0, 18.6, -0.1);

  // 5. 肩：球形の肩当て・橙の帯・投光器
  for (const s of [-1, 1]) {
    ball('white', 1.9, s * 4.3, 17.4, 0, 1, 0.9, 1.05);
    placeGeo(L.orange, new THREE.TorusGeometry(1.75, 0.16, 6, 24), s * 4.3, 17.15, 0, Math.PI / 2, 0, s * 0.25);
    addCylinderToGeoList(L.frame, 0.32, 0.32, 0.6, 10, s * 4.3, 19.2, 0.6, 0.6);
    addCylinderToGeoList(L.visor, 0.26, 0.26, 0.08, 10, s * 4.3, 19.37, 0.86, 0.6);
  }

  // 6. 腕：右（-x）は高く挙げて手を振る、左（+x）は下ろして拳を握る
  {
    const sh = V(-4.6, 16.6, 0.1), el = V(-7.0, 16.4, 0.9), wr = V(-7.5, 19.9, 1.5);
    addTaperBeam(L.teal, sh, el, 0.85, 0.72, 12);
    ball('frame', 0.85, el.x, el.y, el.z);
    addTaperBeam(L.white, el, wr, 1.0, 0.85, 12);
    addTaperBeam(L.glow, V(el.x - 0.95, el.y + 0.4, el.z + 0.1), V(wr.x - 0.82, wr.y - 0.5, wr.z - 0.1), 0.08, 0.08, 4);
    // 開いた手：手のひらと4本の指・親指
    rb('frame', 1.3, 1.3, 0.5, 0.15, wr.x - 0.15, wr.y + 0.85, wr.z + 0.15, -0.2, 0, 0.12);
    for (let f = 0; f < 4; f++) {
      const fx = wr.x - 0.6 + f * 0.32;
      addTaperBeam(L.frame, V(fx, wr.y + 1.45, wr.z + 0.1), V(fx - 0.2 + f * 0.12, wr.y + 2.45, wr.z - 0.1), 0.13, 0.1, 6);
    }
    addTaperBeam(L.frame, V(wr.x + 0.5, wr.y + 0.8, wr.z + 0.3), V(wr.x + 1.1, wr.y + 1.4, wr.z + 0.5), 0.15, 0.11, 6);
  }
  {
    const sh = V(4.6, 16.6, 0.1), el = V(5.2, 13.5, 0.5), wr = V(5.45, 10.6, 1.2);
    addTaperBeam(L.teal, sh, el, 0.85, 0.72, 12);
    ball('frame', 0.85, el.x, el.y, el.z);
    addTaperBeam(L.white, el, wr, 1.0, 0.85, 12);
    addTaperBeam(L.glow, V(el.x + 0.95, el.y - 0.3, el.z), V(wr.x + 0.85, wr.y + 0.5, wr.z), 0.08, 0.08, 4);
    rb('frame', 1.3, 1.3, 1.3, 0.35, wr.x, wr.y - 0.75, wr.z + 0.1);   // 拳
    rb('orange', 1.1, 0.35, 1.5, 0.12, el.x + 0.1, el.y - 0.9, el.z + 0.2, 0.1); // 前腕の帯
  }

  // 7. 首・頭：丸い兜・横一文字のバイザー・とさか・側頭部のセンサー
  addCylinderToGeoList(L.frame, 0.7, 0.85, 1.0, 12, 0, 19.3, 0);
  ball('white', 1.35, 0, 20.5, 0, 1, 0.95, 1.1);
  {
    // バイザー：兜の前面を横に巻く光の帯（前方 150°）
    const visor = new THREE.CylinderGeometry(1.33, 1.3, 0.42, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
    placeGeo(L.visor, visor, 0, 20.45, 0.05, 0, 0, 0, 1, 1, 1.12);
    rb('frame', 2.4, 0.18, 1.0, 0.06, 0, 20.75, 1.0);                   // バイザーの庇
  }
  rb('teal', 0.28, 0.75, 2.6, 0.1, 0, 21.65, -0.1);                     // 前後に走るとさか
  rb('orange', 0.3, 0.4, 0.6, 0.1, 0, 21.85, 1.1);
  rb('frame', 1.6, 0.5, 1.2, 0.2, 0, 19.75, 0.75);                      // 口元の装甲
  for (const s of [-1, 1]) {
    addCylinderToGeoList(L.frame, 0.45, 0.45, 0.5, 12, s * 1.38, 20.4, 0, 0, 0, Math.PI / 2);
    addCylinderToGeoList(L.glow, 0.22, 0.22, 0.06, 10, s * 1.65, 20.4, 0, 0, 0, Math.PI / 2);
    addTaperBeam(L.white, V(s * 1.45, 20.8, -0.2), V(s * 1.75, 22.6, -0.9), 0.08, 0.03, 4); // アンテナ
  }

  // 8. 背中：背負い箱・排気筒・冷却フィン
  rb('frame', 4.0, 4.0, 1.8, 0.4, 0, 16.4, -2.5);
  rb('teal', 3.2, 2.6, 0.4, 0.15, 0, 16.6, -3.45);
  for (const s of [-1, 1]) {
    addTaperBeam(L.white, V(s * 1.3, 17.4, -2.8), V(s * 1.45, 20.6, -3.4), 0.55, 0.45, 12);
    addCylinderToGeoList(L.glow, 0.36, 0.36, 0.1, 12, s * 1.46, 20.66, -3.41, -0.18);
  }
  for (let k = 0; k < 5; k++) addBoxToGeoList(L.frame, 3.0, 0.1, 0.6, 0, 14.9 + k * 0.32, -3.55);

  const mats = { white: whiteMat, teal: tealMat, orange: orangeMat, frame: frameMat, glow: glowMat, visor: visorMat,
    island: sharedMat.concrete, rail: sharedMat.silverMetal };
  for (const [k, list] of Object.entries(L)) {
    const g = mergeGeos(list);
    if (g) mechaStatue.add(new THREE.Mesh(g, mats[k]));
  }

  mechaStatue.rotation.y = 0.48;
  mechaStatue.position.set(-34, 0, -165);
  group.add(mechaStatue);

  return { mechaStatue, mechaPsychoMats };
}

// 発光ラインの呼吸（シアン ↔ マゼンタ）
export function updateMechaStatue({ mechaPsychoMats }, elapsed) {
  const k = 0.5 + 0.5 * Math.sin(elapsed * 1.1);
  mechaPsychoMats[0].color.setRGB(k * 1.0 * 2.1, (0.9 - k * 0.6) * 2.1, (1.0 - k * 0.2) * 2.1);
}
