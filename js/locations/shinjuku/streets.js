// =========================================================================
// 新宿の街路：歩道テクスチャ・地盤・街区歩道・交差点（交差道路・横断歩道・
// 信号機・郵便ポスト・電話ボックス・青看板）
// =========================================================================
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { roundedBox, modelMats, treeCrownGeometry, mergeStaticGroup } from '../../modelDetails.js';
import { addRoadLight } from '../../roadGlow.js';
import { sharedMat, createSignTexture, signalMats, mergeGeos, addBoxToGeoList } from '../../materials.js';
import { state } from '../../state.js';
import { shinjukuSectionAt, wrapShinjuku, SHINJUKU_LAP, SHINJUKU_OGUARD_POSITION, SHINJUKU_SECTIONS } from '../../shinjukuSections.js';
import { buildStreetMaterials } from './materials.js';
import { markDetail, updateDetail } from './mobileLod.js';

// 新宿のループ配置：streetZ と周回距離から位置を復元する（他の街の加算方式とは別物）。
// 距離から復元するためエリア再入場時も街区と交差点が同期する。
export function wrapStreetZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
  if (obj.userData.streetZ === undefined) obj.userData.streetZ = obj.position.z;
  obj.position.z = frontLimit - ((frontLimit - obj.userData.streetZ - state.lapDistance) % span + span) % span;
}

// 歩道テクスチャ＆マテリアル・地盤・街区歩道
export function buildSidewalks(ctx) {
  const sidewalkTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#25263a';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    // 黄色い点字ブロック帯
    g.fillStyle = '#f2c94c';
    g.fillRect(42, 0, 22, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 56);
    return t;
  })();
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.55, metalness: 0.18 });

  // 新宿市街地ベースグラウンド（都市基盤アスファルト・暗渠地盤で隙間や水面露出を完全防止、道路と完全同期するZ96分割）
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 580, 1, 96),
    new THREE.MeshStandardMaterial({ color: 0x0c0b16, roughness: 0.85, metalness: 0.15 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.15, -240);
  ctx.group.add(ground);

  // 新宿・街区歩道＆縁石＆ガードレール（交差点4箇所 z=-30, -150, -270, -390 に完全に合わせた4街区独立グループ、Z16分割でカーブ完全追従）
  const blocks = [];
  const blockCenters = [-90, -210, -330, -450];
  const blockLen = 96.0;

  blockCenters.forEach(cz => {
    const bg = new THREE.Group();
    bg.position.z = cz;

    [-1, 1].forEach(side => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, blockLen, 1, 1, 16), sidewalkMat);
      walk.position.set(side * 13.4, 0.14, 0);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, blockLen, 1, 1, 16), sharedMat.concrete);
      curb.position.set(side * 9.85, 0.16, 0);
      bg.add(walk, curb);

      // ガードレールパイプ2段
      [0.58, 0.96].forEach(py => {
        const pipe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, blockLen, 1, 1, 16), sharedMat.silverMetal);
        pipe.position.set(side * 10.15, py, 0);
        bg.add(pipe);
      });

      // ガードレール支柱（8m間隔）
      for (let pz = -blockLen / 2 + 2; pz <= blockLen / 2 - 2; pz += 8) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 6), sharedMat.silverMetal);
        post.position.set(side * 10.15, 0.48, pz);
        bg.add(post);
      }

      // 本線の街灯（水銀灯の白。24mおき、片腕で車道へ張り出す）
      for (const pz of [-36, -12, 12, 36]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 8.6, 8), sharedMat.steel);
        pole.position.set(side * 10.55, 4.3, pz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), sharedMat.steel);
        arm.position.set(side * 9.5, 8.5, pz);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.4), sharedMat.neonWhite);
        head.position.set(side * 8.6, 8.42, pz);
        bg.add(pole, arm, head);
        addRoadLight(bg, side * 8.6, 8.42, pz, 0xeef4ff, { pool: true, strength: 0.75 });
      }
    });

    ctx.group.add(bg);
    mergeStaticGroup(bg);
    blocks.push(bg);
  });

  return { sidewalkTex, sidewalkMat, ground, blocks };
}

