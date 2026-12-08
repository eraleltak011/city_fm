// =========================================================================
// 他車トラフィックと自車の走り（自律車線変更・追越AI、自車のサスペンション）
//   車のモデルと共有材質は js/vehicles.js。
// =========================================================================

import { CONFIG, MOODS } from './config.js';
import { state } from './state.js';
import { PLAYER_Z, canChangeLane, canReturnToCruising, needsToPass,
  updateFollowingSpeed, followingSpeed, leaderInLane, hasClearedPass } from './driving.js';
import { headBeamMat, playerBeamMat, tailPoolMat, playerTailPoolMat, trafficCars, setRearLamps,
  DETAIL_DISTANCE, playerCar, updateSpokes } from './vehicles.js';

// 自車も他車と同じ安全基準で判断する。毎フレームの一時オブジェクト生成を避ける。
const playerVehicle = {
  position: { x: CONFIG.LANE_X[0], z: PLAYER_Z },
  userData: { laneIdx: 0, targetLaneIdx: 0, speed: 0, baseSpeed: 0,
    length: 4.8, width: 2, isOncoming: false, isBraking: false }
};

function syncPlayer(speed) {
  playerVehicle.position.x = state.carX;
  playerVehicle.userData.laneIdx = state.drivingLaneIndex;
  playerVehicle.userData.targetLaneIdx = state.laneIndex;
  playerVehicle.userData.speed = speed;
  playerVehicle.userData.baseSpeed = state.speedKmh * CONFIG.WORLD_SPEED_PER_KMH;
}

export function updatePlayerDriving(dt) {
  const cruiseSpeed = state.speedKmh * CONFIG.WORLD_SPEED_PER_KMH;
  const speed = state.actualSpeedMps === null ? cruiseSpeed : state.actualSpeedMps;
  if (Math.abs(state.carX - CONFIG.LANE_X[state.laneIndex]) < 0.06) {
    state.drivingLaneIndex = state.laneIndex;
  }
  syncPlayer(speed);
  state.autoEvadeCooldown = Math.max(0, state.autoEvadeCooldown - dt);
  if (state.laneIndex === 1) state.passElapsed += dt;
  // 左を巡航し、追い越す相手を抜き切るまでは復帰しない。
  if (state.drivingLaneIndex === state.laneIndex && state.autoEvadeCooldown === 0) {
    let target = state.laneIndex;
    if (target === 0 && needsToPass(playerVehicle, 0, trafficCars)
      && canChangeLane(playerVehicle, 1, trafficCars)) {
      target = 1;
      state.passTarget = leaderInLane(playerVehicle, 0, trafficCars);
      state.passTargetSpawnId = state.passTarget.userData.spawnId;
      state.passElapsed = 0;
    } else if (target === 1
      && (hasClearedPass(playerVehicle, state.passTarget, state.passTargetSpawnId) || state.passElapsed > 18)
      && canReturnToCruising(playerVehicle, 0, trafficCars)) target = 0;
    if (target !== state.laneIndex) {
      state.laneIndex = target;
      state.laneSignalLead = 0.6;
      state.autoEvadeCooldown = 3;
      playerVehicle.userData.targetLaneIdx = target;
    }
  }
  playerVehicle.userData.desiredSpeed = cruiseSpeed
    + (state.laneIndex === 1 ? CONFIG.PASS_BOOST_KMH * CONFIG.WORLD_SPEED_PER_KMH : 0);
  updateFollowingSpeed(playerVehicle, trafficCars, null, dt);
  state.actualSpeedMps = playerVehicle.userData.speed;
  state.drivingMode = state.actualSpeedMps < cruiseSpeed - 0.5 ? 'following'
    : state.laneIndex === 1 ? 'passing'
    : state.drivingLaneIndex === 1 ? 'returning' : 'cruise';
  if (state.drivingLaneIndex === 0 && state.laneIndex === 0) state.passTarget = null;
  return state.actualSpeedMps;
}

function beginLaneChange(data, target, passTarget = null) {
  data.passTarget = passTarget;
  data.passTargetSpawnId = passTarget ? passTarget.userData.spawnId : 0;
  data.passElapsed = 0;
  data.signalDirection = Math.sign(CONFIG.LANE_X[target] - CONFIG.LANE_X[data.laneIdx]);
  data.targetLaneIdx = target; // 合流先を予約し、他車の同時割り込みを防ぐ。
  data.signalLead = 0.65;
  data.signalTimer = 3.5;
  data.laneChangeTimer = 5;
}

