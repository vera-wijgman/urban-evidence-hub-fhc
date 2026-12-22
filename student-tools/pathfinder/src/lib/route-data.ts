export type LatLng = [number, number];

export type RouteType = "active" | "protective" | "safe" | "fast" | "personal";
export type TravelMode = "cycling" | "walking";
export type SensorType = "crowd" | "danger" | "noise" | "heat" | "green";

export interface PoiReadings {
  noise: number; // dB
  pm25: number; // µg/m³
  co: number; // ppm
  o2: number; // %
  heat: number; // °C
  crowd: number; // 0-100
}

export interface POI {
  id: string;
  name: string;
  type:
    | "start"
    | "destination"
    | "agri"
    | "park"
    | "healing"
    | "active-gf"
    | "education"
    | "parking"
    | "safe"
    | "bridge"
    | "tram";
  coord: LatLng;
  color: string;
  description: string;
  readings?: PoiReadings;
}

export interface Wearable {
  heartRate: number; // bpm
  stress: number; // 0-100
  o2: number; // %
}

export interface UnsafeZone {
  id: string;
  coord: LatLng;
  radius: number; // meters
  label: string;
}

export const START: LatLng = [52.0711, 5.0953];

export const POIS: POI[] = [
  { id: "start", name: "Kanaleneiland Centre", type: "start", coord: START, color: "#0f5132", description: "Starting point for all routes." },
  { id: "centraal", name: "Utrecht Centraal", type: "destination", coord: [52.09368, 5.11819], color: "#1f2937", description: "Main city hub destination." },

  { id: "benelux-c", name: "Beneluxlaan Centre", type: "safe", coord: [52.0711, 5.0989], color: "#9333ea", description: "Main spine — visible, well lit." },
  { id: "benelux-n", name: "Beneluxlaan North", type: "safe", coord: [52.0748, 5.0972], color: "#9333ea", description: "Northern stretch of the Beneluxlaan spine." },
  { id: "benelux-s", name: "Beneluxlaan South", type: "safe", coord: [52.0658, 5.1015], color: "#9333ea", description: "Southern end of the Beneluxlaan spine." },
  { id: "livingstone", name: "Livingstonelaan", type: "active-gf", coord: [52.0682, 5.0948], color: "#0ea5c8", description: "Quiet residential street with social ground floor." },
  { id: "roosevelt", name: "Rooseveltboulevard", type: "active-gf", coord: [52.0720, 5.0878], color: "#0ea5c8", description: "Active boulevard with social ground floor." },
  { id: "canal-terrace", name: "Canal Terrace", type: "active-gf", coord: [52.0726, 5.0892], color: "#e8611a", description: "Canal-side terraces, cafés, social interaction." },
  { id: "benelux-gf", name: "Beneluxlaan Ground Floor", type: "active-gf", coord: [52.0730, 5.0981], color: "#e8611a", description: "Street-level activation — shops & cafés." },
  { id: "agri-amerika", name: "Agri-hood Amerikalaan", type: "agri", coord: [52.0722, 5.0940], color: "#3a7d55", description: "Community garden & greenery." },
  { id: "agri-stanley", name: "Agri-hood Stanleylaan", type: "agri", coord: [52.0692, 5.0971], color: "#3a7d55", description: "Neighborhood agri-hood, social points." },
  { id: "agri-zuid", name: "Agri-hood Zuid", type: "agri", coord: [52.0672, 5.1012], color: "#3a7d55", description: "Southern agri-hood with shaded paths." },
  { id: "park-transwijk", name: "Park Transwijk", type: "park", coord: [52.0670, 5.1038], color: "#3a7d55", description: "Large green park — calm, active, restorative." },
  { id: "healing-w", name: "Healing Garden West", type: "healing", coord: [52.0735, 5.0928], color: "#7c3aed", description: "Shaded healing garden, low noise." },
  { id: "healing-e", name: "Healing Garden East", type: "healing", coord: [52.0703, 5.1042], color: "#7c3aed", description: "Eastern healing garden — restorative." },
  { id: "parking-hub", name: "Green Parking Hub", type: "parking", coord: [52.0748, 5.0942], color: "#78716c", description: "Roof garden, frees streets for cycling." },
  { id: "tram", name: "Tram Stop", type: "tram", coord: [52.0748, 5.0959], color: "#2563a0", description: "Tram interchange — visible & safe." },
  { id: "bridge", name: "Connection Bridge", type: "bridge", coord: [52.07219, 5.09154], color: "#0ea5c8", description: "Pedestrian & cycling link Noord ↔ Zuid." },

  // New locations
  { id: "green-outdoor", name: "Green Outdoor Activities", type: "park", coord: [52.079544, 5.085974], color: "#3a7d55", description: "Park area with trees and benches for outdoor activities." },
  { id: "parking-a", name: "Car Parking A", type: "parking", coord: [52.079602, 5.091638], color: "#78716c", description: "Parking hub with green rooftop." },
  { id: "parking-b", name: "Car Parking B", type: "parking", coord: [52.076680, 5.093883], color: "#78716c", description: "Parking hub — sensors monitor congestion." },
  { id: "parking-c", name: "Car Parking C", type: "parking", coord: [52.071950, 5.093682], color: "#78716c", description: "Parking hub — frees streets for cycling." },
  { id: "kids-learning", name: "Children Outdoor Learning", type: "education", coord: [52.076102, 5.089253], color: "#7c3aed", description: "Children outdoor activities, planting & learning." },
  { id: "cafe-benches", name: "Cafe & Benches", type: "active-gf", coord: [52.076612, 5.084513], color: "#e8611a", description: "Active ground floor with cafe and social benches." },
];

