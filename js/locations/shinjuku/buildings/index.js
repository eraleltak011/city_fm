// =========================================================================
// 新宿の沿道ビル（交差点4箇所を完全に避ける4街区・スロット配置）
//   スロットごとに「雑居ビル → （該当スロットなら）オフィスビル」の順で作る。
//   種類ごとにまとめて作ると生成順が変わるので、このループの形を崩さないこと。
// =========================================================================
import { CONFIG } from '../../../config.js';
import { state } from '../../../state.js';
import { shinjukuSectionAt, wrapShinjuku, shinjukuLandmarkOccupies } from '../../../shinjukuSections.js';
import { wrapStreetZ } from '../streets.js';
import { buildCommercialBuilding } from './commercial.js';
import { buildOfficeBuilding } from './office.js';
import { buildQuietBuilding, createQuietBuildingPalette } from './quietBuildings.js';
import { updateDetail } from '../mobileLod.js';
import { passIndex, hash01 } from '../../variety.js';

const bCenters = [-90, -210, -330, -450];
const bOffsets = [-32, -11, 11, 32];

// 1つの区画（スロット × 左右）に外観違いを2通り（look 0 / 1）作り、輪を回るたびに見せる方を選ぶ。
//   look 0 は従来の並び。look 1 は形の番号をずらし、工事現場・小公園・ガソリンスタンドの「抜け」を混ぜる。
const LOOK1_STYLES = ['commercial', 'commercial', 'commercial', 'commercial', 'commercial', 'commercial',
  'low-shop', 'apartment', 'parking', 'construction', 'pocket-park', 'gas-station', 'gap'];
const OPEN_LOTS = new Set(['gap', 'parking', 'pocket-park', 'gas-station']);
// 西新宿でも出してよい（オフィス街に合う）手前の区画
const WEST_OK = new Set(['pocket-park', 'construction']);
// slotId → [look0, look1] の { front: 手前の種類, hasOffice }
const slotLooks = [];

function buildLook(bctx, quietPalette, { b, s, i, side, z, look }) {
  let style, hasOffice;
  if (look === 0) {
    const slot = (b * 7 + s * 3 + (side > 0 ? 5 : 0)) % 11;
    style = slot < 5 ? 'commercial' : slot < 9
      ? ['low-shop', 'apartment', 'parking'][(b * 3 + s * 5 + (side > 0 ? 2 : 0)) % 3]
      : 'gap';
    // 空き地・駐車場の奥は開け、オフィスもところどころ間引く。
    hasOffice = (s === 0 || s === 2) && style !== 'gap' && style !== 'parking'
      && (b + s + (side > 0 ? 1 : 0)) % 3 !== 0;
  } else {
    style = LOOK1_STYLES[(b * 5 + s * 7 + (side > 0 ? 3 : 0) + 4) % LOOK1_STYLES.length];
    // オフィスは look 0 と逆のスロット（s = 1, 3）に立て、塔の並ぶ位置を変える
    hasOffice = (s === 1 || s === 3) && !OPEN_LOTS.has(style) && (b + s + (side > 0 ? 0 : 1)) % 3 !== 1;
  }
  const vi = look === 0 ? i : i + 16; // 形・色・看板の番号をずらす
  const first = bctx.buildings.length;
  if (style === 'commercial') buildCommercialBuilding(bctx, { i: vi, s, side, z });
  else if (style !== 'gap') buildQuietBuilding(bctx, { i: vi, side, z, style }, quietPalette);
  const frontEnd = bctx.buildings.length;
  if (hasOffice) buildOfficeBuilding(bctx, { i: vi, side, z });
  const slotId = i * 2 + (side > 0 ? 1 : 0);
  for (let k = first; k < bctx.buildings.length; k++) {
    Object.assign(bctx.buildings[k].userData, { slotId, look, block: b, role: k < frontEnd ? 'front' : 'office' });
  }
  (slotLooks[slotId] ||= [])[look] = { front: style, hasOffice };
}

