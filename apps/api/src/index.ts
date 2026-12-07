import { forecastRoute, unitsSchema } from '@weatherline/weather';
import { loadForecast } from './providers/open-meteo';

function coordinate(value: string | null, limit: number) {
  if (!value?.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= limit ? parsed : null;
}

// Forecasts are public and credential-free, including from a separate static host.
const headers = { 'Access-Control-Allow-Origin': '*' };

export default {
  async fetch(request: Request): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname !== forecastRoute)
      return new Response('Not found', { status: 404, headers });
    if (request.method !== 'GET') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { ...headers, Allow: 'GET' },
      });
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
