import { forecastSchema, type Units } from '@weatherline/weather';

export async function loadForecast(
  latitude: number,
  longitude: number,
  units: Units,
  signal: AbortSignal,
) {
  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: units,
    wind_speed_unit: units === 'fahrenheit' ? 'mph' : 'kmh',
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
    minutely_15:
      'temperature_2m,precipitation,weather_code,rain,showers,snowfall,hail',
    past_minutely_15: '4',
    forecast_minutely_15: '144',
    hourly:
      'temperature_2m,weather_code,precipitation_probability,precipitation,cloud_cover,rain,showers,snowfall',
    daily:
      'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,precipitation_sum',
  });
  const response = await fetch(
    'https://api.open-meteo.com/v1/forecast?' + query,
    { signal },
  );
  if (!response.ok) throw new Error('Forecast provider unavailable');
  return forecastSchema.parse(await response.json());
}