function respawnCar(car, index, behindPlayer) {
  const data = car.userData;
  const lane = data.isOncoming ? 3 : 0;
  let z = behindPlayer ? 45 : -510 - index * 7;
  // 同じ場所への再出現を避ける。移動先も予約車線として確認する。
  for (let attempt = 0; attempt <= trafficCars.length; attempt++) {
    let clear = true;
    for (let i = 0; i < trafficCars.length; i++) {
      const other = trafficCars[i];
      if (other === car || other.userData.isOncoming !== data.isOncoming) continue;
      if ((other.userData.laneIdx === lane || other.userData.targetLaneIdx === lane)
        && Math.abs(z - other.position.z) < (data.length + other.userData.length) / 2 + 18) {
        clear = false;
        break;
      }
    }
    if (clear) break;
    // 後方の再出現地点が塞がっていれば、空くまで前方の描画範囲外で待つ。
    if (behindPlayer) return;
    z -= 25;
  }
  car.position.set(CONFIG.LANE_X[lane], 0.02, z);
  data.steerX = CONFIG.LANE_X[lane];
  data.vx = 0;
  car.rotation.y = 0;
  car.rotation.z = 0;
  data.laneIdx = lane;
  data.targetLaneIdx = lane;
  data.speed = data.baseSpeed;
  data.desiredSpeed = data.baseSpeed;
  data.plannedSpeed = data.baseSpeed;
  data.spawnId++;
  data.passTarget = null;
  data.passElapsed = 0;
  data.signalTimer = 0;
  data.signalLead = 0;
  data.signalDirection = 0;
  data.laneChangeTimer = 3;
  data.isBraking = false;
}

export function updateTraffic(dt, elapsed, speedMps, playerZ = PLAYER_Z) {
  // 昼は乾いた路面。車両の光束も街灯のroadGlowと揃えて消す。
  const daylight = !!MOODS[state.mood].daylight;
  headBeamMat.opacity = daylight ? 0 : 0.32;
  playerBeamMat.opacity = daylight ? 0 : 0.38;
  tailPoolMat.opacity = daylight ? 0 : 0.4;
  playerTailPoolMat.opacity = daylight ? 0 : 0.2;
  syncPlayer(speedMps);
  playerVehicle.position.z = playerZ;
  const blinkOn = Math.floor(elapsed * 2.5) % 2 === 0;

  // 全車の判断と追従速度を、移動前の同じ座標で計算する。
  for (let i = 0; i < trafficCars.length; i++) {
    const car = trafficCars[i];
    const data = car.userData;
    data.laneChangeTimer = Math.max(0, data.laneChangeTimer - dt);
    if (data.passTarget) data.passElapsed += dt;
    if (data.laneIdx === data.targetLaneIdx && data.laneChangeTimer === 0) {
      const cruising = data.isOncoming ? 3 : 0;
      const passing = data.isOncoming ? 2 : 1;
      if (data.laneIdx === cruising && needsToPass(car, cruising, trafficCars, playerVehicle)
        && canChangeLane(car, passing, trafficCars, playerVehicle)) {
        beginLaneChange(data, passing, leaderInLane(car, cruising, trafficCars, playerVehicle));
      } else if (data.laneIdx === passing
        && (hasClearedPass(car, data.passTarget, data.passTargetSpawnId) || data.passElapsed > 18)
        && canReturnToCruising(car, cruising, trafficCars, playerVehicle)) {
        beginLaneChange(data, cruising);
      }
    }
    if (data.signalLead > 0) {
      data.signalLead = Math.max(0, data.signalLead - dt);
      // ウインカー先行点灯後に再確認。まだ横移動していないので安全に中止できる。
      if (data.signalLead === 0 && !canChangeLane(car, data.targetLaneIdx, trafficCars, playerVehicle)) {
        data.targetLaneIdx = data.laneIdx;
        data.signalTimer = 0;
        data.signalDirection = 0;
        data.passTarget = null;
        data.laneChangeTimer = 2;
      }
    }
    // 大型車は巡航速度を維持、乗用車は追い越し中だけ小さく加速する。
    data.desiredSpeed = data.baseSpeed
      + (data.passTarget && data.type < 4 ? 3 : 0);
  }

  // 速度計画を全車で確定してから反映し、配列順による追従判断の偏りを避ける。
  for (let i = 0; i < trafficCars.length; i++) {
    trafficCars[i].userData.plannedSpeed = followingSpeed(trafficCars[i], trafficCars, playerVehicle, dt);
  }
  for (let i = 0; i < trafficCars.length; i++) {
    const data = trafficCars[i].userData;
    data.isBraking = data.plannedSpeed < data.speed - 0.01;
    data.speed = data.plannedSpeed;
  }

  for (let i = 0; i < trafficCars.length; i++) {
    const car = trafficCars[i];
    const data = car.userData;
    car.position.z += (speedMps + (data.isOncoming ? data.speed : -data.speed)) * dt;
    if (car.position.z > 55) respawnCar(car, i, false);
    else if (!data.isOncoming && car.position.z < -700) respawnCar(car, i, true);

    // 自車と同じS字の車線変更（平滑化したハンドル目標に臨界減衰ばねで追従）。
    const targetX = CONFIG.LANE_X[data.targetLaneIdx];
    if (data.signalLead === 0) data.steerX += (targetX - data.steerX) * Math.min(1, dt * 3);
    const ax = 9 * (data.steerX - car.position.x) - 6 * data.vx;
    data.vx += ax * dt;
    car.position.x += data.vx * dt;
    // 車首は横移動の向きへ（進行方向に対する横速度の角度）、車体は横加速度と逆へ傾ける。
    car.rotation.y = (data.isOncoming ? 1 : -1) * Math.atan(data.vx / Math.max(6, data.speed)) * 0.6;
    car.rotation.z = Math.max(-0.05, Math.min(0.05, ax * 0.006));
    if (data.signalLead === 0 && Math.abs(targetX - car.position.x) < 0.06 && Math.abs(data.vx) < 0.2) {
      car.position.x = targetX;
      data.steerX = targetX;
      data.vx = 0;
      data.laneIdx = data.targetLaneIdx;
      car.rotation.y = 0;
      car.rotation.z = 0;
    }

    if (data.wheels) for (let w = 0; w < data.wheels.length; w++) {
      const wheel = data.wheels[w];
      wheel.rotation.x = (wheel.rotation.x + (data.isOncoming ? -1 : 1) * data.speed * dt / wheel.userData.radius) % (Math.PI * 2);
    }
    data.signalTimer = Math.max(0, data.signalTimer - dt);
    const signalling = data.signalTimer > 0 || data.laneIdx !== data.targetLaneIdx;
    // 横移動完了直前でも、保存した方向を使って点滅方向を維持する。
    const right = data.isOncoming ? data.signalDirection < 0 : data.signalDirection > 0;
    setRearLamps(data.lamps, data.isBraking ? 2.5 : 1.75,
      signalling && !right && blinkOn ? 2.8 : 0.08, signalling && right && blinkOn ? 2.8 : 0.08);
    const near = Math.abs(car.position.z - playerZ) < DETAIL_DISTANCE;
    if (near !== data.detailVisible) {
      data.detailVisible = near;
      for (let d = 0; d < data.detailMeshes.length; d++) data.detailMeshes[d].visible = near;
    }
    car.updateMatrix();
  }
  updatePlayerCar(dt, elapsed, playerZ, blinkOn);
  updateSpokes();
}

