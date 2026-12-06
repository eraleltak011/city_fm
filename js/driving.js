// 描画に依存しない追従・車線変更判断。速度はワールド座標のm/s。
import { CONFIG } from './config.js';

export const LANE_CHANGE_LOOKAHEAD = 3;
export const PLAYER_Z = 5.2;

export function physicallyOccupiesLane(car, lane) {
  return Math.abs(car.position.x - CONFIG.LANE_X[lane]) < (car.userData.width || 2) / 2 + 1;
}

export function occupiesLane(car, lane) {
  const data = car.userData;
  return data.laneIdx === lane || data.targetLaneIdx === lane
    || physicallyOccupiesLane(car, lane);
}

function halfLengths(a, b) {
  return ((a.userData.length || 4.8) + (b.userData.length || 4.8)) / 2;
}

function safeBeside(subject, other, lane) {
  if (subject === other || subject.userData.isOncoming !== other.userData.isOncoming
    || !occupiesLane(other, lane)) return true;
  const direction = subject.userData.isOncoming ? 1 : -1;
  const ahead = (other.position.z - subject.position.z) * direction;
  const gap = Math.abs(ahead) - halfLengths(subject, other);
  const followerSpeed = ahead >= 0 ? subject.userData.speed : other.userData.speed;
  const leaderSpeed = ahead >= 0 ? other.userData.speed : subject.userData.speed;
  // 合流完了までの接近分も確保する。長いバスや後方からの高速車も対象。
  const needed = Math.max(12, followerSpeed * 0.8)
    + Math.max(0, followerSpeed - leaderSpeed) * LANE_CHANGE_LOOKAHEAD;
  return gap >= needed;
}

export function canChangeLane(subject, lane, cars, player = null) {
  // 同じ進行方向の2車線だけを許可する。
  if (subject.userData.isOncoming ? lane < 2 || lane > 3 : lane < 0 || lane > 1) return false;
  for (let i = 0; i < cars.length; i++) {
    if (!safeBeside(subject, cars[i], lane)) return false;
  }
  return !player || safeBeside(subject, player, lane);
}

export function leaderInLane(subject, lane, cars, player = null) {
  const direction = subject.userData.isOncoming ? 1 : -1;
  let nearest = null;
  let nearestGap = Infinity;
  for (let i = 0; i <= cars.length; i++) {
    const other = i === cars.length ? player : cars[i];
    if (!other || subject === other || subject.userData.isOncoming !== other.userData.isOncoming
      || !occupiesLane(other, lane)) continue;
    const distance = (other.position.z - subject.position.z) * direction;
    const gap = distance - halfLengths(subject, other);
    if (distance > 0 && gap < nearestGap) {
      nearest = other;
      nearestGap = gap;
    }
  }
  return nearest;
}

export function bumperGap(subject, leader) {
  return (leader.position.z - subject.position.z) * (subject.userData.isOncoming ? 1 : -1)
    - halfLengths(subject, leader);
}

export function needsToPass(subject, lane, cars, player = null) {
  const leader = leaderInLane(subject, lane, cars, player);
  if (!leader) return false;
  const closing = subject.userData.baseSpeed - leader.userData.speed;
  return closing > 1 && bumperGap(subject, leader) < Math.max(42, closing * 5 + 20);
}

export function canReturnToCruising(subject, lane, cars, player = null) {
  if (!canChangeLane(subject, lane, cars, player)) return false;
  const leader = leaderInLane(subject, lane, cars, player);
  // 復帰直後に同じ低速車を再び追い越す往復を防ぐ。
  return !leader || subject.userData.baseSpeed <= leader.userData.speed + 1
    || bumperGap(subject, leader) > Math.max(65, subject.userData.baseSpeed * 3);
}

export function followingSpeed(subject, cars, player, dt) {
  const data = subject.userData;
  let desired = data.desiredSpeed ?? data.baseSpeed;
  let emergencyLimit = Infinity;
  // 車線変更中は移動元・移動先の両方の先行車を追従対象にする。
  for (let lane = 0; lane < CONFIG.LANE_X.length; lane++) {
    // 合流先は先読みし、元車線は車体が抜けるまで追従する。
    if (lane !== data.targetLaneIdx && !physicallyOccupiesLane(subject, lane)) continue;
    const leader = leaderInLane(subject, lane, cars, player);
    if (!leader) continue;
    const gap = bumperGap(subject, leader);
    const speed = leader.userData.speed;
    desired = Math.min(desired, Math.max(0, speed + (gap - 6 - data.speed) * 0.65));
    // 1フレームで先行車を突き抜けないための最終制限。
    emergencyLimit = Math.min(emergencyLimit, speed + Math.max(0, gap - 2) / Math.max(dt, 0.001));
  }
  const next = data.speed + Math.max(-8 * dt, Math.min(2.5 * dt, desired - data.speed));
  return Math.max(0, Math.min(next, emergencyLimit));
}

export function updateFollowingSpeed(subject, cars, player, dt) {
  const previous = subject.userData.speed;
  subject.userData.speed = followingSpeed(subject, cars, player, dt);
  subject.userData.isBraking = subject.userData.speed < previous - 0.01;
}

export function hasClearedPass(subject, target, spawnId) {
  if (!target || target.userData.spawnId !== spawnId) return true;
  const behind = (subject.position.z - target.position.z)
    * (subject.userData.isOncoming ? 1 : -1) - halfLengths(subject, target);
  return behind > Math.max(18, subject.userData.speed * 0.6);
}
