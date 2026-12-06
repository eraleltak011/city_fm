// =========================================================================
// 80s 車載デジタルFMチューナー（Radio Browser API + 安全フォールバック）
// =========================================================================

import { BAND_CONFIG, RADIO_MIRRORS } from './config.js';
import { state, showToast } from './state.js';

const radioCache = {};
export const radioState = {
  stations: [],
  index: 0,
  audioEl: null,
  audioCtx: null,
  analyser: null,
  freqData: null,
  corsConnected: false,
  seekTimer: null,
  retries: 0
};

export function playStaticNoise() {
  try {
    if (!radioState.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      radioState.audioCtx = new AC();
    }
    const ctx = radioState.audioCtx;
    if (ctx.state === 'suspended') ctx.resume();
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * 0.14 * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.08, state.radioVolume * 0.45);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start();
  } catch (_) {}
}

export function updateRadioHUD(station, statusText) {
  const labelEl = document.getElementById('station-label');
  const metaEl = document.getElementById('radio-meta-display');
  const dotEl = document.getElementById('radio-live-dot');
  const pwrBtn = document.getElementById('radio-power-btn');
  const pwrLabel = document.getElementById('radio-power-label');
  const pwrSub = document.getElementById('radio-power-sub');

  const band = BAND_CONFIG[state.radioBand];
  const fakeFreq = (band.freqBase + (radioState.index % 15) * 0.2).toFixed(1);
  document.querySelectorAll('.vfd-freq').forEach(el => {
    el.innerHTML = `${fakeFreq}<span class="text-[9px] text-cyan-300 ml-0.5 font-mono">MHz</span>`;
  });

  // アナログ周波数メーターの針の位置を更新（76.0MHz〜90.0MHz）
  const freqVal = parseFloat(fakeFreq);
  const needlePct = Math.max(4, Math.min(96, ((freqVal - 76.0) / 14.0) * 100));
  document.querySelectorAll('.vfd-needle').forEach(needle => {
    needle.style.left = `${needlePct.toFixed(1)}%`;
  });

  // バンドボタン／カードの選択状態を同期
  document.querySelectorAll('.band-btn').forEach(b => {
    b.classList.toggle('pill-active', b.dataset.band === state.radioBand);
  });

  if (!state.isRadioOn) {
    document.querySelectorAll('.vfd-station-name').forEach(el => {
      el.textContent = 'FM ONを押して世界中のネットラジオを受信';
    });
    document.querySelectorAll('.vfd-station-sub').forEach(el => {
      el.textContent = 'STANDBY · 4 BANDS READY';
    });
    if (labelEl) labelEl.textContent = `FM STANDBY · ${({ bayshore: 'BAYSIDE', shinjuku: 'SHINJUKU', atami: 'ATAMI', sapporo: 'SAPPORO' })[state.location] || 'TOKYO'}`;
    if (metaEl) metaEl.textContent = 'RADIO BROWSER API';
    if (dotEl) { dotEl.className = 'inline-block w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0'; }
    if (pwrBtn) pwrBtn.classList.remove('pill-active');
    if (pwrLabel) pwrLabel.textContent = 'FM ON';
    if (pwrSub) pwrSub.textContent = 'FM TUNER';
    document.querySelectorAll('.radio-power-toggle-label').forEach(el => el.textContent = 'FM ON');
    document.querySelectorAll('.radio-power-toggle-btn').forEach(btn => btn.classList.remove('pill-active'));
    return;
  }

  if (pwrBtn) pwrBtn.classList.add('pill-active');
  if (pwrLabel) pwrLabel.textContent = 'FM LIVE';
  if (pwrSub) pwrSub.textContent = 'LIVE STEREO';
  document.querySelectorAll('.radio-power-toggle-label').forEach(el => el.textContent = 'FM LIVE');
  document.querySelectorAll('.radio-power-toggle-btn').forEach(btn => btn.classList.add('pill-active'));
  if (dotEl) {
    dotEl.className = state.isRadioPlaying
      ? 'inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0'
      : 'inline-block w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping shrink-0';
  }
  const stName = station ? station.name : `${band.label} TUNING...`;
  document.querySelectorAll('.vfd-station-name').forEach(el => {
    el.textContent = stName;
  });
  const meta = station
    ? `${statusText} · ${station.countrycode || 'INTL'} · ${station.bitrate || 128}kbps (CH ${radioState.index + 1}/${Math.max(1, radioState.stations.length)})`
    : statusText;
  document.querySelectorAll('.vfd-station-sub').forEach(el => {
    el.textContent = meta;
  });
  if (labelEl) labelEl.textContent = `${fakeFreq} FM · ${stName}`;
  if (metaEl) metaEl.textContent = station ? `${station.bitrate || 128}kbps ${station.codec || 'MP3'}` : 'TUNING...';
}

