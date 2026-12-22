import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AssistantWelcome } from "@/components/AssistantWelcome";
import { RoutePanel } from "@/components/RoutePanel";
import { ChevronDown, ChevronUp, Crosshair, MapPin, QrCode, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { POIS, POI_BY_ID, ROUTES, START, projectOnSegment, type POI, type RouteType, type SensorType, type TravelMode, type LatLng, type Wearable } from "@/lib/route-data";
import { cn } from "@/lib/utils";
import type { MapClickMode } from "@/components/MapApp";

const MapApp = lazy(() => import("@/components/MapApp"));

interface SensorPoint {
  id: string;
  type: SensorType;
  coord: LatLng;
}

export default function Pathfinder() {
  const [started, setStarted] = useState(false);
  const [routeType, setRouteType] = useState<RouteType>("active");
  const [travelMode, setTravelMode] = useState<TravelMode>("cycling");
  const [destinationId, setDestinationId] = useState("centraal");
  const [destinationCoord, setDestinationCoord] = useState<LatLng | null>(POI_BY_ID["centraal"]?.coord ?? null);
  const [fromCoord, setFromCoord] = useState<LatLng>(START);
  const [activeSensor, setActiveSensor] = useState<SensorType | null>(null);
  const [sensors, setSensors] = useState<SensorPoint[]>([]);
  const [routeKm, setRouteKm] = useState(0);
  const [clickMode, setClickMode] = useState<MapClickMode>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrText, setQrText] = useState("");
  const [wearable, setWearable] = useState<Wearable>({ heartRate: 72, stress: 30, o2: 98 });
  const [panelOpen, setPanelOpen] = useState(false);

  const clearSensors = useCallback(() => setSensors([]), []);

  const handleMapClick = useCallback(
    (coord: LatLng) => {
      if (clickMode === "sensor" && activeSensor) {
        setSensors((arr) => [...arr, { id: Math.random().toString(36).slice(2), type: activeSensor, coord }]);
      } else if (clickMode === "from") {
        setFromCoord(coord);
        setClickMode(null);
      } else if (clickMode === "to") {
        setDestinationCoord(coord);
        setDestinationId("custom");
        setClickMode(null);
      }
    },
    [clickMode, activeSensor],
  );

  // When user picks a sensor type, enter sensor click mode
  useEffect(() => {
    if (activeSensor) setClickMode("sensor");
    else if (clickMode === "sensor") setClickMode(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSensor]);

  // Update destinationCoord when dropdown changes
  useEffect(() => {
    if (destinationId !== "custom") {
      const c = POI_BY_ID[destinationId]?.coord;
      if (c) setDestinationCoord(c);
    }
  }, [destinationId]);

  const useCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setFromCoord([pos.coords.latitude, pos.coords.longitude]),
      () => {},
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  const metrics = useMemo(() => {
    const km = routeKm;
    const stressFactor = routeType === "personal" ? 1 - wearable.stress / 400 : 1;
    const speedKmh = (travelMode === "cycling" ? 16 : 5) * stressFactor;
    const minutes = Math.max(1, Math.round((km / Math.max(speedKmh, 1)) * 60));
    const calPerKm = travelMode === "cycling" ? 35 : 55;
    const calories = Math.round(km * calPerKm);
    return { km, minutes, calories };
  }, [routeKm, travelMode, routeType, wearable.stress]);

  // POIs that actually lie along the from→to corridor act as measurement points.
  const measurementPois = useMemo<POI[]>(() => {
    const end = destinationCoord ?? POI_BY_ID[destinationId]?.coord ?? START;
    const route = ROUTES[routeType];
    const preferredIds = new Set(route.ids);
    const scored: { t: number; poi: POI }[] = [];
    for (const poi of POIS) {
      if (poi.id === "start") continue;
      const { t, perpKm } = projectOnSegment(poi.coord, fromCoord, end);
      const maxPerp = preferredIds.has(poi.id) ? 0.5 : 0.25;
      if (t > 0.02 && t < 0.98 && perpKm <= maxPerp) scored.push({ t, poi });
    }
    scored.sort((a, b) => a.t - b.t);
    return scored.map((s) => s.poi).slice(0, 6);
  }, [fromCoord, destinationCoord, destinationId, routeType]);

  return (
    <main className="h-[100dvh] w-screen md:flex md:flex-row overflow-hidden bg-background relative">
      {/* Desktop side panel */}
      <div className="hidden md:flex h-full">
        <RoutePanel
          routeType={routeType}
          setRouteType={setRouteType}
          travelMode={travelMode}
          setTravelMode={setTravelMode}
          destinationId={destinationId}
          setDestinationId={setDestinationId}
          activeSensor={activeSensor}
          setActiveSensor={setActiveSensor}
          clearSensors={clearSensors}
          metrics={metrics}
          fromCoord={fromCoord}
          onUseCurrentLocation={useCurrentLocation}
          onPickFromOnMap={() => setClickMode("from")}
          onPickToOnMap={() => setClickMode("to")}
          onOpenQr={() => setQrOpen(true)}
          wearable={wearable}
          setWearable={setWearable}
          measurementPois={measurementPois}
        />
      </div>

      {/* Map fills the screen on mobile, fills remaining space on desktop */}
      <div className="absolute inset-0 md:static md:flex-1 md:relative">
        <Suspense fallback={<MapSkeleton />}>
          <MapApp
            routeType={routeType}
            travelMode={travelMode}
            fromCoord={fromCoord}
            destinationId={destinationId}
            destinationCoord={destinationCoord}
            sensors={sensors}
            activeSensor={activeSensor}
            clickMode={clickMode}
            onMapClick={handleMapClick}
            onPathComputed={setRouteKm}
          />
        </Suspense>

        {clickMode && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[500] rounded-full bg-card border border-border shadow-lg px-4 py-2 text-sm font-medium kr-fade-in flex items-center gap-2 max-w-[92vw]">
            {clickMode === "sensor" && <>Tap the map to drop a <span className="font-semibold">{activeSensor}</span> sensor</>}
            {clickMode === "from" && <><MapPin className="size-4" /> Tap the map to set your <b>start</b></>}
            {clickMode === "to" && <><MapPin className="size-4" /> Tap the map to set your <b>destination</b></>}
            <Button variant="ghost" size="sm" className="h-7 px-2 ml-1" onClick={() => { setClickMode(null); setActiveSensor(null); }}>
              Cancel
            </Button>
          </div>
        )}

        {!started && <AssistantWelcome onStart={() => setStarted(true)} />}
      </div>

      {/* Mobile bottom sheet panel */}
      <div className="md:hidden absolute inset-x-0 bottom-0 z-[600] pointer-events-none">
        <div
          className={cn(
            "pointer-events-auto bg-panel border-t border-border rounded-t-2xl shadow-2xl transition-transform duration-300",
            panelOpen ? "translate-y-0" : "translate-y-[calc(100%-72px)]",
          )}
          style={{ maxHeight: "85dvh" }}
        >
          <button
            onClick={() => setPanelOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 h-[56px] min-h-[44px]"
            aria-label={panelOpen ? "Collapse panel" : "Expand panel"}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <SlidersHorizontal className="size-4 text-primary" />
              {ROUTES[routeType].label} · {metrics.km.toFixed(1)} km · {metrics.minutes} min
            </span>
            {panelOpen ? <ChevronDown className="size-5 text-muted-foreground" /> : <ChevronUp className="size-5 text-muted-foreground" />}
          </button>
          <div className="overflow-y-auto" style={{ maxHeight: "calc(85dvh - 56px)" }}>
            <RoutePanel
              routeType={routeType}
              setRouteType={setRouteType}
              travelMode={travelMode}
              setTravelMode={setTravelMode}
              destinationId={destinationId}
              setDestinationId={setDestinationId}
              activeSensor={activeSensor}
              setActiveSensor={setActiveSensor}
              clearSensors={clearSensors}
              metrics={metrics}
              fromCoord={fromCoord}
              onUseCurrentLocation={useCurrentLocation}
              onPickFromOnMap={() => { setClickMode("from"); setPanelOpen(false); }}
              onPickToOnMap={() => { setClickMode("to"); setPanelOpen(false); }}
              onOpenQr={() => setQrOpen(true)}
              wearable={wearable}
              setWearable={setWearable}
              measurementPois={measurementPois}
              embedded
            />
          </div>
        </div>
      </div>


      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><QrCode className="size-5" /> Scan QR for destination</DialogTitle>
            <DialogDescription>
              Paste a destination link or "lat,lng" from a scanned QR code. (Live camera scan coming soon.)
            </DialogDescription>
          </DialogHeader>
          <Input placeholder="52.0937, 5.1182" value={qrText} onChange={(e) => setQrText(e.target.value)} />
          <DialogFooter>
            <Button
              onClick={() => {
                const m = qrText.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
                if (m) {
                  setDestinationCoord([parseFloat(m[1]), parseFloat(m[2])]);
                  setDestinationId("custom");
                  setQrOpen(false);
                  setQrText("");
                }
              }}
            >
              <Crosshair className="size-4 mr-2" /> Set destination
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function MapSkeleton() {
  return (
    <div className="h-full w-full flex items-center justify-center bg-panel-alt text-muted-foreground text-sm">
      Loading map…
    </div>
  );
}
