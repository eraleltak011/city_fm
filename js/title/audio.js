// スタート画面の音：WebAudio だけで鳴らすシティポップ風のループと、メニューの効果音。
// 音源ファイルは使わない。最初のクリック／キー操作のあとに初めて AudioContext を作る。

const BPM = 96;
const STEP = 60 / BPM / 4; // 16分音符
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// IVmaj7 → iii7 → VI7 → ii9 → V7sus4 → V7（C調）
const CHORDS = [
  { bass: 41, notes: [53, 57, 60, 64, 67] }, // Fmaj9
  { bass: 40, notes: [52, 55, 59, 62, 66] }, // Em9
  { bass: 45, notes: [55, 57, 61, 64, 67] }, // A7(9)
  { bass: 38, notes: [53, 57, 60, 62, 64] }, // Dm9
  { bass: 43, notes: [53, 55, 60, 62, 65] }, // G7sus4
  { bass: 43, notes: [53, 55, 59, 62, 64] }, // G13
];
// 1小節＝16ステップ。小節ごとのコード（後半2つは半小節ずつ）
const BAR_PLAN = [[0], [1, 2], [3], [4, 5]];
// メロディ（ステップ, MIDI, 長さ）
const MELODY = [
  [[0, 72, 3], [4, 74, 2], [6, 76, 6], [14, 79, 2]],
  [[0, 76, 4], [6, 74, 2], [8, 73, 4], [12, 69, 4]],
  [[0, 72, 3], [3, 74, 3], [6, 77, 4], [10, 76, 2], [12, 74, 4]],
  [[0, 72, 6], [8, 71, 2], [10, 72, 2], [12, 74, 4]],
];

export class TitleAudio {
  constructor() {
    this.ctx = null;
    this.musicOn = false;
    this.enabled = true;
    this.timer = 0;
    this.nextTime = 0;
    this.step = 0;
    this.freq = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.freq = new Uint8Array(this.analyser.frequencyBinCount);
      this.master.connect(comp).connect(this.analyser).connect(ctx.destination);

      this.music = ctx.createGain();
      this.music.gain.value = 0.55;
      this.music.connect(this.master);
      this.sfx = ctx.createGain();
      this.sfx.gain.value = 0.35;
      this.sfx.connect(this.master);

      // 80年代らしい広がりのあるリバーブ（ノイズを減衰させた疑似インパルス）
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.makeImpulse(2.6, 2.4);
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.32;
      this.reverbSend.connect(this.reverb).connect(this.music);

      // 揺れるコーラス（ディレイの揺らぎ）
      this.chorus = ctx.createDelay(0.05);
      this.chorus.delayTime.value = 0.018;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.6; lfoGain.gain.value = 0.004;
      lfo.connect(lfoGain).connect(this.chorus.delayTime);
      lfo.start();
      this.chorus.connect(this.music);
      this.chorus.connect(this.reverbSend);

      this.noiseBuf = this.makeNoise(1);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  makeImpulse(seconds, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  makeNoise(seconds) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? 0.8 : 0, t, 0.25);
    if (on && !this.musicOn) this.startMusic();
  }

  startMusic() {
    if (!this.ensure()) return;
    if (this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    if (this.enabled) this.master.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.6);
    const tick = () => {
      if (!this.musicOn) return;
      while (this.nextTime < this.ctx.currentTime + 0.15) {
        this.scheduleStep(this.step, this.nextTime);
        this.nextTime += STEP;
        this.step++;
      }
    };
    tick();
    this.timer = setInterval(tick, 30);
  }