// ---- 街路設備（郵便ポスト・電話ボックス・歩行者信号） ----
function createMailbox(mats) {
  const mg = new THREE.Group();
  const box = new THREE.Mesh(roundedBox(0.55, 0.95, 0.45, 0.035), mats.mailboxMat);
  box.position.y = 0.58;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.06), sharedMat.concrete);
  slot.position.set(0, 0.88, 0.23);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.35, 8), sharedMat.concrete);
  base.position.y = 0.18;
  mg.add(box, slot, base);
  return mg;
}

function createPhoneBooth(mats) {
  const pg = new THREE.Group();
  const frameGeos = [], glassGeos = [], phoneGeos = [];
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
    addBoxToGeoList(frameGeos, 0.07, 2.3, 0.07, x, 1.15, z);
  }
  for (const y of [0.12, 0.8, 2.2]) {
    for (const z of [-0.5, 0.5]) addBoxToGeoList(frameGeos, 1.05, 0.07, 0.07, 0, y, z);
    for (const x of [-0.5, 0.5]) addBoxToGeoList(frameGeos, 0.07, 0.07, 1.05, x, y, 0);
  }
  // 三方のガラス＋入口ドア。フレームと中の電話機を実際に見通せる。
  for (const x of [-0.5, 0.5]) {
    const pane = new THREE.PlaneGeometry(0.92, 2.04);
    pane.rotateY(Math.PI / 2); pane.translate(x, 1.16, 0); glassGeos.push(pane);
  }
  for (const z of [-0.5, 0.5]) {
    const pane = new THREE.PlaneGeometry(0.92, 2.04);
    pane.translate(0, 1.16, z); glassGeos.push(pane);
  }
  addBoxToGeoList(frameGeos, 0.05, 1.9, 0.05, 0.16, 1.18, 0.51);
  addBoxToGeoList(frameGeos, 0.04, 0.32, 0.07, 0.27, 1.15, 0.55);
  addBoxToGeoList(phoneGeos, 0.32, 0.44, 0.22, 0, 1.2, -0.24);
  addBoxToGeoList(frameGeos, 0.36, 0.045, 0.3, 0, 0.95, -0.24);
  addBoxToGeoList(frameGeos, 0.08, 0.3, 0.08, -0.14, 1.22, -0.09);
  const frame = new THREE.Mesh(mergeGeos(frameGeos), mats.phoneBoothMat);
  const glass = new THREE.Mesh(mergeGeos(glassGeos), modelMats.boothGlass);
  const phone = new THREE.Mesh(mergeGeos(phoneGeos), mats.phoneMat);
  const roof = new THREE.Mesh(roundedBox(1.16, 0.2, 1.16, 0.045), mats.phoneBoothMat);
  roof.position.y = 2.35;
  pg.add(frame, glass, phone, roof);
  return pg;
}

function createPedSignal() {
  const sg = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.68, 0.24), sharedMat.steel);
  const pedR = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), signalMats.red);
  pedR.position.set(0, 0.16, 0.13);
  const pedG = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), signalMats.off);
  pedG.position.set(0, -0.16, 0.13);
  sg.add(box, pedR, pedG);
  return { sg, pedR, pedG };
}

