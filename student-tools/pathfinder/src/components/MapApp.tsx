import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Polygon, Circle, Popup, Tooltip, useMapEvents, CircleMarker } from "react-leaflet";
import L from "leaflet";
import {
  POIS,
  POI_BY_ID,
  ROUTES,
  SENSOR_META,
  UNSAFE_ZONES,
  corridorWaypoints,
  distanceKm,
  polylineLengthKm,
  readingsFor,
  START,
  type LatLng,
  type POI,
  type RouteType,
  type SensorType,
  type TravelMode,
} from "@/lib/route-data";
import { fetchOsrmRoute } from "@/lib/osrm";

// Kanaleneiland approximate boundary
const NEIGHBORHOOD_BOUNDARY: LatLng[] = [
  [52.0810, 5.0850],
  [52.0808, 5.0995],
  [52.0775, 5.1075],
  [52.0680, 5.1090],
  [52.0615, 5.1060],
  [52.0605, 5.0935],
  [52.0640, 5.0840],
  [52.0735, 5.0810],
];

interface SensorPoint {
  id: string;
  type: SensorType;
  coord: LatLng;
}

export type MapClickMode = "sensor" | "from" | "to" | null;

interface Props {
  routeType: RouteType;
  travelMode: TravelMode;
  fromCoord: LatLng;
  destinationId: string;
  destinationCoord?: LatLng | null;
  sensors: SensorPoint[];
  activeSensor: SensorType | null;
  clickMode: MapClickMode;
  onMapClick: (coord: LatLng) => void;
  onPathComputed: (km: number) => void;
}

