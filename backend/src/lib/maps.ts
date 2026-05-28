import haversine from 'haversine-distance';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export async function distanceKm(origin: GeoPoint, dest: GeoPoint): Promise<number> {
  if (env.GOOGLE_MAPS_API_KEY) {
    try {
      const url = new URL('https://maps.googleapis.com/maps/api/distancematrix/json');
      url.searchParams.set('origins', `${origin.latitude},${origin.longitude}`);
      url.searchParams.set('destinations', `${dest.latitude},${dest.longitude}`);
      url.searchParams.set('mode', 'driving');
      url.searchParams.set('key', env.GOOGLE_MAPS_API_KEY);

      const res = await fetch(url.toString());
      const data = (await res.json()) as {
        rows?: Array<{ elements?: Array<{ status: string; distance?: { value: number } }> }>;
      };

      const meters = data.rows?.[0]?.elements?.[0]?.distance?.value;
      if (meters != null) {
        logger.info('Distance computed via Google Distance Matrix');
        return Math.round((meters / 1000) * 100) / 100;
      }
    } catch (err) {
      logger.error({ err }, 'Google Distance Matrix failed, falling back to haversine');
    }
  }

  const meters = haversine(
    { latitude: origin.latitude, longitude: origin.longitude },
    { latitude: dest.latitude, longitude: dest.longitude },
  );
  logger.info('Distance computed via haversine fallback');
  return Math.round((meters / 1000) * 100) / 100;
}
