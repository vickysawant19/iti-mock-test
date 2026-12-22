/* eslint-disable react/prop-types */
import { memo, useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  Polyline,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Compass, LocateFixed, Maximize2, Minimize2, MapPin } from "lucide-react";

const createCampusIcon = () =>
  new L.DivIcon({
    className: "iti-geofence-campus-marker",
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:32px;height:32px;">
        <div style="position:absolute;inset:-4px;border-radius:9999px;background:rgba(79,70,229,0.22);"></div>
        <div style="position:relative;width:30px;height:30px;border-radius:10px;background:#4f46e5;border:2px solid #fff;box-shadow:0 4px 12px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;color:#fff;">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });

const createUserIcon = (inRange) => {
  const color = inRange ? "#10b981" : "#f43f5e";
  const halo = inRange ? "rgba(16,185,129,0.24)" : "rgba(244,63,94,0.24)";
  return new L.DivIcon({
    className: "iti-geofence-user-marker",
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
        <div style="position:absolute;inset:-5px;border-radius:9999px;background:${halo};"></div>
        <div style="position:relative;width:20px;height:20px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.3);"></div>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
};

function MapAutoFit({ userLocation, campusLocation, fitSignal }) {
  const map = useMap();

  useEffect(() => {
    if (!campusLocation?.lat || !campusLocation?.lon) return;
    if (
      userLocation &&
      Number.isFinite(userLocation.lat) &&
      Number.isFinite(userLocation.lon)
    ) {
      const bounds = L.latLngBounds([
        [userLocation.lat, userLocation.lon],
        [campusLocation.lat, campusLocation.lon],
      ]);
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16 });
    } else {
      map.setView([campusLocation.lat, campusLocation.lon], 15);
    }
  }, [map, userLocation, campusLocation, fitSignal]);

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 180);
    return () => clearTimeout(t);
  }, [map, fitSignal]);

  return null;
}

const formatDist = (meters) => {
  if (!Number.isFinite(meters)) return "Locating…";
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
};

const LiveGeofenceMap = memo(function LiveGeofenceMap({
  campusLocation,
  userLocation,
  radiusMeters = 1000,
  distance = Infinity,
  isInRange = false,
  campusName = "College Campus",
  onRefreshLocation,
  heightClass = "h-56 sm:h-64",
  allowExpand = true,
}) {
  const [fitSignal, setFitSignal] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);

  const campusIcon = useMemo(() => createCampusIcon(), []);
  const userIcon = useMemo(() => createUserIcon(isInRange), [isInRange]);

  const hasCampusCoords =
    campusLocation &&
    Number.isFinite(Number(campusLocation.lat)) &&
    Number.isFinite(Number(campusLocation.lon));

  const hasUserCoords =
    userLocation &&
    Number.isFinite(Number(userLocation.lat)) &&
    Number.isFinite(Number(userLocation.lon));

  if (!hasCampusCoords) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
      >
        <MapPin className="w-5 h-5 text-slate-400" />
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Campus GPS bounds are not configured for this batch.
        </p>
      </div>
    );
  }

  const campusLatLng = [Number(campusLocation.lat), Number(campusLocation.lon)];
  const userLatLng = hasUserCoords
    ? [Number(userLocation.lat), Number(userLocation.lon)]
    : null;
  const effectiveRadius = Number(radiusMeters) || 1000;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 transition-[height] duration-200 ${
        isExpanded ? "h-[360px] sm:h-[420px]" : heightClass
      }`}
    >
      <MapContainer
        center={campusLatLng}
        zoom={15}
        scrollWheelZoom={false}
        zoomControl={false}
        className="w-full h-full z-0"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap"
        />

        <Circle
          center={campusLatLng}
          radius={effectiveRadius}
          pathOptions={{
            color: isInRange ? "#10b981" : "#4f46e5",
            fillColor: isInRange ? "#10b981" : "#4f46e5",
            fillOpacity: 0.12,
            weight: 2,
          }}
        />

        <Marker position={campusLatLng} icon={campusIcon} />

        {userLatLng && (
          <>
            <Marker position={userLatLng} icon={userIcon} />
            <Polyline
              positions={[userLatLng, campusLatLng]}
              pathOptions={{
                color: isInRange ? "#10b981" : "#f43f5e",
                weight: 2,
                opacity: 0.85,
                dashArray: "5, 8",
              }}
            />
          </>
        )}

        <MapAutoFit
          userLocation={hasUserCoords ? { lat: userLatLng[0], lon: userLatLng[1] } : null}
          campusLocation={{ lat: campusLatLng[0], lon: campusLatLng[1] }}
          fitSignal={fitSignal}
        />
      </MapContainer>

      {/* Top-right compact controls */}
      <div className="absolute top-2.5 right-2.5 z-[400] flex items-center gap-1.5">
        {typeof onRefreshLocation === "function" && (
          <button
            type="button"
            onClick={() => {
              onRefreshLocation();
              setFitSignal((s) => s + 1);
            }}
            title="Re-detect GPS"
            aria-label="Re-detect GPS"
            className="h-8 w-8 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm flex items-center justify-center cursor-pointer transition-colors"
          >
            <LocateFixed className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setFitSignal((s) => s + 1)}
          title="Recenter map"
          aria-label="Recenter map"
          className="h-8 w-8 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm flex items-center justify-center cursor-pointer transition-colors"
        >
          <Compass className="w-3.5 h-3.5" />
        </button>
        {allowExpand && (
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            title={isExpanded ? "Shrink map" : "Expand map"}
            aria-label={isExpanded ? "Shrink map" : "Expand map"}
            className="h-8 w-8 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm flex items-center justify-center cursor-pointer transition-colors"
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Bottom compact legend pill */}
      <div className="absolute bottom-2.5 left-2.5 z-[400] flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-sm text-[11px] font-semibold text-slate-700 dark:text-slate-200 max-w-[calc(100%-1.25rem)]">
        <span className="inline-flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full bg-indigo-600" />
          <span className="truncate max-w-[110px] sm:max-w-[160px]">{campusName}</span>
        </span>
        <span className="text-slate-300 dark:text-slate-600">·</span>
        <span className="inline-flex items-center gap-1.5 shrink-0 tabular-nums">
          <span
            className={`w-2 h-2 rounded-full ${
              isInRange ? "bg-emerald-500" : "bg-rose-500"
            }`}
          />
          <span>
            {formatDist(distance)} / {effectiveRadius}m
          </span>
        </span>
      </div>
    </div>
  );
});

export default LiveGeofenceMap;