function makePinIcon(color: string, letter: string) {
  return L.divIcon({
    className: "",
    html: `<div class="kr-pin" style="background:${color}"><span>${letter}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
  });
}

const startIcon = L.divIcon({
  className: "",
  html: `<div class="kr-pin" style="background:#0f5132;width:32px;height:32px"><span style="font-size:14px">A</span></div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

const endIcon = L.divIcon({
  className: "",
  html: `<div class="kr-pin" style="background:#1f2937;width:32px;height:32px"><span style="font-size:14px">B</span></div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

function ClickHandler({ clickMode, onMapClick }: { clickMode: MapClickMode; onMapClick: (c: LatLng) => void }) {
  useMapEvents({
    click(e) {
      if (!clickMode) return;
      onMapClick([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

export default function MapApp(props: Props) {
  const { routeType, travelMode, fromCoord, destinationId, destinationCoord, sensors, clickMode, onMapClick, onPathComputed } = props;
  const route = ROUTES[routeType];

  // Build waypoints: from → forward-progress POIs (route preferences) → destination.
  // We pick only POIs that lie roughly along the from→to corridor so the path
  // stays a normal route, never a labyrinth.
  const waypoints = useMemo<LatLng[]>(() => {
    const end = destinationCoord ?? POI_BY_ID[destinationId]?.coord ?? START;

    // If the selected route defines an explicit fixed path, use exactly those
    // coordinates — OSRM will snap each segment to real streets.
    if (route.fixedWaypoints && route.fixedWaypoints.length > 0) {
      return route.fixedWaypoints;
    }


    const preferredPois: POI[] = route.ids
      .filter((id) => id !== "start" && id !== destinationId)
      .map((id) => POI_BY_ID[id])
      .filter((p): p is POI => !!p);

    // Keep only POIs that make forward progress (corridor filter).
    let interior = corridorWaypoints(preferredPois, fromCoord, end, 0.4);

    // Nudge interior points away from unsafe zones.
    interior = interior.map((pt) => {
      let lat = pt[0], lng = pt[1];
      for (const z of UNSAFE_ZONES) {
        const d = distanceKm(pt, z.coord) * 1000;
        if (d < z.radius + 40) {
          const dy = pt[0] - z.coord[0];
          const dx = pt[1] - z.coord[1];
          const len = Math.hypot(dy, dx) || 1;
          lat += (dy / len) * 0.0012;
          lng += (dx / len) * 0.0012;
        }
      }
      return [lat, lng] as LatLng;
    });

    // User-added sensors that fall inside the corridor act as detour vias.
    const sensorVias: { t: number; coord: LatLng }[] = [];
    for (const s of sensors) {
      const proj = corridorWaypoints(
        [{ id: s.id, name: "s", type: "start", coord: s.coord, color: "" } as POI],
        fromCoord,
        end,
        0.5,
      );
      if (proj.length === 0) continue;
      const avoid = s.type !== "green";
      const offset = avoid ? 0.0009 : -0.0004;
      const t = distanceKm(fromCoord, s.coord);
      sensorVias.push({ t, coord: [s.coord[0] + offset, s.coord[1] + offset] });
    }
    sensorVias.sort((a, b) => a.t - b.t);

    return [fromCoord, ...interior, ...sensorVias.map((v) => v.coord), end];
  }, [route, destinationId, destinationCoord, fromCoord, sensors]);

  const [path, setPath] = useState<LatLng[]>([]);
  const reqId = useRef(0);

  useEffect(() => {
    const id = ++reqId.current;
    const controller = new AbortController();
    (async () => {
      // OSRM caps waypoints per request; chunk long fixed paths so every
      // segment still snaps to real streets.
      const chunkSize = 20;
      const chunks: LatLng[][] = [];
      if (waypoints.length <= chunkSize) {
        chunks.push(waypoints);
      } else {
        for (let i = 0; i < waypoints.length - 1; i += chunkSize - 1) {
          chunks.push(waypoints.slice(i, i + chunkSize));
        }
      }
      const parts = await Promise.all(
        chunks.map((c) => fetchOsrmRoute(c, travelMode, controller.signal)),
      );
      if (id !== reqId.current) return;
      const merged: LatLng[] = [];
      let ok = true;
      for (const part of parts) {
        if (!part || part.length < 2) { ok = false; break; }
        if (merged.length === 0) merged.push(...part);
        else merged.push(...part.slice(1));
      }
      if (ok && merged.length > 1) {
        setPath(merged);
        onPathComputed(polylineLengthKm(merged));
      } else {
        setPath(waypoints);
        onPathComputed(polylineLengthKm(waypoints));
      }
    })();
    return () => controller.abort();
  }, [waypoints, travelMode, onPathComputed]);

  const cursor = clickMode ? "crosshair" : "";

  return (
    <MapContainer center={[52.0712, 5.0975]} zoom={15} className="isolate h-full w-full" scrollWheelZoom style={{ cursor }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <Polygon
        positions={NEIGHBORHOOD_BOUNDARY}
        pathOptions={{ color: "#3a7d55", weight: 2, dashArray: "6 6", fillColor: "#3a7d55", fillOpacity: 0.04 }}
      />

      {/* Unsafe zones */}
      {UNSAFE_ZONES.map((z) => (
        <Circle key={z.id} center={z.coord} radius={z.radius} pathOptions={{ color: "#b83232", fillColor: "#b83232", fillOpacity: 0.18, weight: 1.5, dashArray: "4 4" }}>
          <Popup>
            <strong>Unsafe zone</strong>
            <br />
            {z.label}
          </Popup>
        </Circle>
      ))}

      {/* Route halo + main line */}
      {path.length > 1 && (
        <>
          <Polyline positions={path} pathOptions={{ color: route.color, weight: 11, opacity: 0.18, lineCap: "round", lineJoin: "round" }} />
          <Polyline positions={path} pathOptions={{ color: route.color, weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" }} />
        </>
      )}

      {/* From marker */}
      <Marker position={fromCoord} icon={startIcon}>
        <Popup>
          <strong>Start (A)</strong>
          <br />
          <span style={{ fontSize: 12, color: "#555" }}>
            {fromCoord[0].toFixed(5)}, {fromCoord[1].toFixed(5)}
          </span>
        </Popup>
      </Marker>

      {/* Destination marker (custom coord or fallback to POI) */}
      {destinationCoord && (
        <Marker position={destinationCoord} icon={endIcon}>
          <Popup>
            <strong>Destination (B)</strong>
            <br />
            <span style={{ fontSize: 12, color: "#555" }}>
              {destinationCoord[0].toFixed(5)}, {destinationCoord[1].toFixed(5)}
            </span>
          </Popup>
        </Marker>
      )}

      {/* POIs with live readings */}
      {POIS.filter((p) => p.id !== "start").map((poi) => {
        const r = readingsFor(poi);
        return (
          <Marker key={poi.id} position={poi.coord} icon={makePinIcon(poi.color, poi.name[0])}>
            <Tooltip direction="top" offset={[0, -28]} opacity={1} className="kr-sensor-tip" permanent>
              <span><b>{r.noise}dB</b> · PM2.5 {r.pm25}</span>
            </Tooltip>
            <Popup>
              <div style={{ minWidth: 200 }}>
                <strong style={{ fontSize: 13 }}>{poi.name}</strong>
                <div style={{ fontSize: 11, color: "#666", marginTop: 2 }}>{poi.description}</div>
                <div style={{ marginTop: 8, fontSize: 11, lineHeight: 1.5, color: "#333" }}>
                  <div>🔊 Noise: <b>{r.noise} dB</b></div>
                  <div>🌫 PM2.5: <b>{r.pm25} µg/m³</b></div>
                  <div>CO: <b>{r.co} ppm</b> · O₂: <b>{r.o2}%</b></div>
                  <div>🌡 Heat: <b>{r.heat}°C</b> · Crowd: <b>{Math.round(r.crowd)}/100</b></div>
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}

      {/* Sensors */}
      {sensors.map((s) => {
        const meta = SENSOR_META[s.type];
        return (
          <CircleMarker
            key={s.id}
            center={s.coord}
            radius={9}
            pathOptions={{ color: "white", weight: 2, fillColor: meta.color, fillOpacity: 1 }}
          >
            <Popup>
              <strong>{meta.label} sensor</strong>
              <br />
              <span style={{ fontSize: 12, color: "#555" }}>Route adapted within a ~1 km variation.</span>
            </Popup>
          </CircleMarker>
        );
      })}

      <ClickHandler clickMode={clickMode} onMapClick={onMapClick} />
    </MapContainer>
  );
}
