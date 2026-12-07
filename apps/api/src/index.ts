import { forecastRoute, regionRoute, unitsSchema } from '@weatherline/weather';
import { loadForecast } from './providers/open-meteo';

function coordinate(value: string | null, limit: number) {
  if (!value?.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= limit ? parsed : null;
}

// Forecasts are public and credential-free, including from a separate static host.
const headers = { 'Access-Control-Allow-Origin': '*' };

export default {
  async fetch(
    request: Request & {
      cf?: Partial<
        Record<
          'country' | 'latitude' | 'longitude' | 'city' | 'region',
          string | null
        >
      >;
    },
  ): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname !== forecastRoute && pathname !== regionRoute)
      return new Response('Not found', { status: 404, headers });
    if (request.method !== 'GET') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { ...headers, Allow: 'GET' },
      });
    }
    if (pathname === regionRoute) {
      const cf = request.cf;
      const country = cf?.country;
      const latitude = coordinate(cf?.latitude ?? null, 90);
      const longitude = coordinate(cf?.longitude ?? null, 180);
      return Response.json(
        {
          place:
            latitude !== null && longitude !== null
              ? {
                  id: -3,
                  name: cf?.city ? `Near ${cf.city}` : 'Approximate location',
                  latitude: Number(latitude.toFixed(2)),
                  longitude: Number(longitude.toFixed(2)),
                  admin1: cf?.region ?? undefined,
                }
              : null,
          country:
            country && /^[A-Z]{2}$/.test(country) && country !== 'XX'
              ? country
              : null,
        },
        { headers: { ...headers, 'Cache-Control': 'private, no-store' } },
      );
    }
    const latitude = coordinate(searchParams.get('latitude'), 90);
    const longitude = coordinate(searchParams.get('longitude'), 180);
    const units = unitsSchema.safeParse(searchParams.get('units'));
    if (latitude === null || longitude === null || !units.success) {
      return Response.json(
        { error: 'Invalid coordinates or units' },
        { status: 400, headers },
      );
    }
    try {
      const forecast = await loadForecast(
        latitude,
        longitude,
        units.data,
        request.signal,
      );
      return Response.json(forecast, { headers });
    } catch {
      return Response.json(
        { error: 'Forecast unavailable' },
        { status: 502, headers },
      );
    }
  },
};
