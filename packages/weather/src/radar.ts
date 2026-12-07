import type { Place } from './index';

export type RadarFrame = { stamp: number; run: number };

export function hasRadar({
  latitude,
  longitude,
}: Pick<Place, 'latitude' | 'longitude'>) {
  return (
    latitude >= 24 && latitude <= 50 && longitude >= -126 && longitude <= -65
  );
}
