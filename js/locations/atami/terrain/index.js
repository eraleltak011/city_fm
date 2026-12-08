// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { buildTerrainContext } from './common.js';
import { buildTerrainSurfaces } from './surfaces.js';
import { buildPromenadeFactory } from './promenade.js';
import { buildBeachFactory } from './beach.js';
import { buildCliffFactory } from './cliff.js';
import { buildCoastFactory } from './coast.js';
import { atamiCourse } from '../../../atamiSections.js';

export function buildAtamiTerrain(ctx) {
  Object.assign(ctx, buildTerrainContext(ctx));
  Object.assign(ctx, buildTerrainSurfaces(ctx));
  const { atamiTerrainGroup, runs, surfFoamMat, setAtamiWet } = ctx;
  const { buildPromenade } = buildPromenadeFactory(ctx);
  const { buildBeach } = buildBeachFactory(ctx);
  const { buildCliff } = buildCliffFactory(ctx);
  const { buildCoast } = buildCoastFactory(ctx);

  const promenadeRuns = [];
  atamiCourse.sections.forEach(sec => {
    if (sec.shore !== 'promenade' && sec.shore !== 'beach') return;
    const last = promenadeRuns[promenadeRuns.length - 1];
    if (last && last.end === sec.start) last.end = sec.end;
    else promenadeRuns.push({ start: sec.start, end: sec.end });
  });
  promenadeRuns.forEach(buildPromenade);
  atamiCourse.collectRuns('shore', 'beach').forEach(buildBeach);
  atamiCourse.collectRuns('shore', 'cliff').forEach(buildCliff);
  atamiCourse.collectRuns('shore', 'coast').forEach(buildCoast);

  function updateAtamiTerrain(lapD) {
    for (let i = 0; i < runs.length; i++) {
      const r = runs[i];
      atamiCourse.placeOnCourse(r.group, r.start, lapD, r.len + 60);
    }
  }

  return { atamiTerrainGroup, surfFoamMat, setAtamiWet, updateAtamiTerrain };
}
