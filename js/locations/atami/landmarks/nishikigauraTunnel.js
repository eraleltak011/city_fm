// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { ATAMI_LANDMARK_POS } from '../../../atamiSections.js';
import { createTunnel } from '../../../tunnelBuilder.js';
import { registerTunnel } from '../../../tunnelFx.js';

export function buildNishikigauraTunnel(ctx) {
  const {
    atamiLandmarkGroup,
    rockMat,
  } = ctx;
  const TUNNEL_LEN = ATAMI_LANDMARK_POS.tunnelEnd - ATAMI_LANDMARK_POS.tunnelStart;
  const nishikigauraTunnel = createTunnel({
    length: TUNNEL_LEN,
    wallStyle: 'concrete',
    portalText: 'NISHIKIGAURA TUNNEL',
    portalSub: '錦ヶ浦隧道',
    moundMat: rockMat,
    moundWidth: 26,
    moundHeight: 30,
    rockPortal: true,
    exitSigns: false
  });
  registerTunnel('atami', ATAMI_LANDMARK_POS.tunnelStart, ATAMI_LANDMARK_POS.tunnelEnd, 5);
  const atamiTunnelGroup = nishikigauraTunnel.group;
  atamiLandmarkGroup.add(atamiTunnelGroup);

  return { atamiTunnelGroup, nishikigauraTunnel, TUNNEL_LEN };
}