export const UNSAFE_ZONES: UnsafeZone[] = [
  { id: "u1", coord: [52.0733, 5.0952], radius: 80, label: "Known unsafe passage" },
  { id: "u2", coord: [52.0700, 5.0968], radius: 70, label: "Poorly lit underpass" },
  { id: "u3", coord: [52.0758, 5.0910], radius: 70, label: "Isolated walkway at night" },
];

// Base routes — sequences of POI ids (start → destination)
export const ROUTES: Record<RouteType, { ids: string[]; color: string; label: string; notes: string; fixedWaypoints?: LatLng[] }> = {
  active: {
    label: "Active",
    color: "#3a7d55",
    notes: "Social streets, canal-side terraces & agri-hoods. Encourages walking and cycling.",
    ids: ["start", "cafe-benches", "green-outdoor", "canal-terrace", "roosevelt", "kids-learning", "agri-amerika", "agri-stanley"],
    fixedWaypoints: [
      [52.076385062434795, 5.084868504143877],
      [52.0754019937635, 5.085870715778323],
      [52.07558689515898, 5.08673831140671],
      [52.07724091966767, 5.0913091425511645],
      [52.07651904837418, 5.092744230280198],
      [52.07596883102565, 5.091489212598113],
      [52.075629656403635, 5.091670302241739],
      [52.074874856605696, 5.092437644949446],
      [52.07403580061201, 5.093847919407166],
      [52.07349628785766, 5.094477897021776],
      [52.07324057848819, 5.09388146111621],
      [52.072862850199265, 5.094089158621953],
      [52.07187296122925, 5.095003685356388],
      [52.072360997402946, 5.095881678277927],
      [52.07071136365131, 5.0971832569513085],
      [52.070087772425225, 5.09834041086263],
      [52.06945214490509, 5.098761947176519],
      [52.06899033109327, 5.097597275384279],
      [52.069208139047255, 5.097238314687788],
      [52.068357316801745, 5.095339176855284],
      [52.067362141038274, 5.0932579341138124],
      [52.06360132593731, 5.096733201993773],
    ],
  },
  protective: {
    label: "Protective",
    color: "#6a8a3a",
    notes: "Shaded, calm and low-noise. Avoids crowds and heat-exposed streets.",
    ids: ["start", "parking-hub", "green-outdoor", "healing-w", "kids-learning", "agri-amerika", "agri-stanley", "livingstone"],
  },
  safe: {
    label: "Safe",
    color: "#2563a0",
    notes: "Lit, visible Beneluxlaan spine. Avoids isolated passages at night.",
    ids: ["start", "tram", "parking-a", "benelux-n", "parking-b", "benelux-c", "parking-c", "benelux-s"],
  },
  fast: {
    label: "Fast",
    color: "#8a6a20",
    notes: "Direct line along Beneluxlaan. Reroutes only if danger is detected.",
    ids: ["start", "benelux-c", "benelux-s"],
  },
  personal: {
    label: "Personal Health",
    color: "#3ddc84",
    notes: "Adaptive to heart rate, stress & O₂ from your wearable. Low-stress green path.",
    ids: ["start", "green-outdoor", "healing-w", "kids-learning", "agri-amerika", "park-transwijk", "healing-e"],
  },
};

