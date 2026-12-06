// =========================================================================
// 新宿のスマホ向け詳細度（LOD）
//   描画コールの大半は沿道ビルの看板・屋上設備・手すりなど「1棟ごとに材質が違う細部」。
//   スマホでは、遠く（MOBILE_DETAIL_DIST より先）のビルは本体と縁のネオンだけを描き、
//   近づいたら細部を戻す。PCは常に全部描く。判定はモバイル判定（起動時の共通設定）に従う。
//   生成順や形は変えず、メッシュの表示だけを切り替える（毎フレームの生成・破棄はない）。
// =========================================================================
import { isMobileDevice } from '../../config.js';

export const MOBILE_LOD = isMobileDevice;
export const MOBILE_DETAIL_DIST = 180;   // これより先は細部を省く（スマホの画面では看板が数ピクセルになる距離。霧の透過率 約0.73）
export const MOBILE_SIDE_STREET_DIST = 200; // 横道の谷間はこれより近いときだけ描く

// 結合後の子メッシュのうち、coreMats に含まれない材質のもの（keep に挙げたものを除く）を「細部」として印を付ける
export function markDetail(group, coreMats, keep = []) {
  const core = new Set(coreMats);
  const kept = new Set(keep);
  const details = [];
  for (const child of group.children) {
    if (child.isMesh && !core.has(child.material) && !kept.has(child)) details.push(child);
  }
  group.userData.details = details;
  group.userData.detailShown = true;
}

// 前方距離 ahead に応じて細部を出し入れする（状態が変わったときだけ書き換える）
export function updateDetail(group, ahead) {
  const details = group.userData.details;
  if (!MOBILE_LOD || !details) return;
  const show = ahead < MOBILE_DETAIL_DIST;
  if (show === group.userData.detailShown) return;
  group.userData.detailShown = show;
  for (let i = 0; i < details.length; i++) details[i].visible = show;
}
