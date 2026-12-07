// 周回数・走行履歴を保持せず、景観の配置に必要な現在位置だけを残す。
export function advanceCourse(state, distance, length) {
  const next = state.lapDistance + distance;
  const wrapped = next >= length || next < 0;
  state.lapDistance = wrapped ? ((next % length) + length) % length : next;
  return wrapped;
}

// 高Hz画面での過剰描画を抑える。停止・復帰の間はシミュレーション時刻を進めない。
// フレーム内の割り当てなし。60/120/144HzのrAFでも平均最大60fpsに揃える。
export class CruiseLoop {
  constructor(update, { request = cb => requestAnimationFrame(cb), cancel = id => cancelAnimationFrame(id), fps = 60 } = {}) {
    this.update = update;
    this.request = request;
    this.cancel = cancel;
    this.interval = 1000 / fps;
    this.elapsed = 0;
    this.running = false;
    this.requestId = null;
    this.lastTime = null;
    this.nextTime = 0;
    this.tick = this.tick.bind(this);
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = null;
    this.requestId = this.request(this.tick);
  }
  stop() {
    this.running = false;
    if (this.requestId !== null) this.cancel(this.requestId);
    this.requestId = null;
    this.lastTime = null;
  }
  tick(now) {
    this.requestId = null;
    if (!this.running) return;
    if (this.lastTime === null || now + 0.1 >= this.nextTime) {
      const dt = this.lastTime === null ? 0 : Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.nextTime = this.lastTime === null ? now + this.interval
        : now + this.interval - Math.max(0, (now - this.nextTime) % this.interval);
      this.lastTime = now;
      this.elapsed += dt;
      this.update(dt, this.elapsed, now);
    }
    if (this.running) this.requestId = this.request(this.tick);
  }
}
