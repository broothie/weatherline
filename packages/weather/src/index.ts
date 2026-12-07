import { z } from 'zod';

export type Place = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country?: string;
  country_code?: string;
  timezone?: string;
};

export const regionRoute = '/api/v1/region';
export const forecastRoute = '/api/v1/forecast';
export const unitsSchema = z.enum(['fahrenheit', 'celsius']);
export type Units = z.infer<typeof unitsSchema>;

export function forecastPath(
  place: Pick<Place, 'latitude' | 'longitude'>,
  units: Units,
) {
  const query = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    units,
  });
  return forecastRoute + '?' + query;
}

const numbers = z.array(z.number());
const probabilities = z.array(z.number().nullable());
const precipitationFields = {
  precipitation: z.array(z.number().nullable()).optional(),
  rain: z.array(z.number().nullable()).optional(),
  showers: z.array(z.number().nullable()).optional(),
  snowfall: z.array(z.number().nullable()).optional(),
};
export const forecastSchema = z.object({
  timezone: z.string(),
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    relative_humidity_2m: z.number(),
    weather_code: z.number(),
    wind_speed_10m: z.number(),
  }),
  minutely_15: z
    .object({
      time: z.array(z.string()),
      temperature_2m: z.array(z.number().nullable()),
      weather_code: z.array(z.number().nullable()).optional(),
      ...precipitationFields,
      hail: z.array(z.number().nullable()).optional(),
    })
    .optional(),
  hourly: z.object({
    time: z.array(z.string()).min(1),
    temperature_2m: numbers,
    weather_code: numbers,
    precipitation_probability: probabilities,
    cloud_cover: z.array(z.number().min(0).max(100).nullable()).optional(),
    ...precipitationFields,
  }),
  daily: z.object({
    time: z.array(z.string()).min(1),
    temperature_2m_max: numbers,
    temperature_2m_min: numbers,
    weather_code: numbers,
    precipitation_probability_max: probabilities,
    precipitation_sum: z.array(z.number().nullable()).optional(),
  }),
});
export type Forecast = z.infer<typeof forecastSchema>;

export * from './radar';
