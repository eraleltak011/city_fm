// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { buildLandmarkContext } from './common.js';
import { buildNewAkao } from './newAkao.js';
import { buildMoonTerrace } from './moonTerrace.js';
import { buildBayResort } from './bayResort.js';
import { buildNishikigauraTunnel } from './nishikigauraTunnel.js';

export function buildAtamiLandmarks(ctx) {
  const {
    atamiCourse,
    ATAMI_LANDMARK_POS,
  } = ctx;
  Object.assign(ctx, buildLandmarkContext(ctx));
  const { atamiLandmarkGroup } = ctx;
  const { newAkao, akaoRed } = buildNewAkao(ctx);
  const { moonTerrace, moonBellPivot } = buildMoonTerrace(ctx);
  const { bayResort, resortCrown } = buildBayResort(ctx);
  const { atamiTunnelGroup, nishikigauraTunnel, TUNNEL_LEN } = buildNishikigauraTunnel(ctx);

  const _c = new THREE.Color();
  function updateAtamiLandmarks(dt, elapsed, lapD) {
    const P = ATAMI_LANDMARK_POS;
    atamiCourse.placeOnCourse(newAkao, P.akao, lapD, 110);
    atamiCourse.placeOnCourse(moonTerrace, P.moonTerrace, lapD, 60);
    atamiCourse.placeOnCourse(bayResort, P.bayResort, lapD, 70);
    atamiCourse.placeOnCourse(atamiTunnelGroup, P.tunnelStart, lapD, TUNNEL_LEN + 60);
    nishikigauraTunnel.update(elapsed);

    if (moonTerrace.visible && moonBellPivot) moonBellPivot.rotation.x = Math.sin(elapsed * 2.2) * 0.25;
    if (bayResort.visible && resortCrown) {
      resortCrown.material.color.copy(_c.setHSL((elapsed * 0.04) % 1, 0.8, 0.62)).multiplyScalar(2.0);
    }
    if (newAkao.visible) {
      // 看板の縁ネオンがゆっくり呼吸
      const k = 0.75 + 0.25 * Math.sin(elapsed * 1.6);
      akaoRed.color.setRGB(2.6 * k, 0.42 * k, 0.55 * k);
    }
  }

  return { atamiLandmarkGroup, newAkao, moonTerrace, bayResort, atamiTunnelGroup, updateAtamiLandmarks };
}
