// スマホの描画倍率。解像度の設定と負荷の判定はGPUに依存しない。
export const QUALITY_MODES = ['auto', 'high', 'light'];
const SETTINGS = {
  auto: { maxDpr: 2.5, pixels: 2400000, initial: 2, min: 1.5 },
  high: { maxDpr: 3, pixels: 4000000, initial: 3, min: 3 },
  light: { maxDpr: 1.5, pixels: 900000, initial: 1.5, min: 1.5 }
};
export const normalizeQuality = mode => QUALITY_MODES.includes(mode) ? mode : 'auto';

export function resolutionLimits(mode, width, height, nativeDpr = 1, maxDimension = 4096) {
  const s = SETTINGS[normalizeQuality(mode)];
  const w = Math.max(1, width), h = Math.max(1, height);
  const max = Math.min(Math.max(0.1, nativeDpr), s.maxDpr,
    Math.sqrt(s.pixels / (w * h)), maxDimension / Math.max(w, h));
  return { max, min: Math.min(s.min, max), initial: Math.min(s.initial, max) };
}

// rAFの実間隔で判定する（アプリのdtは50msで丸められるので使用しない）。
// シェーダー生成・復帰直後・エリア切替を除き、数秒の傾向を見てから変更する。
export class AdaptiveResolution {
  constructor(limits) { this.configure(limits); }
  configure(limits, ratio = limits.initial) {
    this.limits = limits;
    this.ratio = Math.max(limits.min, Math.min(limits.max, ratio));
    this.lastTime = null;
    this.cooldown = 3000;
    this.clearSamples();
  }
  clearSamples() { this.total = 0; this.frames = 0; this.slow = 0; this.fast = 0; }
  sample(now, active = true) {
    const previous = this.lastTime;
    this.lastTime = now;
    if (!active || previous === null) { this.cooldown = 3000; this.clearSamples(); return false; }
    const delta = now - previous;
    if (delta <= 0 || delta > 1000) { this.cooldown = 3000; this.clearSamples(); return false; }
    if (this.cooldown > 0) { this.cooldown -= delta; return false; }
    this.total += delta;
    this.frames++;
    if (this.total < 2500) return false;
    const average = this.total / this.frames;
    this.total = 0; this.frames = 0;
    this.slow = average > 23.5 ? this.slow + 1 : 0;
    this.fast = average < 18.5 ? this.fast + 1 : 0;
    let next = this.ratio;
    if (this.slow >= 2) next = Math.max(this.limits.min, this.ratio - 0.25);
    else if (this.fast >= 3) next = Math.min(this.limits.max, this.ratio + 0.25);
    if (Math.abs(next - this.ratio) < 0.01) return false;
    this.ratio = next;
    this.cooldown = 6000;
    this.clearSamples();
    return true;
  }
}
