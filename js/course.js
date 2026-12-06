// =========================================================================
// 周回コース汎用ヘルパー（セクション制コースの共通処理）
//   makeCourse(sections, lap) で、周回距離の正規化・現在区間の判定・
//   区間テーブル駆動の曲率・周回位置固定配置をまとめて提供する。
// =========================================================================

export function makeCourse(sections, lap, { blend = 90, minSlope = -0.000035, ahead = 720 } = {}) {
  const curve = { curveX: 0, slopeY: 0 };

  function wrap(d) {
    d %= lap;
    return d < 0 ? d + lap : d;
  }

  function sectionIndexAt(d) {
    const x = wrap(d);
    for (let i = 0; i < sections.length; i++) {
      if (x < sections[i].end) return i;
    }
    return sections.length - 1;
  }

  function smoothstep(x) {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  }

  // Zero-Allocation：同一オブジェクトを再利用して返す
  function computeCurvature(lapDistance) {
    const d = wrap(lapDistance);
    const idx = sectionIndexAt(d);
    const sec = sections[idx];
    const t = (d - sec.start) / (sec.end - sec.start);
    let cx = sec.curve(t);
    let sy = sec.slope(t);
    const into = d - sec.start;
    if (into < blend) {
      const prev = sections[(idx + sections.length - 1) % sections.length];
      const k = smoothstep(into / blend);
      cx = prev.curve(1) + (cx - prev.curve(1)) * k;
      sy = prev.slope(1) + (sy - prev.slope(1)) * k;
    }
    curve.curveX = cx;
    curve.slopeY = sec.dip ? sy : Math.max(minSlope, sy);
    return curve;
  }

  // coursePos(周回距離) にあるオブジェクトを、現在の lapD に対する前方距離へ配置
  function placeOnCourse(obj, coursePos, lapD, behind) {
    let rel = wrap(coursePos - lapD);
    if (rel > lap - behind) rel -= lap;
    obj.visible = rel < ahead;
    if (obj.visible) obj.position.z = -rel;
  }

  // 同じ地形種別が続く区間をまとめる
  function collectRuns(key, value) {
    const runs = [];
    for (const sec of sections) {
      if (sec[key] !== value) continue;
      const last = runs[runs.length - 1];
      if (last && last.end === sec.start) last.end = sec.end;
      else runs.push({ start: sec.start, end: sec.end });
    }
    return runs;
  }

  return { sections, lap, wrap, sectionIndexAt, computeCurvature, placeOnCourse, collectRuns };
}
