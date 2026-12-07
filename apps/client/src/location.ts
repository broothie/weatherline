import { Platform } from 'react-native';
import * as Location from 'expo-location';

export class LocationDenied extends Error {}

export async function deviceCoordinates(): Promise<{
  latitude: number;
  longitude: number;
}> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation)
      throw new Error('Geolocation unavailable');
    return new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve(coords),
        (error) => reject(error.code === 1 ? new LocationDenied() : error),
        { enableHighAccuracy: false, maximumAge: 30_000, timeout: 12_000 },
      ),
    );
  }
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new LocationDenied();
  const { coords } = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return coords;
}