// 新宿交差点（交差道路開口＆側道アスファルト・側道歩道・街灯・横断歩道・3灯＆歩行者信号機・郵便ポスト・電話ボックス・青看板）
export function buildIntersections(ctx, sidewalkMat) {
  const mats = buildStreetMaterials();
  const { crossRoadMat, crossCenterLineMat } = mats;
  const intersections = [];
  const districtNames = ['西新宿', '新宿駅西口', '新宿駅南口', '新宿三丁目', '歌舞伎町', '新宿大ガード西'];
  const districtSignMats = SHINJUKU_SECTIONS.map((section, i) => new THREE.MeshBasicMaterial({
    map: createSignTexture(districtNames[i], '#0c3f8a', '#ffffff', '#ffffff', false),
    side: THREE.DoubleSide, toneMapped: false
  }));
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();

    // 1. 左右に大きく開口して遠景へ抜ける交差道路アスファルト（本線道路上は空け、左右各幅38m × 奥行20.0mに配置）
    [-29, 29].forEach(cx => {
      const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(38, 20.0), crossRoadMat);
      crossRoad.rotation.x = -Math.PI / 2;
      crossRoad.position.set(cx, 0.012, 0);
      g.add(crossRoad);
    });

    // 交差道路の中央線（オレンジダブルライン）
    [-30, 30].forEach(cx => {
      const cLine = new THREE.Mesh(new THREE.PlaneGeometry(36, 0.24), crossCenterLineMat);
      cLine.rotation.x = -Math.PI / 2;
      cLine.position.set(cx, 0.032, 0);
      g.add(cLine);
    });

    // 交差道路の両サイド歩道（街並みの奥へと続く歩道ブロック）
    [-32, 32].forEach(cx => {
      [-11.5, 11.5].forEach(cz => {
        const sideWalk = new THREE.Mesh(new THREE.BoxGeometry(32, 0.34, 3.0), sidewalkMat);
        sideWalk.position.set(cx, 0.14, cz);
        g.add(sideWalk);
      });
    });

    // 交差道路の街灯（左右の路地を照らすネオン街灯）
    [-24, -38, 24, 38].forEach(lx => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.8, 6), sharedMat.steel);
      pole.position.set(lx, 2.9, -9.0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.35), lx < 0 ? sharedMat.neonCyan : sharedMat.neonAmber);
      head.position.set(lx, 5.7, -9.0);
      g.add(pole, head);
    });

    // 交差道路の停止線（左右車線）
    const stopLineL = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 6.2), sharedMat.neonWhite);
    stopLineL.rotation.x = -Math.PI / 2;
    stopLineL.position.set(-10.2, 0.035, -4.2);
    const stopLineR = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 6.2), sharedMat.neonWhite);
    stopLineR.rotation.x = -Math.PI / 2;
    stopLineR.position.set(10.2, 0.035, 4.2);
    g.add(stopLineL, stopLineR);

    // 左右交差道路の横断歩道ゼブラ
    [-11.0, 11.0].forEach(cx => {
      for (let z = -6.4; z <= 6.4; z += 1.8) {
        const sb = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.85), sharedMat.neonWhite);
        sb.rotation.x = -Math.PI / 2;
        sb.position.set(cx, 0.034, z);
        g.add(sb);
      }
    });

    // 交差点の4隅の角丸縁石（コーナーブロック）
    [
      [-9.85, -10.0], [-9.85, 10.0], [9.85, -10.0], [9.85, 10.0]
    ].forEach(([cx, cz]) => {
      const curbCorner = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.48), sharedMat.concrete);
      curbCorner.position.set(cx, 0.16, cz);
      g.add(curbCorner);
    });

    // 2. 本線横断歩道ゼブラ
    for (let x = -7.5; x <= 7.5; x += 2.15) {
      const zBar = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.6), sharedMat.neonWhite);
      zBar.rotation.x = -Math.PI / 2;
      zBar.position.set(x, 0.04, 0);
      g.add(zBar);
    }

    // 3. 信号柱＆車両用3灯ランプ＆歩行者用信号
    const lights = [];
    const pedLights = [];
    [-1, 1].forEach(s => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.8, 8), sharedMat.steel);
      pole.position.set(s * 10.2, 3.4, -3.2);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.16), sharedMat.steel);
      arm.position.set(s * 7.6, 6.2, -3.2);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 0.45), sharedMat.concrete);
      box.position.set(s * 5.6, 6.2, -3.2);
      const lG = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), signalMats.green); lG.position.set(s * 5.6 - 0.55, 6.2, -2.95);
      const lY = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), signalMats.off); lY.position.set(s * 5.6, 6.2, -2.95);
      const lR = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), signalMats.off); lR.position.set(s * 5.6 + 0.55, 6.2, -2.95);
      g.add(pole, arm, box, lG, lY, lR);
      lights.push({ lG, lY, lR });

      // 歩行者用縦型信号機
      const ped = createPedSignal();
      ped.sg.position.set(s * 10.2, 2.5, -3.2);
      ped.sg.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(ped.sg);
      pedLights.push(ped);

      // 街路樹
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.8, 6), modelMats.bark);
      trunk.position.set(s * 11.2, 1.4, 7.5);
      const foliage = new THREE.Mesh(treeCrownGeometry, modelMats.foliage);
      foliage.position.set(s * 11.2, 3.6, 7.5);
      foliage.scale.set(1.3, 1.4, 1.3);
      g.add(trunk, foliage);
    });

    // 4. 80s角地ストリートファニチャー（郵便ポスト＆緑の公衆電話ボックス）
    const mb = createMailbox(mats);
    mb.position.set(-10.5, 0.16, -9.0);
    const pb = createPhoneBooth(mats);
    pb.position.set(10.5, 0.16, -9.0);
    g.add(mb, pb);

    // 5. 交差点名青看板（スチール裏面フレーム付きで全角度対応）
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(5.7, 1.3, 0.12), sharedMat.steel);
    signBack.position.set(5.6, 7.15, -3.16);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.25), districtSignMats[0]);
    sign.position.set(5.6, 7.15, -3.09);
    g.add(signBack, sign);

    // 静的部品は材質ごとに結合。信号灯は左右が同じ位相なので、灯ごとに左右を1メッシュへまとめる。
    const [lG, lY, lR, pedR, pedG, districtSign, districtSignBack] = mergeStaticGroup(g, [
      lights.map(L => L.lG), lights.map(L => L.lY), lights.map(L => L.lR),
      pedLights.map(P => P.pedR), pedLights.map(P => P.pedG), [sign], [signBack]
    ]);
    g.position.z = -i * 120 - 30;
    g.userData = { lights: [{ lG, lY, lR }], pedLights: [{ pedR, pedG }], phaseOffset: i * 2.5, districtSign, districtSignBack };
    // スマホで遠いときは路面・横断歩道・信号の灯りだけ残す
    markDetail(g, [crossRoadMat, crossCenterLineMat, sharedMat.neonWhite, sidewalkMat], [lG, lY, lR, districtSign, districtSignBack]);
    // 信号の色を濡れた路面に映す（点いている灯の色を毎フレーム読む）
    const signalColor = (out) => {
      if (lG.material !== signalMats.off) out.setHex(0x00ffaa);
      else if (lY.material !== signalMats.off) out.setHex(0xffcc22);
      else out.setHex(0xff2244);
      return 1;
    };
    for (const s of [-1, 1]) addRoadLight(g, s * 5.6, 6.2, -3.0, 0xffffff, { colorFn: signalColor, strength: 0.9 });
    ctx.group.add(g);
    intersections.push(g);
  }
  return { intersections, districtSignMats };
}

