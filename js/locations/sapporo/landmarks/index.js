// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import { buildLandmarkContext } from './common.js';
import { buildTvTower } from './tvTower.js';
import { buildClockTower } from './clockTower.js';
import { buildSnowFestival } from './snowFestival.js';
import { buildWhiskyCorner } from './whiskyCorner.js';
import { buildToyohiraRiver } from './toyohiraRiver.js';
import { buildMoiwa } from './moiwa.js';
import { buildAkarenga } from './akarenga.js';
import { buildChimney } from './chimney.js';
import { sapporoCourse } from '../../../sapporoSections.js';

export function buildSapporoLandmarks(ctx) {
  Object.assign(ctx, buildLandmarkContext(ctx));
  const { sapporoLandmarkGroup, snowMat, P, sculptMat } = ctx;
  let lastClockText = '';
  const { tvTower, drawClock } = buildTvTower(ctx);
  const { clockTower } = buildClockTower(ctx);
  const { snowCastle, snowDaruma, snowSlide } = buildSnowFestival(ctx);
  const { whiskyCorner, drawTempBoard } = buildWhiskyCorner(ctx);
  const { toyohiraRiver, riverSec, RIVER_LEN } = buildToyohiraRiver(ctx);
  const { moiwa } = buildMoiwa(ctx);
  const { akarenga } = buildAkarenga(ctx);
  const { brickChimney } = buildChimney(ctx);

  let clockTimer = 0;
  function updateSapporoLandmarks(dt, elapsed, lapD) {
    const C = sapporoCourse;
    C.placeOnCourse(tvTower, P.tvTower, lapD, 90);
    C.placeOnCourse(clockTower, P.clockTower, lapD, 60);
    C.placeOnCourse(snowCastle, P.snowCastle, lapD, 60);
    C.placeOnCourse(snowDaruma, P.snowDaruma, lapD, 50);
    C.placeOnCourse(snowSlide, P.snowSlide, lapD, 50);
    C.placeOnCourse(whiskyCorner, P.whiskyCorner, lapD, 60);
    C.placeOnCourse(toyohiraRiver, riverSec.start, lapD, RIVER_LEN + 60);
    C.placeOnCourse(moiwa, P.moiwa, lapD, 300);
    C.placeOnCourse(akarenga, P.akarenga, lapD, 90);
    C.placeOnCourse(brickChimney, P.chimney, lapD, 60);

    // 雪像のプロジェクション照明（青→紫→ピンク→シアンとゆっくり移ろう）
    if (snowCastle.visible || snowDaruma.visible || snowSlide.visible) {
      const hue = (elapsed * 0.03) % 1;
      sculptMat.emissive.setHSL(0.55 + 0.35 * Math.sin(hue * Math.PI * 2) * 0.5 + 0.1, 0.7, 0.42);
    }

    // テレビ塔のデジタル時計＆すすきのの気温表示板（1秒ごとに確認・分が変わった時だけ再描画）
    clockTimer -= dt;
    if (clockTimer <= 0) {
      clockTimer = 1;
      if (tvTower.visible || whiskyCorner.visible) {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const text = `${hh}:${mm}`;
        if (text !== lastClockText) {
          lastClockText = text;
          drawClock(text);
          drawTempBoard(`-8°C  ${text}`);
        }
      }
    }
  }

  return { sapporoLandmarkGroup, snowMat, tvTower, clockTower, snowCastle, snowDaruma, snowSlide, whiskyCorner, toyohiraRiver, moiwa, akarenga, brickChimney, updateSapporoLandmarks };
}
