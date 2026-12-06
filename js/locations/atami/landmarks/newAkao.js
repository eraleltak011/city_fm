// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildNewAkao(ctx) {
  const {
    sharedMat,
    createSignTexture,
    createOnsenHotelMaterial,
    makeHDRNeonMat,
    aviationBeaconMat,
    mergeGeos,
    addBoxToGeoList,
    atamiLandmarkGroup,
    signPlane,
    addMerged,
    rockMat,
    darkConcrete,
    warmGlass,
  } = ctx;
  const akaoFacade = createOnsenHotelMaterial('#ffcf8a');
  const akaoFacadeUpper = createOnsenHotelMaterial('#ff9a7a');
  const akaoRed = makeHDRNeonMat(0xff2a3a, 2.6);
  const newAkao = new THREE.Group();
  (() => {
    const g = newAkao;
    const SEG = 5;
    const SEG_LEN = 26;
    const concGeos = [];
    const balcGeos = [];
    const neonGeos = [];

    // 足元の断崖の岩盤
    const rockGeos = [];
    for (let i = 0; i < 18; i++) {
      const geo = new THREE.IcosahedronGeometry(7 + (i % 4) * 2, 0);
      geo.scale(1.3, 0.8, 1.1);
      geo.translate(-30 - (i % 3) * 14, -8 + (i % 2) * 2, -70 + i * 8.5);
      rockGeos.push(geo);
    }
    addMerged(g, rockGeos, rockMat);

    for (let s = 0; s < SEG; s++) {
      const zc = (s - (SEG - 1) / 2) * SEG_LEN;
      const u = zc / (SEG_LEN * (SEG - 1) / 2);   // -1〜1
      const bulge = -5 * (1 - u * u);             // 中央ほど海側へ張り出す弧
      const seg = new THREE.Group();
      seg.position.set(bulge, 0, zc);
      seg.rotation.y = u * 0.09;

      // 下層（海面〜道路レベル）：奥行きのある客室棟
      const lowD = 26;
      const lowH = 16;
      const low = new THREE.Mesh(new THREE.BoxGeometry(lowD, lowH, SEG_LEN - 0.6), akaoFacade);
      low.position.set(-22 - lowD / 2, -3.2 + lowH / 2, 0);
      // 上層（道路より上に立ち上がる）：セットバックした客室棟
      const upD = 15;
      const upH = 17;
      const up = new THREE.Mesh(new THREE.BoxGeometry(upD, upH, SEG_LEN - 0.6), s === 2 ? akaoFacadeUpper : akaoFacade);
      up.position.set(-21 - upD / 2, -3.2 + lowH + upH / 2, 0);
      seg.add(low, up);

      // 海側のバルコニー帯（各階）
      for (let fl = 1; fl < 5; fl++) {
        const y = -3.2 + fl * 3.2;
        addBoxToGeoList(balcGeos, 1.2, 0.22, SEG_LEN - 0.4, -22 - lowD - 0.6, y, 0);
        addBoxToGeoList(balcGeos, 0.08, 0.8, SEG_LEN - 0.4, -22 - lowD - 1.2, y + 0.5, 0);
      }
      for (let fl = 1; fl < 6; fl++) {
        const y = -3.2 + lowH + fl * 3.2;
        addBoxToGeoList(balcGeos, 1.0, 0.2, SEG_LEN - 0.4, -21 - upD - 0.5, y, 0);
        addBoxToGeoList(balcGeos, 0.08, 0.75, SEG_LEN - 0.4, -21 - upD - 1.0, y + 0.45, 0);
      }
      // 下層屋上のテラス（段々の屋上庭園）とネオン縁
      addBoxToGeoList(concGeos, lowD - upD + 0.6, 0.6, SEG_LEN - 0.4, -22 - upD - (lowD - upD) / 2, -3.2 + lowH + 0.3, 0);
      addBoxToGeoList(neonGeos, 0.16, 0.16, SEG_LEN - 0.4, -22 - lowD - 0.1, -3.2 + lowH + 0.75, 0);
      addBoxToGeoList(neonGeos, 0.16, 0.16, SEG_LEN - 0.4, -21 - upD - 0.1, -3.2 + lowH + upH + 0.6, 0);
      // 屋上パラペット
      addBoxToGeoList(concGeos, upD + 0.4, 0.9, SEG_LEN - 0.2, -21 - upD / 2, -3.2 + lowH + upH + 0.45, 0);

      const mb = mergeGeos(balcGeos.splice(0));
      if (mb) seg.add(new THREE.Mesh(mb, darkConcrete));
      const mc = mergeGeos(concGeos.splice(0));
      if (mc) seg.add(new THREE.Mesh(mc, darkConcrete));
      const mn = mergeGeos(neonGeos.splice(0));
      if (mn) seg.add(new THREE.Mesh(mn, akaoRed));
      g.add(seg);
    }

    const roofY = -3.2 + 16 + 17;
    // 屋上の大看板（道路側・海側の両面）
    const signTex = createSignTexture('HOTEL NEW AKAO', '#1a0406', '#ff3a48', '#ffd0d4', false);
    const frameGeos = [];
    addBoxToGeoList(frameGeos, 0.5, 7.6, 0.5, -26, roofY + 4, -16);
    addBoxToGeoList(frameGeos, 0.5, 7.6, 0.5, -26, roofY + 4, 16);
    addBoxToGeoList(frameGeos, 0.5, 0.5, 32.5, -26, roofY + 7.6, 0);
    addMerged(g, frameGeos, sharedMat.steel);
    const signRoad = signPlane(signTex, 32, 6.6);
    signRoad.rotation.y = Math.PI / 2;
    signRoad.position.set(-25.7, roofY + 4.2, 0);
    const signSea = signPlane(signTex, 32, 6.6);
    signSea.rotation.y = -Math.PI / 2;
    signSea.position.set(-26.3, roofY + 4.2, 0);
    g.add(signRoad, signSea);

    // 道路側の縦看板「ニューアカオ」
    const vSign = signPlane(createSignTexture('ニューアカオ', '#1a0406', '#ffffff', '#ff3a48', true, { subText: 'HOTEL' }), 3.2, 12.5);
    vSign.rotation.y = Math.PI / 2;
    vSign.position.set(-24.4, 7.5, 34);
    g.add(vSign);

    // 道路から館内へのエントランスブリッジ＆車寄せ（キャノピー下面が光る）
    const entGeos = [];
    addBoxToGeoList(entGeos, 16, 0.6, 14, -18.5, -0.3, 0);
    addBoxToGeoList(entGeos, 16, 0.5, 16, -18.5, 4.6, 0);
    [-7, 7].forEach(z => addBoxToGeoList(entGeos, 0.6, 4.6, 0.6, -11.6, 2.3, z));
    addMerged(g, entGeos, darkConcrete);
    const canopyGlow = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.08, 15.4), makeHDRNeonMat(0xffd9a0, 1.8));
    canopyGlow.position.set(-18.5, 4.32, 0);
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 12), warmGlass);
    lobby.position.set(-26.4, 2.0, 0);
    g.add(canopyGlow, lobby);

    // 海面レベルのプールデッキ（シアンに光るプール＆ストリングライト）
    const deckGeos = [];
    addBoxToGeoList(deckGeos, 18, 1.4, 60, -62, -2.7, 0);
    addMerged(g, deckGeos, darkConcrete);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 38), makeHDRNeonMat(0x18e6ff, 1.6));
    pool.position.set(-62, -1.95, 0);
    g.add(pool);
    const bulbGeos = [];
    for (let z = -28; z <= 28; z += 2) addBoxToGeoList(bulbGeos, 0.22, 0.22, 0.22, -70.5, 1.2 + Math.cos(z * 0.4) * 0.3, z);
    addMerged(g, bulbGeos, makeHDRNeonMat(0xffd27a, 2.4));

    // 航空障害灯
    [-40, 40].forEach(z => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aviationBeaconMat);
      b.position.set(-28, roofY + 1.4, z);
      g.add(b);
    });

    atamiLandmarkGroup.add(g);
  })();

  return { newAkao, akaoRed };
}
