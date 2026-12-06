// =========================================================================
// お台場のペデストリアンデッキ（新宿の歩道橋を参考に、臨海副都心らしい幅広の白いデッキ）
//   運転席からは、遠くから青い行き先看板が近づき、ガラスの手すりと桁下の照明の下をくぐる。
//   右は歩道へ降りる階段、左は護岸プロムナードの展望テラスへつながる。
//   1基ぶんのジオメトリを作って全デッキで共有し、看板だけを個別に持つ。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, createSignTexture, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { placeOnCourse } from '../../../bayshoreSections.js';
import { addRoadLight } from '../../../roadGlow.js';
import { BAYSHORE_DECKS } from './layout.js';

const DECK_Y = 6.4;
const WIDTH = 7.0;      // 通路の幅（z）
const RIGHT_X = 15.2;   // 右端（右歩道の外側）
const LEFT_X = -21.5;   // 左端（護岸プロムナードの海側）
const STAIR_X = 13.0;
const STEPS = 20;

export function buildDecks({ group }) {
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xeef0ea, roughness: 0.55, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd8e8, roughness: 0.08, metalness: 0.4,
    transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  const underLightMat = makeHDRNeonMat(0xfff1d6, 1.7);
  const span = RIGHT_X - LEFT_X;
  const cx = (RIGHT_X + LEFT_X) / 2;

  const deck = [], steel = [], glass = [], lights = [], trimC = [], trimP = [];
  // 床版（中央が少し厚い箱桁）と両側の化粧板
  addBoxToGeoList(deck, span, 0.7, WIDTH, cx, DECK_Y, 0);
  addBoxToGeoList(deck, span, 0.35, WIDTH - 2, cx, DECK_Y - 0.5, 0);
  for (const s of [-1, 1]) {
    const z = s * (WIDTH / 2 + 0.05);
    addBoxToGeoList(deck, span, 0.9, 0.12, cx, DECK_Y + 0.1, z);
    // 桁の下端のネオン（手前はシアン、奥はピンク）
    addBoxToGeoList(s > 0 ? trimC : trimP, span, 0.08, 0.08, cx, DECK_Y - 0.4, s * (WIDTH / 2 + 0.1));
    // ガラスの手すりと笠木・支柱
    const pane = new THREE.PlaneGeometry(span, 1.1);
    pane.translate(cx, DECK_Y + 1.0, s * (WIDTH / 2 - 0.08));
    glass.push(pane);
    addBoxToGeoList(steel, span, 0.08, 0.1, cx, DECK_Y + 1.6, s * (WIDTH / 2 - 0.08));
    for (let x = LEFT_X + 0.5; x <= RIGHT_X - 0.4; x += 2.2) {
      addBoxToGeoList(steel, 0.06, 1.15, 0.06, x, DECK_Y + 1.0, s * (WIDTH / 2 - 0.08));
    }
  }
  // 橋脚（左右の路肩の外）：太い丸柱と梁
  for (const px of [-12.2, 12.2]) {
    for (const pz of [-2.1, 2.1]) addCylinderToGeoList(deck, 0.42, 0.48, DECK_Y - 0.3, 12, px, (DECK_Y - 0.3) / 2, pz);
    addBoxToGeoList(deck, 1.1, 0.6, WIDTH, px, DECK_Y - 0.55, 0);
  }
  // 桁下の照明（車道に光だまりを落とす）
  for (const lx of [-7, -2.3, 2.3, 7]) addBoxToGeoList(lights, 1.6, 0.06, 0.6, lx, DECK_Y - 0.7, 0);
  // 右：歩道へ降りる階段（手前 +z へ）
  {
    const run = 0.52, rise = DECK_Y / STEPS;
    for (let k = 0; k < STEPS; k++) {
      const y = DECK_Y - (k + 1) * rise;
      addBoxToGeoList(deck, 2.2, rise, run, STAIR_X, y + rise / 2, WIDTH / 2 + run * (k + 0.5));
    }
    const len = STEPS * run;
    const slope = Math.atan2(DECK_Y, len);
    const mid = WIDTH / 2 + len / 2;
    for (const e of [-1, 1]) {
      addBoxToGeoList(deck, 0.12, 0.8, Math.hypot(len, DECK_Y), STAIR_X + e * 1.15, DECK_Y / 2 + 0.1, mid, slope, 0, 0);
      addBoxToGeoList(steel, 0.06, 0.06, Math.hypot(len, DECK_Y), STAIR_X + e * 1.15, DECK_Y / 2 + 1.0, mid, slope, 0, 0);
    }
    addCylinderToGeoList(deck, 0.2, 0.22, DECK_Y / 2, 8, STAIR_X, DECK_Y / 4, mid);
  }
  // 左：プロムナードの展望テラス（デッキの端を少し広げ、海を向く手すりと柱）
  addBoxToGeoList(deck, 5.5, 0.6, WIDTH + 4, LEFT_X + 2.75, DECK_Y - 0.05, 0);
  for (const pz of [-(WIDTH / 2 + 1.6), WIDTH / 2 + 1.6]) {
    addCylinderToGeoList(deck, 0.3, 0.34, DECK_Y - 0.3, 10, LEFT_X + 2.6, (DECK_Y - 0.3) / 2, pz);
  }
  {
    const pane = new THREE.PlaneGeometry(WIDTH + 4, 1.1);
    pane.rotateY(Math.PI / 2);
    pane.translate(LEFT_X + 0.1, DECK_Y + 0.85, 0);
    glass.push(pane);
    addBoxToGeoList(steel, 0.1, 0.08, WIDTH + 4, LEFT_X + 0.1, DECK_Y + 1.45, 0);
  }
  // 左テラスの階段（プロムナードへ）
  {
    const run = 0.52, rise = DECK_Y / STEPS;
    for (let k = 0; k < STEPS; k++) {
      const y = DECK_Y - (k + 1) * rise;
      addBoxToGeoList(deck, 2.4, rise, run, LEFT_X + 4.0, y + rise / 2, WIDTH / 2 + 2 + run * (k + 0.5));
    }
  }
  // 頂部の照明柱（デッキの上から行き先を照らす）
  for (const lx of [-15, 0, 11]) {
    addCylinderToGeoList(steel, 0.08, 0.1, 3.4, 6, lx, DECK_Y + 2.0, -WIDTH / 2 + 0.3);
    addBoxToGeoList(lights, 0.8, 0.16, 0.5, lx, DECK_Y + 3.7, -WIDTH / 2 + 0.55);
  }
  const shared = {
    deck: mergeGeos(deck), steel: mergeGeos(steel), glass: mergeGeos(glass), lights: mergeGeos(lights),
    trimC: mergeGeos(trimC), trimP: mergeGeos(trimP)
  };

  const decks = BAYSHORE_DECKS.map(def => {
    const g = new THREE.Group();
    g.name = 'bayshore-ped-deck';
    const glassMesh = new THREE.Mesh(shared.glass, glassMat);
    glassMesh.renderOrder = 2;
    g.add(new THREE.Mesh(shared.deck, deckMat), new THREE.Mesh(shared.steel, sharedMat.silverMetal), glassMesh,
      new THREE.Mesh(shared.lights, underLightMat), new THREE.Mesh(shared.trimC, sharedMat.neonCyan),
      new THREE.Mesh(shared.trimP, sharedMat.neonPink));
    // 手前（近づく車）へ向く青い行き先看板。車道の真上に吊る
    const tex = createSignTexture(def.name, '#0c3f8a', '#ffffff', '#ffffff', false, { subText: def.sub });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.9),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    plate.position.set(-2.6, DECK_Y + 0.05, WIDTH / 2 + 0.2);
    g.add(plate);
    for (const lx of [-5, 5]) addRoadLight(g, lx, DECK_Y - 0.75, 0, 0xfff1d6, { pool: true, poolSize: 9, strength: 0.75 });
    group.add(g);
    return { object: g, coursePos: def.coursePos };
  });
  return { decks };
}

export function updateDecks({ decks }, lapD) {
  for (let i = 0; i < decks.length; i++) placeOnCourse(decks[i].object, decks[i].coursePos, lapD, 60);
}
