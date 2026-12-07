import assert from 'node:assert/strict';
import test from 'node:test';
import { forecastPath, regionRoute } from '@weatherline/weather';
import api from '../src/index';

test('rejects invalid coordinates before contacting the provider', async () => {
  for (const latitude of ['', 'bad', '91']) {
    const response = await api.fetch(
      new Request(
        'https://example.test/api/v1/forecast?longitude=0&units=celsius&latitude=' +
          latitude,
      ),
    );
    assert.equal(response.status, 400);
  }
});

test('serves the shared forecast contract and handles provider failures', async (t) => {
  const forecast = {
    timezone: 'UTC',
    current: {
      time: '2026-12-06T12:00',
      temperature_2m: 8,
      apparent_temperature: 7,
      relative_humidity_2m: 80,
      weather_code: 3,
      wind_speed_10m: 12,
    },
    hourly: {
      time: ['2026-12-06T12:00'],
      temperature_2m: [8],
      weather_code: [3],
      precipitation_probability: [null],
    },
    daily: {
      time: ['2026-12-06'],
      temperature_2m_max: [9],
      temperature_2m_min: [3],
      weather_code: [3],
      precipitation_probability_max: [20],
    },
  };
  const provider = t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(new URL(url).searchParams.get('wind_speed_unit'), 'kmh');
    return Response.json(forecast);
  });
  const request = new Request(
    'https://example.test' +
      forecastPath({ latitude: 0, longitude: 0 }, 'celsius'),
  );
  const response = await api.fetch(request);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), forecast);
  provider.mock.mockImplementation(async () => Response.json({}));
  assert.equal((await api.fetch(request)).status, 502);
});

test('returns an uncached country hint or null when IP location is unknown', async () => {
  for (const country of ['CA', 'XX', 'T1', undefined]) {
    const request = Object.assign(
      new Request('https://example.test' + regionRoute),
      {
        cf: { country },
      },
    );
    const response = await api.fetch(request);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.deepEqual(await response.json(), {
      country: country === 'CA' ? 'CA' : null,
      place: null,
    });
  }
});

test('returns an approximate starting place from edge coordinates', async () => {
  const request = Object.assign(
    new Request('https://example.test' + regionRoute),
    {
      cf: {
        city: 'London',
        country: 'GB',
        latitude: '51.5074',
        longitude: '-0.1278',
      },
    },
  );
  const { place } = await (await api.fetch(request)).json();
  assert.deepEqual(place, {
    id: -3,
    name: 'Near London',
    latitude: 51.51,
    longitude: -0.13,
  });
});
