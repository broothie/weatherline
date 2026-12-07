import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLACE,
  radarTimeline,
  condition,
  currentPlace,
  hasRadar,
  hourlyStart,
  radarTiles,
  type Forecast,
} from '../src/data';

test('forecast radar coverage includes Seattle', () => {
  assert.equal(hasRadar(DEFAULT_PLACE), true);
  assert.equal(hasRadar(currentPlace(20.88, -156.45)), false);
  assert.equal(hasRadar(currentPlace(61.22, -149.9)), false);
  assert.equal(hasRadar(currentPlace(35.68, 139.76)), false);
});
test('location is represented independently of city search', () => {
  assert.deepEqual(currentPlace(20.88, -156.45), {
    id: -1,
    name: 'Current location',
    latitude: 20.88,
    longitude: -156.45,
  });
});
test('hourly forecast begins at the local reporting hour', () => {
  const data = {
    current: { time: '2026-12-04T10:15' },
    hourly: {
      time: ['2026-12-04T09:00', '2026-12-04T10:00', '2026-12-04T11:00'],
    },
  } as Forecast;
  assert.equal(hourlyStart(data), 1);
  assert.equal(condition(85), 'Snow');
  assert.equal(condition(95), 'Thunderstorms');
});

test('forecast uses the next eight quarter hours and the published UTC model run across midnight', () => {
  const run = Date.parse('2026-12-06T21:00:00Z');
  const now = Date.parse('2026-12-07T00:09:00Z');
  const frames = radarTimeline(run, now);
  assert.equal(frames.length, 9);
  assert.equal(frames[0].stamp, Date.parse('2026-12-07T00:00:00Z'));
  assert.equal(frames[8].stamp, Date.parse('2026-12-07T02:00:00Z'));
  assert.match(
    radarTiles(frames[1]),
    /REFD-F0195-202612062100\/\{z\}\/\{x\}\/\{y\}\.png$/,
  );
  assert.equal(radarTimeline(run, run + 19 * 3600000).length, 0);
  assert.equal(radarTimeline(run, run)[0].stamp, run);
});
