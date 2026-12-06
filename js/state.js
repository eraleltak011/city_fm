// =========================================================================
// アプリケーション共有状態 & トースト通知
// =========================================================================

import { CONFIG } from './config.js';

export const state = {
  isStarted: false,
  isReady: false,
  location: 'bayshore',
  mood: 'midnight',
  screenFilter: 'tokyo_static',
  cameraMode: 'aerial',
  speedKmh: 60,
  laneIndex: 0,
  drivingLaneIndex: 0, // 横移動が完了した車線
  passTarget: null,
  passTargetSpawnId: 0,
  passElapsed: 0,
  drivingMode: 'cruise',
  actualSpeedMps: null, // 追従減速を反映したワールド速度
  carX: CONFIG.LANE_X[0],
  carVX: 0, // 横方向の速度（S字の車線変更用）
  carAX: 0, // 横方向の加速度（車体ロール用）
  carSteerX: CONFIG.LANE_X[0], // ハンドル操作を表す平滑化した目標X
  laneSignalLead: 0, // 車線変更前にウインカーだけ出す残り時間
  carRoll: 0,
  autoEvadeCooldown: 0,
  lapDistance: 0,
  lapCount: 1,
  courseCurveX: 0,
  courseSlopeY: 0,
  celestialBaseX: 85,
  celestialBaseY: 120,
  isRadioOn: false,
  isRadioPlaying: false,
  radioBand: 'citypop',
  radioVolume: 0.75,
  beatEnergy: 0,
  orbitYaw: 0,
  orbitPitch: 0.08,
  isDragging: false,
  pointerDownTime: 0,
  pointerStart: { x: 0, y: 0 },
  lastPointer: { x: 0, y: 0 },
  isPanelOpen: false,
  isZen: false,
  isSwitchingLocation: false
};

// トースト表示
let toastTimer = null;
export function showToast(msg) {
  const box = document.getElementById('toast-box');
  const txt = document.getElementById('toast-text');
  if (!box || !txt) return;
  txt.textContent = msg;
  box.classList.remove('opacity-0', '-translate-y-2');
  box.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.classList.remove('opacity-100', 'translate-y-0');
    box.classList.add('opacity-0', '-translate-y-2');
  }, 2400);
}
