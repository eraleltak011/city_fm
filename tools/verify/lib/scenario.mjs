// =========================================================================
// 検証シナリオ（ページ読み込みから毎回まったく同じ操作列を流す）
//   同じ操作列・同じシード・同じ時刻なら、挙動が同じコードは同じ結果になる。
//   シナリオを変えたら baseline も取り直すこと（キャッシュは scenario のハッシュで分かれる）。
// =========================================================================

export const VIEWPORT = { width: 960, height: 540 };
export const SEED = 1989;
export const BASE_DATE = '1989-12-05T23:30:00+09:00';
export const FRAME_MS = 16;

// 周回距離はランドマークの少し手前（前方に見える位置）・区間/トンネルの境界・トンネル内
//   extra: そのチェックポイントの直後に行う追加の操作（時計を進める等）
const LOCATIONS = [
  {
    key: 'bayshore',
    checkpoints: [
      { lap: 110, camera: 'highway', label: 'shibaura-warehouse' },
      { lap: 1030, camera: 'cockpit', label: 'rainbow-bridge' },
      { lap: 2230, camera: 'aerial', label: 'ferris-wheel' },
      { lap: 3300, camera: 'highway', label: 'port-tunnel' }
    ]
  },
  {
    key: 'shinjuku',
    checkpoints: [
      { lap: 420, camera: 'highway', label: 'tocho' },
      { lap: 2460, camera: 'cockpit', label: 'isetan' },
      { lap: 3810, camera: 'aerial', label: 'godzilla' },
      { lap: 4500, camera: 'highway', label: 'omoide' }
    ]
  },
  {
    key: 'atami',
    checkpoints: [
      { lap: 610, camera: 'highway', label: 'moon-terrace' },
      { lap: 1310, camera: 'cockpit', label: 'castle' },
      { lap: 1690, camera: 'highway', label: 'tunnel-entry' },     // 坑口1700・街灯の±6をまたぐ
      { lap: 1760, camera: 'aerial', label: 'nishikigaura-tunnel' },
      { lap: 1850, camera: 'highway', label: 'tunnel-exit' },      // 出口1860をまたぐ
      { lap: 2000, camera: 'highway', label: 'new-akao' }
    ]
  },
  {
    key: 'sapporo',
    checkpoints: [
      { lap: 490, camera: 'highway', label: 'tv-tower', extra: 'clock-minute' },
      { lap: 1060, camera: 'cockpit', label: 'susukino' },
      { lap: 1730, camera: 'highway', label: 'river-bank' },       // 地盤なし区間の±16
      { lap: 1800, camera: 'aerial', label: 'toyohira-bridge' },
      { lap: 2180, camera: 'highway', label: 'akarenga' }
    ]
  }
];

// 他の街から戻ったときの再入場。前の街は切替で捨てるので、戻った街は作り直したもの
// （作り直しても曲率・ムード・傘・トンネルなどの登録が正しく掛かるか、捨てた街の物が残っていないか）
const REVISITS = [
  { key: 'atami', lap: 600, camera: 'highway', label: 'reenter-moon-terrace' },
  { key: 'sapporo', lap: 490, camera: 'highway', label: 'reenter-tv-tower' }
];

const SETTLE_FRAMES = 30;
const MOOD_FRAMES = 10;
const EXTRA_MOODS = ['rain', 'snow', 'sunset'];

// steps: { act } | { frames, capture?, snapshot? }
//   capture を付けたステップでは、画像に加えて軽量スナップショット（ジオメトリと画素のハッシュを省略）も取る。
//   snapshot を付けたステップでは、全項目のスナップショットを取る。
export function buildScenario({ locations } = {}) {
  const steps = [];
  const want = key => !locations || locations.includes(key);
  steps.push({ frames: SETTLE_FRAMES, capture: 'title-aerial', snapshot: 'title' });
  steps.push({ act: { type: 'start' } });
  steps.push({ frames: SETTLE_FRAMES, capture: 'start-cockpit' });

  for (const loc of LOCATIONS) {
    if (!want(loc.key)) continue;
    steps.push({ act: { type: 'location', value: loc.key } });
    steps.push({ act: { type: 'mood', value: 'midnight' } });
    for (const cp of loc.checkpoints) {
      steps.push({ act: { type: 'lap', value: cp.lap } });
      steps.push({ act: { type: 'camera', value: cp.camera } });
      steps.push({ frames: SETTLE_FRAMES, capture: `${loc.key}-${cp.label}-${cp.camera}` });
      if (cp.extra === 'clock-minute') {
        // 時計の分を切り替える（1分進めてから1秒以上回す）
        steps.push({ act: { type: 'advanceClock', value: 60000 } });
        steps.push({ frames: 70 });
        steps.push({ act: { type: 'lap', value: cp.lap } });   // 時計の文字盤が映る位置へ戻す
        steps.push({ frames: 5, capture: `${loc.key}-${cp.label}-clock-next-minute`, snapshot: `${loc.key}-clock` });
      }
    }
    for (const mood of EXTRA_MOODS) {
      steps.push({ act: { type: 'mood', value: mood } });
      steps.push({ frames: MOOD_FRAMES, capture: `${loc.key}-mood-${mood}` });
    }
    // 雨→深夜の往復で、濡れた路面などが元に戻るか
    steps.push({ act: { type: 'mood', value: 'midnight' } });
    steps.push({ frames: MOOD_FRAMES, capture: `${loc.key}-mood-back-midnight`, snapshot: loc.key });
  }

  for (const r of REVISITS) {
    if (!want(r.key)) continue;
    steps.push({ act: { type: 'location', value: r.key } });
    steps.push({ act: { type: 'lap', value: r.lap } });
    steps.push({ act: { type: 'camera', value: r.camera } });
    steps.push({ frames: SETTLE_FRAMES, capture: `${r.key}-${r.label}-${r.camera}`, snapshot: `${r.key}-reenter` });
  }
  return steps;
}
