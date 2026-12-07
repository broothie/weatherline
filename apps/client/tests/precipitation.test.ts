import assert from 'node:assert/strict';
import test from 'node:test';
import { precipitationSeries } from '../src/precipitation';

test('mixed precipitation stacks use millimeters of water equivalent', () => {
  const series = precipitationSeries({
    time: ['2026-12-07T00:15', '2026-12-07T00:30', '2026-12-07T00:45'],
    precipitation: [3, 0, null],
    rain: [0.75],
    showers: [0.25],
    snowfall: [0.7],
    hail: [1],
  });
  assert.deepEqual(
    [...series.values()],
    [
      {
        amount: 3,
        layers: [
          { type: 'Rain', amount: 1 },
          { type: 'Snow', amount: 1 },
          { type: 'Hail', amount: 1 },
        ],
      },
      { amount: 0, layers: [] },
    ],
  );
});
