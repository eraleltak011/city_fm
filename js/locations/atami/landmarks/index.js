// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import { buildLandmarkContext } from './common.js';
import { buildNewAkao } from './newAkao.js';
import { buildMoonTerrace } from './moonTerrace.js';
import { buildBayResort } from './bayResort.js';
import { buildNishikigauraTunnel } from './nishikigauraTunnel.js';
import { atamiCourse, ATAMI_LANDMARK_POS } from '../../../atamiSections.js';

export function buildAtamiLandmarks(ctx) {
  Object.assign(ctx, buildLandmarkContext(ctx));
  const { atamiLandmarkGroup } = ctx;
  const { newAkao } = buildNewAkao(ctx);
  const { moonTerrace, moonBellPivot } = buildMoonTerrace(ctx);
  const { bayResort } = buildBayResort(ctx);
  const { atamiTunnelGroup, nishikigauraTunnel, TUNNEL_LEN } = buildNishikigauraTunnel(ctx);

  function updateAtamiLandmarks(dt, elapsed, lapD) {
    const P = ATAMI_LANDMARK_POS;
    atamiCourse.placeOnCourse(newAkao, P.akao, lapD, 110);
    atamiCourse.placeOnCourse(moonTerrace, P.moonTerrace, lapD, 60);
    atamiCourse.placeOnCourse(bayResort, P.bayResort, lapD, 70);
    atamiCourse.placeOnCourse(atamiTunnelGroup, P.tunnelStart, lapD, TUNNEL_LEN + 60);
    nishikigauraTunnel.update(elapsed);

    if (moonTerrace.visible && moonBellPivot) moonBellPivot.rotation.x = Math.sin(elapsed * 2.2) * 0.25;

  }

  return { atamiLandmarkGroup, newAkao, moonTerrace, bayResort, atamiTunnelGroup, updateAtamiLandmarks };
}
