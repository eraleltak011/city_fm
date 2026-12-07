// 周回数・走行履歴を保持せず、景観の配置に必要な現在位置だけを残す。
export function advanceCourse(state, distance, length) {
  const next = state.lapDistance + distance;
  const wrapped = next >= length || next < 0;
  state.lapDistance = wrapped ? ((next % length) + length) % length : next;
  return wrapped;
}

// 画面のrAFに毎回追従する。固定fpsの間引きは更新間隔を不均一にするため行わない。
// 停止・復帰の間はシミュレーション時刻を進めない。フレーム内の割り当てなし。
export class CruiseLoop {
  constructor(update, { request = cb => requestAnimationFrame(cb), cancel = id => cancelAnimationFrame(id) } = {}) {
    this.update = update;
    this.request = request;
    this.cancel = cancel;
    this.elapsed = 0;
    this.running = false;
    this.requestId = null;
    this.lastTime = null;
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
    const dt = this.lastTime === null ? 0 : Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;
    this.update(dt, this.elapsed, now);
    if (this.running) this.requestId = this.request(this.tick);
  }
}