export async function fetchBandStations(bandKey) {
  if (radioCache[bandKey] && radioCache[bandKey].length > 0) return radioCache[bandKey];
  const band = BAND_CONFIG[bandKey];
  const collected = [];
  const seen = new Set();

  for (const mirror of RADIO_MIRRORS) {
    try {
      const ctrl = new AbortController();
      const tId = setTimeout(() => ctrl.abort(), 3800);
      const res = await fetch(mirror + band.queries[0], { signal: ctrl.signal });
      clearTimeout(tId);
      if (!res.ok) continue;
      const json = await res.json();
      if (Array.isArray(json)) {
        for (const st of json) {
          const url = (st.url_resolved || st.url || '').trim();
          const codec = (st.codec || '').toUpperCase();
          if (
            url.startsWith('https://') &&
            !url.endsWith('.m3u8') &&
            !url.endsWith('.pls') &&
            (codec === 'MP3' || codec === 'AAC' || codec === 'AAC+' || codec === 'OGG' || codec === '') &&
            !seen.has(url)
          ) {
            seen.add(url);
            collected.push({
              name: (st.name || 'Midnight FM').trim().slice(0, 46),
              countrycode: st.countrycode || 'INTL',
              codec: codec || 'MP3',
              bitrate: st.bitrate || 128,
              url_resolved: url,
              stationuuid: st.stationuuid || ''
            });
          }
        }
      }
      if (collected.length >= 4) break;
    } catch (_) {}
  }

  // 安定フォールバック局を末尾に追加して必ず鳴るよう保証
  for (const fb of band.fallback) {
    if (!seen.has(fb.url_resolved)) {
      seen.add(fb.url_resolved);
      collected.push(fb);
    }
  }
  radioCache[bandKey] = collected;
  return collected;
}

export function teardownRadioAudio() {
  clearTimeout(radioState.seekTimer);
  if (radioState.audioEl) {
    try {
      radioState.audioEl.pause();
      radioState.audioEl.src = '';
      radioState.audioEl.load();
    } catch (_) {}
  }
  radioState.audioEl = null;
  radioState.analyser = null;
  radioState.freqData = null;
  radioState.muffleFilter = null;
  radioState.corsConnected = false;
  state.isRadioPlaying = false;
}

export function tuneStation(index, tryCors = true) {
  if (!state.isRadioOn || radioState.stations.length === 0) return;
  teardownRadioAudio();
  radioState.index = ((index % radioState.stations.length) + radioState.stations.length) % radioState.stations.length;
  const st = radioState.stations[radioState.index];
  updateRadioHUD(st, tryCors ? 'TUNING' : 'DIRECT STREAM');

  const audio = new Audio();
  if (tryCors) audio.crossOrigin = 'anonymous';
  audio.preload = 'none';
  audio.volume = state.radioVolume;
  audio.src = st.url_resolved;
  radioState.audioEl = audio;

  let settled = false;
  const failAndRecover = () => {
    if (settled || !state.isRadioOn || radioState.audioEl !== audio) return;
    settled = true;
    clearTimeout(radioState.seekTimer);
    if (tryCors) {
      // CORS非対応局だった場合は通常ストリーム再生へ安全フォールバック
      tuneStation(radioState.index, false);
    } else {
      radioState.retries++;
      if (radioState.retries < Math.min(6, radioState.stations.length)) {
        showToast('📡 AUTO SEEK: 次の放送局へスキャン中...');
        tuneStation(radioState.index + 1, true);
      } else {
        state.isRadioPlaying = false;
        updateRadioHUD(st, 'SIGNAL WEAK (SEEKを押して再試行)');
      }
    }
  };

  audio.addEventListener('playing', () => {
    if (settled || radioState.audioEl !== audio) return;
    settled = true;
    clearTimeout(radioState.seekTimer);
    radioState.retries = 0;
    state.isRadioPlaying = true;

    if (tryCors) {
      try {
        if (!radioState.audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) radioState.audioCtx = new AC();
        }
        if (radioState.audioCtx) {
          if (radioState.audioCtx.state === 'suspended') radioState.audioCtx.resume();
          const src = radioState.audioCtx.createMediaElementSource(audio);
          const analyser = radioState.audioCtx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.8;
          // トンネル内のこもり音用ローパス（通常時は素通し）
          const muffle = radioState.audioCtx.createBiquadFilter();
          muffle.type = 'lowpass';
          muffle.frequency.value = 20000;
          muffle.Q.value = 0.7;
          src.connect(analyser);
          analyser.connect(muffle).connect(radioState.audioCtx.destination);
          radioState.muffleFilter = muffle;
          radioState.analyser = analyser;
          radioState.freqData = new Uint8Array(analyser.frequencyBinCount);
          radioState.corsConnected = true;
        }
      } catch (_) {
        radioState.corsConnected = false;
      }
    }

    updateRadioHUD(st, radioState.corsConnected ? 'ON AIR · SYNC' : 'ON AIR');
    showToast(`📻 受信中: ${st.name}`);
  }, { once: true });

  audio.addEventListener('error', failAndRecover, { once: true });
  radioState.seekTimer = setTimeout(failAndRecover, 5200);

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => failAndRecover());
  }
}

export async function turnRadioOn(bandKey = state.radioBand) {
  state.isRadioOn = true;
  state.radioBand = bandKey;
  radioState.retries = 0;
  playStaticNoise();
  updateRadioHUD(null, 'FETCHING STATIONS...');
  const stations = await fetchBandStations(bandKey);
  if (!state.isRadioOn) return;
  radioState.stations = stations;
  tuneStation(0, true);
}

export function turnRadioOff() {
  state.isRadioOn = false;
  teardownRadioAudio();
  updateRadioHUD(null, 'STANDBY');
  showToast('🔇 カーラジオをOFFにしました');
}

// トンネル等でラジオをこもらせる（amount: 0=素通し 〜 1=強くこもる）
let lastMuffle = -1;
export function setRadioMuffle(amount) {
  const f = radioState.muffleFilter;
  if (!f || !radioState.audioCtx) return;
  const a = Math.round(amount * 20) / 20;
  if (a === lastMuffle) return;
  lastMuffle = a;
  const hz = 20000 * Math.pow(900 / 20000, a);
  f.frequency.setTargetAtTime(hz, radioState.audioCtx.currentTime, 0.25);
}