  fadeOutAll(sec = 1.4) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + sec);
  }

  scheduleStep(step, t) {
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const plan = BAR_PLAN[bar];
    const chord = CHORDS[plan.length === 1 ? plan[0] : plan[s < 8 ? 0 : 1]];
    const intro = step < 32; // 最初の2小節はパッドとベースだけ

    // パッド：コードが変わる瞬間に長く鳴らす
    if (s === 0 || (plan.length > 1 && s === 8)) {
      const len = (plan.length > 1 ? 8 : 16) * STEP;
      for (const n of chord.notes) this.pad(mtof(n), t, len);
    }
    // エレピ風の裏拍のカッティング
    if (!intro && (s === 3 || s === 6 || s === 11 || s === 14)) {
      for (const n of chord.notes.slice(1, 4)) this.epiano(mtof(n + 12), t, STEP * 1.6, 0.05);
    }
    // オクターブで跳ねるベース
    const bassPat = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0];
    if (bassPat[s]) this.bass(mtof(chord.bass + (s % 4 === 2 ? 12 : 0)), t, STEP * 0.9);
    // ドラム
    if (!intro) {
      if (s % 4 === 0) this.kick(t);
      if (s === 4 || s === 12) this.snare(t);
      if (s % 2 === 1) this.hat(t, s % 4 === 3 ? 0.07 : 0.04);
    } else if (s % 4 === 0) {
      this.hat(t, 0.025);
    }
    // メロディ（3小節目以降）
    if (step >= 64) {
      for (const [ms, note, len] of MELODY[bar]) {
        if (ms === s) this.lead(mtof(note), t, len * STEP);
      }
    }
  }

  env(g, t, a, peak, dur, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  pad(f, t, dur) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1300; lp.Q.value = 0.4;
    this.env(g, t, 0.35, 0.028, dur + 0.25, 0.5);
    g.connect(lp).connect(this.chorus);
    lp.connect(this.reverbSend);
    for (const det of [-8, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(g); o.start(t); o.stop(t + dur + 0.3);
    }
  }

  epiano(f, t, dur, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    o2.type = 'sine'; o2.frequency.value = f * 4.0;
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    this.env(g, t, 0.004, vol, dur, dur * 0.8);
    o.connect(g); o2.connect(g2).connect(g);
    g.connect(this.chorus);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  bass(f, t, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.Q.value = 6;
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + dur);
    this.env(g, t, 0.005, 0.16, dur, dur * 0.5);
    o.connect(lp).connect(g).connect(this.music);
    o.start(t); o.stop(t + dur + 0.05);
  }

  lead(f, t, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibG = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'square'; o.frequency.value = f;
    vib.frequency.value = 5.2; vibG.gain.value = f * 0.006;
    vib.connect(vibG).connect(o.frequency);
    lp.type = 'lowpass'; lp.frequency.value = 2400;
    this.env(g, t, 0.03, 0.035, dur, Math.min(0.2, dur * 0.4));
    o.connect(lp).connect(g);
    g.connect(this.chorus);
    g.connect(this.reverbSend);
    o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  }

  kick(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    this.env(g, t, 0.002, 0.42, 0.28, 0.2);
    o.connect(g).connect(this.music);
    o.start(t); o.stop(t + 0.3);
  }

  noiseHit(t, type, freq, q, vol, dur, send = 0) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, 0.002, vol, dur, dur * 0.8);
    src.connect(f).connect(g).connect(this.music);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(this.reverbSend); }
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  snare(t) {
    this.noiseHit(t, 'bandpass', 1800, 0.8, 0.22, 0.22, 1.2);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = 190;
    this.env(g, t, 0.002, 0.12, 0.1, 0.08);
    o.connect(g).connect(this.music);
    o.start(t); o.stop(t + 0.12);
  }

  hat(t, vol) { this.noiseHit(t, 'highpass', 8000, 0.7, vol, 0.05); }

  // ---- 効果音 ----
  blip(freqs, type = 'square', gap = 0.045, vol = 0.12, len = 0.09) {
    if (!this.enabled || !this.ensure()) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.005;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      const t = t0 + i * gap;
      this.env(g, t, 0.003, vol, len, len * 0.7);
      o.connect(g).connect(this.sfx);
      g.connect(this.reverbSend);
      o.start(t); o.stop(t + len + 0.02);
    });
  }

  move() { this.blip([1318.5], 'square', 0, 0.06, 0.05); }
  decide() { this.blip([784, 1046.5, 1568], 'square', 0.05, 0.08, 0.12); }
  back() { this.blip([880, 587.3], 'triangle', 0.06, 0.12, 0.1); }
  start() {
    this.blip([523.3, 659.3, 784, 1046.5, 1318.5, 1568, 2093], 'sawtooth', 0.045, 0.07, 0.35);
    if (!this.enabled || !this.ctx) return;
    // 加速していくエンジン風のスイープ
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(60, t);
    o.frequency.exponentialRampToValueAtTime(420, t + 1.6);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(3000, t + 1.6);
    this.env(g, t, 0.2, 0.08, 1.8, 0.5);
    o.connect(lp).connect(g).connect(this.sfx);
    o.start(t); o.stop(t + 1.9);
  }

  // イコライザー表示用（0〜1 を8本）
  levels(out) {
    if (!this.analyser || !this.enabled) { out.fill(0); return out; }
    this.analyser.getByteFrequencyData(this.freq);
    for (let i = 0; i < out.length; i++) out[i] = this.freq[1 + i * 3] / 255;
    return out;
  }
}
