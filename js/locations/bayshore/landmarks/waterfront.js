import * as THREE from 'three';
import { sharedMat, addBoxToGeoList } from '../../../materials.js';
import { LANDMARK_COURSE_POS, placeOnCourse } from '../../../bayshoreSections.js';
import { addMerged } from './common.js';
import { buildWaterfrontPalette } from './waterfrontCommon.js';
import { buildDecks } from './decks.js';
import { buildMaritimeMuseum } from './maritime.js';
import { buildVenusQuarter } from './venus.js';
import { buildTelecomGate } from './telecom.js';
import { buildLighthouse } from './lighthouse.js';

export function buildWaterfront(ctx) {
  const palette = buildWaterfrontPalette();
  const landmarks = [
    { object: buildDecks(ctx, palette), coursePos: LANDMARK_COURSE_POS.decks, behind: 90 },
    { object: buildMaritimeMuseum(ctx, palette), coursePos: LANDMARK_COURSE_POS.maritime, behind: 90 },
    { object: buildLighthouse(ctx, palette), coursePos: LANDMARK_COURSE_POS.lighthouse, behind: 35 },
    { object: buildVenusQuarter(ctx, palette), coursePos: LANDMARK_COURSE_POS.venus, behind: 90 },
    { object: buildTelecomGate(ctx, palette), coursePos: LANDMARK_COURSE_POS.telecom, behind: 80 }
  ];
  // 左側は海を塞がず、歩道内に帆と腰掛けを点在させる（船の航路は空ける）。
  for (const coursePos of [1710, 2040, 2300, 2730]) {
    const g = new THREE.Group();
    g.name = 'odaiba-sail-promenade';
    const boxes = [], poles = [];
    addBoxToGeoList(boxes, 6, 0.3, 10, 0, -0.1, 0);
    addBoxToGeoList(boxes, 1, 0.5, 4, -2, 0.4, 2);
    addBoxToGeoList(poles, 0.14, 10, 0.14, 0, 5, 0);
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.5); shape.lineTo(0, 9.6); shape.quadraticCurveTo(2, 6, 3.5, 2); shape.closePath();
    const sailGeo = new THREE.ShapeGeometry(shape);
    sailGeo.rotateY(Math.PI / 2);
    // 両面を別ジオメトリで持たず、専用材質を街内で共有する。
    const sail = new THREE.Mesh(sailGeo, palette.sail);
    g.add(sail);
    addMerged(g, boxes, palette.wood); addMerged(g, poles, sharedMat.silverMetal);
    g.position.x = -17;
    ctx.group.add(g);
    landmarks.push({ object: g, coursePos, behind: 35 });
  }
  return { landmarks };
}

export function updateWaterfront({ landmarks }, lapD) {
  for (const { object, coursePos, behind } of landmarks) placeOnCourse(object, coursePos, lapD, behind);
}