// ---- 毎フレーム ----
export function updateSidewalks(blocks, dz, wrapLimit) {
  for (let i = 0; i < blocks.length; i++) wrapStreetZ(blocks[i], dz, CONFIG.LOOP_DEPTH, wrapLimit);
}

// 交差点のループ・区間名の青看板・信号の位相
export function updateIntersections(streets, elapsed, dz, wrapLimit) {
  const { intersections, districtSignMats } = streets;
  for (let i = 0; i < intersections.length; i++) {
    const inter = intersections[i];
    wrapStreetZ(inter, dz, CONFIG.LOOP_DEPTH, wrapLimit);
    updateDetail(inter, -inter.position.z);
    const section = shinjukuSectionAt(state.lapDistance - inter.position.z);
    inter.userData.districtSign.material = districtSignMats[SHINJUKU_SECTIONS.indexOf(section)];
    // 大ガード本体の案内と重なる前後の交差点名板を消し、信号と街路は残す。
    const courseD = state.lapDistance - inter.position.z;
    const guardOffset = wrapShinjuku(courseD - SHINJUKU_OGUARD_POSITION + SHINJUKU_LAP / 2) - SHINJUKU_LAP / 2;
    const showSign = Math.abs(guardOffset) > 100 && (!inter.userData.details || inter.userData.detailShown);
    inter.userData.districtSign.visible = showSign;
    inter.userData.districtSignBack.visible = showSign;
    const cyc = (elapsed + inter.userData.phaseOffset) % 10;
    const phase = cyc < 5.5 ? 'g' : (cyc < 7.0 ? 'y' : 'r');
    for (const L of inter.userData.lights) {
      L.lG.material = phase === 'g' ? signalMats.green : signalMats.off;
      L.lY.material = phase === 'y' ? signalMats.yellow : signalMats.off;
      L.lR.material = phase === 'r' ? signalMats.red : signalMats.off;
    }
    if (inter.userData.pedLights) {
      for (const P of inter.userData.pedLights) {
        P.pedG.material = phase === 'r' ? signalMats.green : signalMats.off;
        P.pedR.material = phase === 'r' ? signalMats.off : signalMats.red;
      }
    }
  }
}
