import {
  regionRoute,
  forecastPath,
  forecastSchema,
  type Forecast,
  type Place,
  type Units,
  type RadarFrame,
} from '@weatherline/weather';
export { hasRadar } from '@weatherline/weather';
export type { Forecast, Place, Units, RadarFrame } from '@weatherline/weather';
export const DEFAULT_PLACE: Place = {
  id: 5809844,
  name: 'Seattle',
  admin1: 'Washington',
  country: 'United States',
  country_code: 'US',
  latitude: 47.6062,
  longitude: -122.3321,
  timezone: 'America/Los_Angeles',
};
async function json<T>(url: string, signal?: AbortSignal): Promise<T> {
  const result = await fetch(url, { signal });
  if (!result.ok) throw new Error('Request failed (' + result.status + ')');
  return result.json();
}
async function lookupPlaces(name: string, signal?: AbortSignal) {
  const p = await json<{ results?: Place[] }>(
    'https://geocoding-api.open-meteo.com/v1/search?' +
      new URLSearchParams({ name, count: '6', language: 'en', format: 'json' }),
    signal,
  );
  return p.results ?? [];
}
export class InvalidCoordinates extends Error {}

function coordinatePlace(query: string): Place | null {
  const match =
    /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:\s*,\s*|\s+)([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/.exec(
      query,
    );
  if (!match) return null;
  const latitude = Number(match[1]),
    longitude = Number(match[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    throw new InvalidCoordinates(
      'Use latitude from −90 to 90 and longitude from −180 to 180.',
    );
  }
  return { id: -2, latitude, longitude, name: `${latitude}, ${longitude}` };
}

async function searchMap(
  query: string,
  signal?: AbortSignal,
): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: '6', lang: 'en' });
  const response = await json<{
    features: {
      geometry: { coordinates: [number, number] };
      properties: {
        name?: string;
        housenumber?: string;
        street?: string;
        city?: string;
        state?: string;
        postcode?: string;
        country?: string;
        countrycode?: string;
      };
    }[];
  }>('https://photon.komoot.io/api/?' + params, signal);
  return response.features.map(({ geometry, properties: p }, i) => {
    const [longitude, latitude] = geometry.coordinates;
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const name = p.name || street || p.city || p.postcode || query;
    const context = [...new Set([street, p.city, p.state, p.postcode])].filter(
      (part) => part && part !== name,
    );
    return {
      id: i,
      name,
      latitude,
      longitude,
      admin1: context.join(', '),
      country: p.country,
      country_code: p.countrycode,
    };
  });
}

export async function searchPlaces(input: string, signal?: AbortSignal) {
  const name = input.trim();
  const point = coordinatePlace(name);
  if (point) return [point];
  const zip = /^(\d{5})-\d{4}$/.exec(name);
  const query = zip?.[1] ?? name;
  try {
    const places = await lookupPlaces(query, signal);
    if (places.length) return places;
    const expanded = query.replace(/^mt\.?\s+/i, 'Mount ');
    if (expanded !== query) {
      const mountains = await lookupPlaces(expanded, signal);
      if (mountains.length) return mountains;
    }
  } catch (error) {
    if (signal?.aborted) throw error;
  }
  return searchMap(name, signal);
}
function apiUrl(path: string) {
  const origin =
    process.env.EXPO_PUBLIC_API_ORIGIN ??
    (__DEV__ ? 'http://localhost:8787' : '');
  return origin.replace(/\/$/, '') + path;
}
export function getRegion(signal: AbortSignal) {
  return json<{ country: string | null; place?: Place | null }>(
    apiUrl(regionRoute),
    signal,
  );
}
export async function getForecast(
  place: Place,
  units: Units,
  signal?: AbortSignal,
) {
  const data = await json<unknown>(apiUrl(forecastPath(place, units)), signal);
  return forecastSchema.parse(data);
}
export const BASEMAP = 'https://tiles.openfreemap.org/styles/positron';
export const RADAR_CREDIT =
  'Forecast: NOAA HRRR via Iowa Environmental Mesonet';
const IEM = 'https://mesonet.agron.iastate.edu';
const MINUTE = 60_000;

export async function getForecastRun(signal: AbortSignal) {
  const metadata = await json<{ model_init_utc: string }>(
    IEM + '/data/gis/images/4326/hrrr/refd_1080.json',
    signal,
  );
  const run = Date.parse(metadata.model_init_utc);
  if (!Number.isFinite(run) || run > Date.now())
    throw new Error('Invalid HRRR initialization');
  return run;
}

export function radarTimeline(run: number | null, now: number): RadarFrame[] {
  const step = 15 * MINUTE;
  const current = Math.floor(now / step) * step;
  if (run === null || current < run) return [];
  const end = Math.min(current + 120 * MINUTE, run + 1080 * MINUTE);
  const frames: RadarFrame[] = [];
  for (let stamp = current; stamp <= end; stamp += step)
    frames.push({ stamp, run });
  return frames;
}

export function radarTiles(frame: RadarFrame) {
  const run = new Date(frame.run)
    .toISOString()
    .replace(/[-:T]/g, '')
    .slice(0, 12);
  const lead = String((frame.stamp - frame.run) / MINUTE).padStart(4, '0');
  return (
    IEM +
    '/cache/tile.py/1.0.0/hrrr::REFD-F' +
    lead +
    '-' +
    run +
    '/{z}/{x}/{y}.png'
  );
}
export function currentPlace(latitude: number, longitude: number): Place {
  return { id: -1, name: 'Current location', latitude, longitude };
}
export function frameTime(frame: number, tz?: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
    timeZone: tz || 'UTC',
  }).format(frame);
}
export function hourlyStart(data: Forecast) {
  const hour = data.current.time.slice(0, 13);
  const found = data.hourly.time.findIndex((t) => t.slice(0, 13) >= hour);
  return found < 0 ? 0 : found;
}
export function condition(code: number) {
  if (code === 0) return 'Clear';
  if (code === 1 || code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
  if (code >= 95) return 'Thunderstorms';
  if ([56, 57, 66, 67].includes(code)) return 'Freezing rain';
  if (code >= 51) return 'Rain';
  return 'Unknown';
}