// 自車の姿勢：加減速でノーズが沈む／浮く、車線変更の横加速度でロール。
// どちらもサスペンションを模した減衰ばねで、わずかに揺り返す。
const suspension = { pitch: 0, pitchVel: 0, roll: 0, rollVel: 0, prevSpeed: -1, accel: 0 };
function updatePlayerCar(dt, elapsed, playerZ, blinkOn) {
  const car = playerCar;
  const data = car.userData;
  const visible = state.cameraMode !== 'cockpit';
  car.visible = visible;
  if (visible !== data.detailVisible) {
    data.detailVisible = visible; // スポーク（InstancedMesh）も一緒に隠す
    for (let d = 0; d < data.detailMeshes.length; d++) data.detailMeshes[d].visible = visible;
  }
  const speed = playerVehicle.userData.speed;
  if (suspension.prevSpeed < 0) suspension.prevSpeed = speed;
  const longAccel = (speed - suspension.prevSpeed) / Math.max(dt, 1e-3);
  suspension.prevSpeed = speed;
  suspension.accel += (longAccel - suspension.accel) * Math.min(1, dt * 6);
  if (!visible) return;

  const pitchTarget = Math.max(-0.028, Math.min(0.018, suspension.accel * 0.004));
  const rollTarget = Math.max(-0.045, Math.min(0.045, state.carAX * 0.005));
  suspension.pitchVel += ((pitchTarget - suspension.pitch) * 70 - suspension.pitchVel * 10) * dt;
  suspension.pitch += suspension.pitchVel * dt;
  suspension.rollVel += ((rollTarget - suspension.roll) * 70 - suspension.rollVel * 10) * dt;
  suspension.roll += suspension.rollVel * dt;

  const roadBuzz = Math.sin(elapsed * 17.3) * Math.sin(elapsed * 5.1) * 0.004 * Math.min(1, speed / 40);
  car.position.set(state.carX, 0.02 + roadBuzz, playerZ);
  car.rotation.set(suspension.pitch, -Math.atan(state.carVX / Math.max(6, speed)) * 0.6, suspension.roll);

  if (data.wheels) for (let w = 0; w < data.wheels.length; w++) {
    const wheel = data.wheels[w];
    wheel.rotation.x = (wheel.rotation.x + speed * dt / wheel.userData.radius) % (Math.PI * 2);
  }
  const signalling = state.laneIndex !== state.drivingLaneIndex;
  const right = CONFIG.LANE_X[state.laneIndex] > state.carX;
  setRearLamps(data.lamps, suspension.accel < -1.2 ? 2.6 : 1.75,
    signalling && !right && blinkOn ? 2.8 : 0.08, signalling && right && blinkOn ? 2.8 : 0.08);
  car.updateMatrix();
}
