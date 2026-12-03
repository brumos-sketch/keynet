export type GeoPoint = { lat: number; lng: number };

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  return haversineKm(a.lat, a.lng, b.lat, b.lng);
}

export function formatDistance(km: number): string {
  if (km < 1) return `a ${Math.round(km * 1000)} m`;
  return `a ${km.toFixed(1).replace(".", ",")} km`;
}

/** Distancia máxima (km) para considerar que un punto queda "cerca" de la propiedad. */
export const NEAR_POINT_MAX_KM = 0.5;

/** Devuelve los `limit` puntos con coordenadas más cercanos al origen, ordenados por distancia. */
export function nearestPoints<T extends { lat: number | null; lng: number | null }>(
  origin: GeoPoint,
  points: readonly T[],
  limit = 3,
): { point: T; km: number }[] {
  return points
    .filter((p): p is T & GeoPoint => p.lat != null && p.lng != null)
    .map((p) => ({ point: p as T, km: haversineKm(origin.lat, origin.lng, p.lat, p.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}

/** Hay que ofrecer "Solicitar punto" cuando no existe ningún punto a 500 m o menos. */
export function shouldOfferPointRequest(nearestKm: number | null | undefined): boolean {
  return nearestKm == null || nearestKm > NEAR_POINT_MAX_KM;
}
