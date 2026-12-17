import "server-only";
import { cacheLife } from "next/cache";
import { getCurrentUser } from "@/features/auth";
import { recordLog } from "@/lib/app-log";
import { WindowCounter } from "@/lib/rate-window";
import { nearestStation, rounded, STATION_RADIUS_M, validPosition } from "./station.rules";

// GET /api/fuel/station?lat=&lon=: the nearest gas station, asked of OpenStreetMap's Overpass API (owner
// 2026-12-16). It leaves from the server, rounded to about 100 m, with nothing about the member. A route and
// not a server action, so a slow answer never holds up the save behind it. No answer means no suggestion.

const OVERPASS = "https://overpass-api.de/api/interpreter";

// A few lookups a minute per member, and a pause for everyone after Overpass says "too many", so a script cannot make the
// server flood Overpass and get it shut out (Cloudflare audit F-e8a5d0e99f). Counted in memory per server instance: a floor.
const LOOKUPS_PER_MINUTE = 10;
const lookups = new WindowCounter(60_000, 500);
const PAUSE_MS = 5 * 60_000;
let pausedUntil = 0;

class TooManyRequests extends Error {
  name = "TooManyRequests";
}

async function lookUp(lat: number, lon: number): Promise<string | null> {
  "use cache: remote";
  cacheLife("days");
  const query = `[out:json][timeout:5];nwr[amenity=fuel](around:${STATION_RADIUS_M},${lat},${lon});out center 20;`;
  const response = await fetch(OVERPASS, {
    method: "POST",
    body: new URLSearchParams({ data: query }),
    headers: { "User-Agent": "prime-household-app" },
    signal: AbortSignal.timeout(6000),
  });
  // a failure throws, so it is not cached as "no station here"
  if (response.status === 429) throw new TooManyRequests("Overpass 429");
  if (!response.ok) throw new Error(`Overpass ${response.status}`);
  return nearestStation(await response.json(), lat, lon);
}

export async function findStation(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const query = new URL(request.url).searchParams;
  const [lat, lon] = [query.get("lat"), query.get("lon")].map((value) => (value ? Number(value) : Number.NaN)) as [number, number];
  if (!validPosition(lat, lon)) return new Response(null, { status: 400 });
  const now = Date.now();
  // no suggestion is the same answer as no station: the form only fills the field when there is one
  if (now < pausedUntil || lookups.hit(user.id, now) > LOOKUPS_PER_MINUTE) return Response.json({ name: null }, { headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json({ name: await lookUp(rounded(lat), rounded(lon)) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof TooManyRequests || (error instanceof Error && error.message === "Overpass 429")) pausedUntil = Date.now() + PAUSE_MS;
    // no coordinates in the log
    await recordLog("fuel.station", error instanceof Error ? error.name : "failed", "warn");
    return Response.json({ name: null }, { headers: { "Cache-Control": "no-store" } });
  }
}