export function buildRoadsideBuildings(ctx) {
  const buildings = [];
  const bctx = { group: ctx.group, buildings };
  const quietPalette = createQuietBuildingPalette();
  for (let b = 0; b < 4; b++) {
    for (let s = 0; s < 4; s++) {
      const i = b * 4 + s;
      const z = bCenters[b] + bOffsets[s];
      // ゴジラ広場・3Dビジョンの前は、周回位置に応じて updateRoadsideBuildings が退かせる
      // （shinjukuSections.js の SHINJUKU_STREET_LANDMARKS）。
      [-1, 1].forEach(side => {
        buildLook(bctx, quietPalette, { b, s, i, side, z, look: 0 });
        buildLook(bctx, quietPalette, { b, s, i, side, z, look: 1 });
      });
    }
  }
  return buildings;
}

// この周回位置（パス）で区画 slotId に見せる look。区間の性格に合わせて寄せる。
function chooseLook(slotId, pass, district) {
  const looks = slotLooks[slotId];
  let look = hash01(pass, slotId) < 0.5 ? 0 : 1;
  const other = 1 - look;
  if (district === 'west') {
    // 西新宿：塔のある方を優先
    if (!looks[look].hasOffice && looks[other].hasOffice) look = other;
  } else if (district === 'kabuki') {
    // 歌舞伎町：雑居ビルが詰まった方を優先（抜けは少なめ）
    if (looks[look].front !== 'commercial' && looks[other].front === 'commercial') look = other;
  } else if (district === 'guard') {
    // 大ガード：低層の店・住宅の方を優先
    if (looks[look].front === 'commercial' && looks[other].front !== 'commercial') look = other;
  }
  return look;
}

// 塔を見せるか：区間ごとの高さのリズム（高層が固まる街区と、低層だけの街区を作る）
function officeShown(district, pass, block) {
  if (district === 'west') return true;
  if (district === 'kabuki' || district === 'guard') return hash01(pass * 4 + block, 77) < 0.3;
  return hash01(pass * 4 + block, 31) < 0.62;
}

// ループ配置と、区間・ランドマークに応じた表示の出し分け
export function updateRoadsideBuildings(buildings, dz, wrapLimit) {
  for (let i = 0; i < buildings.length; i++) {
    const building = buildings[i];
    wrapStreetZ(building, dz, CONFIG.LOOP_DEPTH, wrapLimit);
    const ud = building.userData;
    const d = state.lapDistance - building.position.z;
    const courseD = wrapShinjuku(d);
    const district = shinjukuSectionAt(d).key;
    // 繰り返し崩し：このパスで見せる外観だけを出す
    // 1周 4,800m は輪の10回ぶんちょうどなので、周回位置から数えれば毎周同じ外観になる
    const pass = passIndex(courseD, ud.streetZ, CONFIG.LOOP_DEPTH);
    let visible = chooseLook(ud.slotId, pass, district) === ud.look;
    if (visible && ud.role === 'office') visible = officeShown(district, pass, ud.block);
    // 西新宿では商業ビルを抑えてオフィス街を見せる（小公園・工事現場は残す）。
    if (district === 'west' && ud.commercial && !WEST_OK.has(ud.streetKind)) visible = false;
    // 駅・シネマ・高架の設置街区では沿道建物を退ける。
    if (building.position.x > 0 && ((courseD > 2080 && courseD < 2240)
      || (courseD > 2940 && courseD < 3070))) visible = false;
    if (building.position.x < 0 && courseD > 3880 && courseD < 4050) visible = false;
    if (courseD > 4490 && courseD < 4570) visible = false;
    if (visible && shinjukuLandmarkOccupies(courseD, building.position.x)) visible = false;
    building.visible = visible;
    if (visible) updateDetail(building, -building.position.z);
  }
}
