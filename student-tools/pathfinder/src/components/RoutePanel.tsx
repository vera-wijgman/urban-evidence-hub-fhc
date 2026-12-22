import { Activity, Shield, ShieldCheck, Zap, HeartPulse, Bike, Footprints, Users, AlertTriangle, Volume2, Sun, Leaf, QrCode, X, Crosshair, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { POIS, ROUTES, SENSOR_META, readingsFor, type POI, type LatLng, type RouteType, type SensorType, type TravelMode, type Wearable } from "@/lib/route-data";
import { cn } from "@/lib/utils";

interface Props {
  routeType: RouteType;
  setRouteType: (r: RouteType) => void;
  travelMode: TravelMode;
  setTravelMode: (m: TravelMode) => void;
  destinationId: string;
  setDestinationId: (id: string) => void;
  activeSensor: SensorType | null;
  setActiveSensor: (s: SensorType | null) => void;
  clearSensors: () => void;
  metrics: { km: number; minutes: number; calories: number };
  fromCoord: LatLng;
  onUseCurrentLocation: () => void;
  onPickFromOnMap: () => void;
  onPickToOnMap: () => void;
  onOpenQr: () => void;
  wearable: Wearable;
  setWearable: (w: Wearable) => void;
  measurementPois: POI[];
  embedded?: boolean;
}

const ROUTE_BUTTONS: { id: RouteType; label: string; Icon: typeof Activity }[] = [
  { id: "active", label: "Active", Icon: Activity },
  { id: "protective", label: "Protective", Icon: Shield },
  { id: "safe", label: "Safe", Icon: ShieldCheck },
  { id: "fast", label: "Fast", Icon: Zap },
  { id: "personal", label: "Personal", Icon: HeartPulse },
];

const SENSOR_BUTTONS: { id: SensorType; Icon: typeof Users }[] = [
  { id: "crowd", Icon: Users },
  { id: "danger", Icon: AlertTriangle },
  { id: "noise", Icon: Volume2 },
  { id: "heat", Icon: Sun },
  { id: "green", Icon: Leaf },
];

export function RoutePanel(p: Props) {
  const route = ROUTES[p.routeType];
  return (
    <aside
      className={cn(
        "bg-panel flex flex-col",
        p.embedded
          ? "w-full"
          : "w-full md:w-[380px] shrink-0 h-full overflow-y-auto border-r border-border",
      )}
    >
      {!p.embedded && (
        <div className="p-5 border-b border-border">
          <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold">Route Assistant</p>
          <h2 className="text-2xl font-semibold text-foreground mt-1 leading-tight">Kanaleneiland</h2>
          <p className="text-sm text-muted-foreground mt-1">Adaptive routes along real streets.</p>
        </div>
      )}

      <div className="p-5 space-y-5">
        {/* From */}
        <div>
          <Label>From</Label>
          <div className="mt-1.5 rounded-lg border border-border bg-panel-alt px-3 py-2.5 text-xs text-muted-foreground font-mono min-h-10 flex items-center">
            {p.fromCoord[0].toFixed(5)}, {p.fromCoord[1].toFixed(5)}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Button variant="outline" className="h-10" onClick={p.onUseCurrentLocation}>
              <Crosshair className="size-4" /> Current
            </Button>
            <Button variant="outline" className="h-10" onClick={p.onPickFromOnMap}>
              <MapPin className="size-4" /> Pick on map
            </Button>
          </div>
        </div>

        {/* To */}
        <div>
          <Label>To</Label>
          <Select value={p.destinationId} onValueChange={p.setDestinationId}>
            <SelectTrigger className="w-full mt-1.5 h-10"><SelectValue /></SelectTrigger>
            <SelectContent className="z-[900] max-h-[60dvh]">
              {POIS.filter((x) => x.id !== "start").map((poi) => (
                <SelectItem key={poi.id} value={poi.id}>{poi.name}</SelectItem>
              ))}
              {p.destinationId === "custom" && <SelectItem value="custom">Custom map point</SelectItem>}
            </SelectContent>
          </Select>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Button variant="outline" className="h-10" onClick={p.onPickToOnMap}>
              <MapPin className="size-4" /> Pick on map
            </Button>
            <Button variant="outline" className="h-10" onClick={p.onOpenQr}>
              <QrCode className="size-4" /> Scan QR
            </Button>
          </div>
        </div>


        {/* Route Type */}
        <div>
          <Label>Route philosophy</Label>
          <div className="grid grid-cols-2 gap-2 mt-1.5">
            {ROUTE_BUTTONS.map(({ id, label, Icon }) => {
              const selected = p.routeType === id;
              const color = ROUTES[id].color;
              return (
                <button
                  key={id}
                  onClick={() => p.setRouteType(id)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-all text-left",
                    selected ? "shadow-md border-transparent text-white" : "bg-panel-alt hover:bg-accent border-border text-foreground"
                  )}
                  style={selected ? { backgroundColor: color } : undefined}
                >
                  <Icon className="size-4 shrink-0" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Travel mode */}
        <div>
          <Label>Travel mode</Label>
          <div className="grid grid-cols-2 gap-2 mt-1.5">
            <ModeBtn active={p.travelMode === "cycling"} onClick={() => p.setTravelMode("cycling")} Icon={Bike} label="Cycling" />
            <ModeBtn active={p.travelMode === "walking"} onClick={() => p.setTravelMode("walking")} Icon={Footprints} label="Walking" />
          </div>
        </div>

        {/* Personal Health wearable */}
        {p.routeType === "personal" && (
          <div className="rounded-xl border border-border bg-panel-alt p-4 space-y-3 kr-fade-in">
            <div className="flex items-center gap-2">
              <HeartPulse className="size-4 text-[color:var(--route-personal)]" />
              <p className="text-sm font-semibold">Wearable</p>
            </div>
            <WearSlider label="Heart rate" unit="bpm" min={50} max={160} value={p.wearable.heartRate} onChange={(v) => p.setWearable({ ...p.wearable, heartRate: v })} />
            <WearSlider label="Stress" unit="/100" min={0} max={100} value={p.wearable.stress} onChange={(v) => p.setWearable({ ...p.wearable, stress: v })} />
            <WearSlider label="O₂ saturation" unit="%" min={90} max={100} value={p.wearable.o2} onChange={(v) => p.setWearable({ ...p.wearable, o2: v })} />
          </div>
        )}

        {/* Live sensors */}
        <div>
          <div className="flex items-center justify-between">
            <Label>Live sensors</Label>
            <button
              onClick={p.clearSensors}
              className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
            >
              <X className="size-3" /> Clear all
            </button>
          </div>
          <p className="text-xs text-muted-foreground mt-1">Tap the map to drop a sensor. Routes adapt within ~1 km.</p>
          <div className="grid grid-cols-5 gap-1.5 mt-2">
            {SENSOR_BUTTONS.map(({ id, Icon }) => {
              const meta = SENSOR_META[id];
              const selected = p.activeSensor === id;
              return (
                <button
                  key={id}
                  onClick={() => p.setActiveSensor(selected ? null : id)}
                  title={meta.label}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 min-h-12 text-[10px] font-medium transition-all",
                    selected ? "border-transparent text-white shadow" : "bg-panel-alt border-border text-foreground hover:bg-accent"
                  )}
                  style={selected ? { backgroundColor: meta.color } : undefined}
                >
                  <Icon className="size-4" />
                  {meta.label.split(" ")[0]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Metrics */}
        <div
          className="rounded-xl p-4 text-white shadow-lg"
          style={{ background: `linear-gradient(135deg, ${route.color}, ${route.color}cc)` }}
        >
          <div className="flex items-baseline justify-between">
            <p className="text-xs uppercase tracking-widest opacity-80">{route.label} route</p>
            <p className="text-xs opacity-80">{p.travelMode === "cycling" ? "Cycling" : "Walking"}</p>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-3">
            <Metric value={p.metrics.km.toFixed(2)} unit="km" label="Distance" />
            <Metric value={p.metrics.minutes.toString()} unit="min" label="Duration" />
            <Metric value={p.metrics.calories.toString()} unit="kcal" label="Calories" />
          </div>
          <p className="mt-3 text-xs leading-relaxed opacity-90">{route.notes}</p>
        </div>

        {/* Measurement points along the route */}
        <div>
          <Label>Measurement points</Label>
          <p className="text-xs text-muted-foreground mt-1">Permanent live sensors along your route.</p>
          <ul className="mt-2 space-y-2">
            {p.measurementPois.length === 0 && (
              <li className="text-xs text-muted-foreground italic">No fixed sensors near this corridor.</li>
            )}
            {p.measurementPois.map((poi) => {
              const r = readingsFor(poi);
              const advice =
                r.noise > 65 ? "High noise — consider quieter parallel street."
                : r.pm25 > 18 ? "Elevated PM2.5 — prefer green detour."
                : r.heat > 30 ? "Heat exposure — seek shaded path."
                : "Within healthy thresholds.";
              return (
                <li key={poi.id} className="rounded-lg border border-border bg-panel-alt p-2.5">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full shrink-0" style={{ background: poi.color }} />
                    <span className="text-xs font-semibold text-foreground truncate">{poi.name}</span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-4 gap-1 text-[10px] text-muted-foreground">
                    <Reading label="Noise" value={`${r.noise}dB`} />
                    <Reading label="PM2.5" value={`${r.pm25}`} />
                    <Reading label="O₂" value={`${r.o2}%`} />
                    <Reading label="Heat" value={`${r.heat}°`} />
                  </div>
                  <p className="text-[10px] text-foreground/70 mt-1.5">{advice}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </aside>
  );
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-background px-1.5 py-1">
      <div className="text-[9px] uppercase tracking-wider opacity-70">{label}</div>
      <div className="text-[11px] font-semibold text-foreground">{value}</div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</label>;
}

function ModeBtn({ active, onClick, Icon, label }: { active: boolean; onClick: () => void; Icon: typeof Bike; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-all justify-center",
        active ? "bg-primary text-primary-foreground border-transparent shadow" : "bg-panel-alt hover:bg-accent border-border text-foreground"
      )}
    >
      <Icon className="size-4" /> {label}
    </button>
  );
}

function Metric({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div>
      <p className="text-2xl font-semibold leading-none">
        {value}<span className="text-xs font-medium ml-0.5 opacity-80">{unit}</span>
      </p>
      <p className="text-[10px] uppercase tracking-wider opacity-80 mt-1">{label}</p>
    </div>
  );
}

function WearSlider({ label, unit, min, max, value, onChange }: { label: string; unit: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono font-semibold text-foreground">{value}<span className="text-muted-foreground ml-1">{unit}</span></span>
      </div>
      <Slider min={min} max={max} step={1} value={[value]} onValueChange={(v) => onChange(v[0])} className="mt-1.5" />
    </div>
  );
}