export const POI_BY_ID: Record<string, POI> = Object.fromEntries(POIS.map((p) => [p.id, p]));

// Haversine distance in km
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function polylineLengthKm(pts: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += distanceKm(pts[i - 1], pts[i]);
  return total;
}

// Project a point onto the segment a→b. Returns t (0..1 if between) and perpendicular distance in km.
export function projectOnSegment(p: LatLng, a: LatLng, b: LatLng): { t: number; perpKm: number } {
  const ax = a[1], ay = a[0], bx = b[1], by = b[0], px = p[1], py = p[0];
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1e-9;
  const t = ((px - ax) * dx + (py - ay) * dy) / len2;
  const cx = ax + t * dx, cy = ay + t * dy;
  const perpKm = distanceKm(p, [cy, cx]);
  return { t, perpKm };
}

// Pick interior waypoints that lie roughly along from→to (no backtracking, no labyrinths).
// Returns POIs sorted by progress along the corridor, with max perpendicular deviation.
export function corridorWaypoints(
  candidates: POI[],
  from: LatLng,
  to: LatLng,
  maxPerpKm = 0.35,
): LatLng[] {
  const picked: { t: number; coord: LatLng }[] = [];
  for (const poi of candidates) {
    const { t, perpKm } = projectOnSegment(poi.coord, from, to);
    if (t > 0.05 && t < 0.95 && perpKm <= maxPerpKm) {
      picked.push({ t, coord: poi.coord });
    }
  }
  picked.sort((a, b) => a.t - b.t);
  return picked.map((p) => p.coord);
}

export const SENSOR_META: Record<SensorType, { label: string; color: string; icon: string }> = {
  crowd: { label: "Crowd", color: "#f59e0b", icon: "users" },
  danger: { label: "Danger", color: "#b83232", icon: "alert" },
  noise: { label: "Noise", color: "#a855f7", icon: "volume" },
  heat: { label: "Heat", color: "#ef4444", icon: "thermo" },
  green: { label: "Green / Calm", color: "#3a7d55", icon: "leaf" },
};

// Deterministic mock live readings per POI (looks "live" without needing a backend)
export function readingsFor(poi: POI): PoiReadings {
  if (poi.readings) return poi.readings;
  // Seed from name for stable values
  let seed = 0;
  for (let i = 0; i < poi.name.length; i++) seed = (seed * 31 + poi.name.charCodeAt(i)) >>> 0;
  const rand = (min: number, max: number, salt: number) => {
    const v = Math.sin(seed + salt) * 10000;
    const f = v - Math.floor(v);
    return +(min + f * (max - min)).toFixed(1);
  };
  // Bias by type
  const isGreen = ["agri", "park", "healing", "education"].includes(poi.type);
  const isSpine = ["safe", "bridge", "tram", "active-gf"].includes(poi.type);
  return {
    noise: isGreen ? rand(38, 50, 1) : isSpine ? rand(58, 72, 1) : rand(50, 65, 1),
    pm25: isGreen ? rand(6, 12, 2) : isSpine ? rand(14, 22, 2) : rand(10, 16, 2),
    co: isGreen ? rand(0.2, 0.6, 3) : isSpine ? rand(0.8, 1.6, 3) : rand(0.5, 1.1, 3),
    o2: isGreen ? rand(20.9, 21.0, 4) : rand(20.6, 20.9, 4),
    heat: isGreen ? rand(20, 24, 5) : isSpine ? rand(26, 32, 5) : rand(23, 28, 5),
    crowd: isSpine ? rand(45, 85, 6) : isGreen ? rand(10, 35, 6) : rand(25, 55, 6),
  };
}
