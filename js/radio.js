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
    renderStationList();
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
  renderStationList();
  if (metaEl) metaEl.textContent = station ? `${station.bitrate || 128}kbps ${station.codec || 'MP3'}` : 'TUNING...';
}

const pendingFetch = {};
let tuneRequest = 0;

function normalizeStation(st) {
  if (!st || typeof st !== 'object') return null;
  const url = String(st.url_resolved || st.url || '').trim();
  const codec = String(st.codec || '').toUpperCase();
  if (!url.startsWith('https://') || url.endsWith('.m3u8') || url.endsWith('.pls')) return null;
  if (!(codec === 'MP3' || codec === 'AAC' || codec === 'AAC+' || codec === 'OGG' || codec === '')) return null;
  return {
    name: String(st.name || 'Midnight FM').trim().slice(0, 46) || 'Midnight FM',
    countrycode: String(st.countrycode || 'INTL').slice(0, 8),
    codec: codec || 'MP3',
    bitrate: Number.isFinite(Number(st.bitrate)) && Number(st.bitrate) > 0 ? Number(st.bitrate) : 128,
    url_resolved: url,
    stationuuid: st.stationuuid || ''
  };
}

async function fetchQuery(query) {
  for (const mirror of RADIO_MIRRORS) {
    const ctrl = new AbortController();
    const tId = setTimeout(() => ctrl.abort(), 3800);
    try {
      const res = await fetch(mirror + query, { signal: ctrl.signal });
      if (!res.ok) continue;
      const json = await res.json();
      if (Array.isArray(json)) return json;
    } catch (_) {} finally {
      clearTimeout(tId);
    }
  }
  return [];
}

export function fetchBandStations(bandKey) {
  if (!BAND_CONFIG[bandKey]) return Promise.resolve([]);
  if (radioCache[bandKey] && radioCache[bandKey].length > 0) return Promise.resolve(radioCache[bandKey]);
  if (pendingFetch[bandKey]) return pendingFetch[bandKey];
  pendingFetch[bandKey] = (async () => {
    const band = BAND_CONFIG[bandKey];
    const collected = [];
    const seen = new Set();
    const MAX = 24;

    // クエリを優先順に並列取得し、その順で結合（先頭ほど優先）
    const results = await Promise.all(band.queries.map(fetchQuery));
    for (const list of results) {
      for (const raw of list) {
        const st = normalizeStation(raw);
        if (!st || seen.has(st.url_resolved)) continue;
        seen.add(st.url_resolved);
        collected.push(st);
      }
    }
    // 指定国（シティポップは日本）の局を先頭へ（安定ソート）
    if (band.preferCountry) {
      collected.sort((x, y) => (y.countrycode === band.preferCountry) - (x.countrycode === band.preferCountry));
    }
    collected.length = Math.min(collected.length, MAX);
    seen.clear();
    for (const st of collected) seen.add(st.url_resolved);

    // 安定フォールバック局を末尾に追加して必ず鳴るよう保証
    for (const fb of band.fallback) {
      if (!seen.has(fb.url_resolved)) {
        seen.add(fb.url_resolved);
        collected.push(fb);
      }
    }
    radioCache[bandKey] = collected;
    return collected;
  })().finally(() => { delete pendingFetch[bandKey]; });
  return pendingFetch[bandKey];
}

// ===== 局リスト（一覧から選局） =====
// 表示中のリストのバンド（電源OFF時はプレビュー用に取得したもの）
let listBand = null;
let listStations = [];

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function renderStationList() {
  const containers = document.querySelectorAll('.station-list');
  if (!containers.length) return;
  const band = BAND_CONFIG[state.radioBand];
  const stations = state.isRadioOn && radioState.stations.length ? radioState.stations : (listBand === state.radioBand ? listStations : []);
  const activeIdx = state.isRadioOn && listBand === state.radioBand ? radioState.index : -1;
  let html;
  if (!stations.length) {
    html = `<div class="station-list-empty">${band.label} の局リストを取得中...</div>`;
  } else {
    html = stations.map((st, i) => `
      <button type="button" class="station-item${i === activeIdx ? ' station-item-active' : ''}" data-index="${i}" title="${escapeHtml(st.name)}">
        <span class="station-item-ch">${String(i + 1).padStart(2, '0')}</span>
        <span class="station-item-name">${escapeHtml(st.name)}</span>
        <span class="station-item-meta">${escapeHtml(st.countrycode || 'INTL')} · ${escapeHtml(st.bitrate || 128)}k</span>
      </button>`).join('');
  }
  containers.forEach(el => {
    el.innerHTML = html;
    const active = el.querySelector('.station-item-active');
    // ページ全体はスクロールさせず、リスト内だけで選局中の局を見える位置へ
    if (active) {
      const top = active.offsetTop; // .station-list は position: relative
      if (top < el.scrollTop || top + active.offsetHeight > el.scrollTop + el.clientHeight) {
        el.scrollTop = Math.max(0, top - el.clientHeight / 2 + active.offsetHeight / 2);
      }
    }
  });
  document.querySelectorAll('.station-list-count').forEach(el => {
    el.textContent = stations.length ? `${stations.length} STATIONS` : 'LOADING';
  });
}

// 電源OFFのままでも、選択中バンドの局一覧を読み込んで表示
export async function loadStationList(bandKey = state.radioBand) {
  if (listBand === bandKey && listStations.length) { renderStationList(); return; }
  listBand = bandKey;
  listStations = [];
  renderStationList();
  const stations = await fetchBandStations(bandKey);
  if (listBand !== bandKey) return;
  listStations = stations;
  renderStationList();
}

// 一覧の局をクリック：電源OFFならONにしてその局から再生
export function selectStationFromList(index) {
  const stations = state.isRadioOn && radioState.stations.length ? radioState.stations :
    (listBand === state.radioBand ? listStations : []);
  if (!Number.isInteger(index) || index < 0 || index >= stations.length) return;
  playStaticNoise();
  if (state.isRadioOn && listBand === state.radioBand && radioState.stations.length) {
    radioState.retries = 0;
    tuneStation(index, true);
  } else {
    turnRadioOn(state.radioBand, index);
  }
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

export async function turnRadioOn(bandKey = state.radioBand, startIndex = 0) {
  if (!BAND_CONFIG[bandKey]) return;
  const request = ++tuneRequest;
  state.isRadioOn = true;
  state.radioBand = bandKey;
  radioState.retries = 0;
  teardownRadioAudio();
  radioState.stations = [];
  playStaticNoise();
  if (listBand !== bandKey) listStations = [];
  listBand = bandKey;
  updateRadioHUD(null, 'FETCHING STATIONS...');
  const stations = await fetchBandStations(bandKey);
  if (request !== tuneRequest || !state.isRadioOn || state.radioBand !== bandKey) return;
  radioState.stations = stations;
  listStations = stations;
  tuneStation(startIndex, true);
}

export function turnRadioOff() {
  tuneRequest++;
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
