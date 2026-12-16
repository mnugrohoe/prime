// The nearest gas station from OpenStreetMap (R3.6, 10: 3.4 #8). Pure.

/** How far a station may be and still be the one the car is at. */
export const STATION_RADIUS_M = 1000;

/** About 100 m: the position that leaves the app, and the key of the cache. */
export const rounded = (degrees: number) => Math.round(degrees * 1000) / 1000;

export function validPosition(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

/** Metres between two points, flat-earth: exact enough over a kilometre. */
function distance(lat: number, lon: number, toLat: number, toLon: number): number {
  const metre = 111_320;
  return Math.hypot((toLat - lat) * metre, (toLon - lon) * metre * Math.cos((lat * Math.PI) / 180));
}

interface Element {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string | undefined>;
}

/** The name of the closest named station in an Overpass answer, or null. */
export function nearestStation(answer: unknown, lat: number, lon: number): string | null {
  const elements = (answer as { elements?: Element[] } | null)?.elements;
  if (!Array.isArray(elements)) return null;
  let best: { name: string; metres: number } | null = null;
  for (const element of elements) {
    const at = element.center ?? element;
    const name = (element.tags?.name ?? element.tags?.brand)?.trim();
    if (!name || at.lat === undefined || at.lon === undefined) continue;
    const metres = distance(lat, lon, at.lat, at.lon);
    if (!best || metres < best.metres) best = { name, metres };
  }
  return best ? best.name.slice(0, 80) : null;
}
