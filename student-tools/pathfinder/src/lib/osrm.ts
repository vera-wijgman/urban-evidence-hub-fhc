import type { LatLng, TravelMode } from "./route-data";

/**
 * Fetch a real street-following route from the public OSRM demo server.
 * Returns an array of [lat, lng] points along actual streets, or null on failure.
 */
export async function fetchOsrmRoute(
  waypoints: LatLng[],
  mode: TravelMode,
  signal?: AbortSignal,
): Promise<LatLng[] | null> {
  if (waypoints.length < 2) return null;
  const profile = mode === "cycling" ? "cycling" : "foot";
  const coords = waypoints.map(([lat, lng]) => `${lng},${lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coords}?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      routes?: Array<{ geometry?: { coordinates?: [number, number][] }; distance?: number; duration?: number }>;
    };
    const c = json.routes?.[0]?.geometry?.coordinates;
    if (!c || c.length < 2) return null;
    return c.map(([lng, lat]) => [lat, lng] as LatLng);
  } catch {
    return null;
  }
}
