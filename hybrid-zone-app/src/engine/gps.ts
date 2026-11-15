export interface RoutePoint {
  latitude: number;
  longitude: number;
  timestamp: number; // ms epoch
  altitude?: number | null; // metres above sea level, when the device reports it
}

// Haversine formula — great-circle distance between two points, in km.
export function haversineDistanceKm(a: RoutePoint, b: RoutePoint): number {
  const R = 6371; // Earth radius, km
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Discards GPS noise: a jump implausibly fast for the time elapsed is
// almost certainly a bad fix (urban canyon, cold start), not real movement.
const MAX_PLAUSIBLE_SPEED_MPS = 12; // ~2:20/km pace — generous for sprinting

export function isPlausibleMovement(a: RoutePoint, b: RoutePoint): boolean {
  const dtSec = (b.timestamp - a.timestamp) / 1000;
  if (dtSec <= 0) return false;
  const distM = haversineDistanceKm(a, b) * 1000;
  return distM / dtSec <= MAX_PLAUSIBLE_SPEED_MPS;
}

// Normalizes a route's lat/lng points into a 0-1 unit square (preserving
// aspect ratio) for the decorative SVG trace fallback used when a full map
// isn't wanted/available — flips Y since screen coordinates grow downward
// while latitude grows upward.
export function normalizeRouteToUnitSquare(points: RoutePoint[]): { x: number; y: number }[] {
  if (points.length === 0) return [];
  const lats = points.map((p) => p.latitude);
  const lons = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const latRange = Math.max(1e-6, maxLat - minLat);
  const lonRange = Math.max(1e-6, maxLon - minLon);
  const range = Math.max(latRange, lonRange);
  return points.map((p) => ({
    x: (p.longitude - minLon) / range,
    y: 1 - (p.latitude - minLat) / range,
  }));
}

// Total climb along a route, in metres. Altitude readings jitter by a few
// metres even when standing still, so a rise only counts once it has moved
// more than the threshold from the last counted level.
export function elevationGainM(route: RoutePoint[], thresholdM = 3): number {
  let gain = 0;
  let ref: number | null = null;
  for (const p of route) {
    if (p.altitude == null) continue;
    if (ref === null) {
      ref = p.altitude;
      continue;
    }
    const delta = p.altitude - ref;
    if (delta >= thresholdM) {
      gain += delta;
      ref = p.altitude;
    } else if (delta <= -thresholdM) {
      ref = p.altitude;
    }
  }
  return gain;
}

export function routeHasAltitude(route: RoutePoint[]): boolean {
  return route.some((p) => p.altitude != null);
}

export interface PathPoint {
  latitude: number;
  longitude: number;
}

// Length of a hand-drawn path (points tapped on a map), in km.
export function pathDistanceKm(path: PathPoint[]): number {
  let km = 0;
  for (let i = 1; i < path.length; i++) {
    km += haversineDistanceKm({ ...path[i - 1], timestamp: 0 }, { ...path[i], timestamp: 0 });
  }
  return km;
}

// Turns a path drawn on a map into a route for an activity that already happened:
// the time between `startMs` and `endMs` is spread along the path in proportion
// to distance (i.e. an even pace), so the saved run has the same shape as a
// recorded one. Needs at least two points; otherwise there is no route.
export function routeFromPath(path: PathPoint[], startMs: number, endMs: number): RoutePoint[] | null {
  if (path.length < 2) return null;
  const total = pathDistanceKm(path);
  const span = Math.max(0, endMs - startMs);
  let walked = 0;
  return path.map((p, i) => {
    if (i > 0) walked += haversineDistanceKm({ ...path[i - 1], timestamp: 0 }, { ...p, timestamp: 0 });
    const fraction = total > 0 ? walked / total : i / (path.length - 1);
    return { latitude: p.latitude, longitude: p.longitude, timestamp: Math.round(startMs + span * fraction) };
  });
}
