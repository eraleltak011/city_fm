// 走行音の決め方と、設定の保存を、音も画面も使わずに確かめる（npm run verify:sound）
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const { driveMix, engineRpm } = await import('../../js/driveSound.js');
const { prefs, loadPrefs, savePref } = await import('../../js/prefs.js');

const mix = (s) => ({ ...driveMix({ kmh: 60, tunnel: 0, camera: 'cockpit', ...s }, {}) });
const loud = (m) => (m.engine + m.road + m.wind + m.spray + m.rain) * m.master;

// 回転数：止まっても振り切っても現実の範囲、ギアの中では上がり続ける
for (let v = 0; v <= 400; v++) {
  const rpm = engineRpm(v);
  assert.ok(rpm >= 850 && rpm <= 3300, `rpm ${rpm} at ${v}km/h`);
}
assert.ok(engineRpm(60) < 2000, '巡航は低い回転');
assert.ok(engineRpm(33) > engineRpm(20) && engineRpm(35) < engineRpm(33), 'ギアが上がると回転が落ちる');

// 速いほど大きい・雨は空の下だけ・雪は静か・ラジオの間は下がる
for (const camera of ['cockpit', 'highway', 'aerial', 'bayside']) {
  let last = 0;
  for (const kmh of [30, 60, 90, 120]) {
    const now = loud(mix({ kmh, camera }));
    assert.ok(now > last, `${camera} ${kmh}km/h`);
    last = now;
  }
  const rain = mix({ camera, rain: true });
  assert.ok(rain.rain > 0 && rain.drops > 0 && rain.spray > 0);
  const covered = mix({ camera, rain: true, tunnel: 1 });
  assert.ok(covered.rain === 0 && covered.drops === 0 && covered.spray === 0, 'トンネルの中に雨は降らない');
  assert.equal(mix({ camera }).rain, 0);
  assert.ok(loud(mix({ camera, snow: true })) < loud(mix({ camera })));
  assert.equal(mix({ camera, radio: true }).master, mix({ camera }).master / 2);
}
for (const value of Object.values(mix({ kmh: 400, rain: true }))) assert.ok(Number.isFinite(value) && value >= 0);

// 設定：正しい値だけ残し、壊れた記録では初期値のまま動く
store.set('cityfm.cruise.prefs', '{"filter":"__proto__","speed":999,"volume":"loud","band":"citypop","sound":"soft"}');
loadPrefs();
assert.deepEqual(prefs, { sound: 'soft', band: 'citypop' });
savePref('speed', 95);
savePref('speed', 20);
savePref('unknown', 1);
assert.deepEqual(JSON.parse(store.get('cityfm.cruise.prefs')), { sound: 'soft', band: 'citypop', speed: 95 });
store.set('cityfm.cruise.prefs', '{broken');
loadPrefs();
assert.equal(prefs.speed, 95);
console.log('drive sound & prefs: ok');
