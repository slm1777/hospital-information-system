"use client";

import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { MapPoint } from "./surveillance";

function fill(count: number, max: number) {
  const share = max <= 0 ? 0 : count / max;
  if (share > 0.66) return "#1e3a8a";
  if (share > 0.33) return "#2563eb";
  return "#93c5fd";
}

export function AreaMap({ points }: { points: MapPoint[] }) {
  const max = points.reduce((highest, point) => Math.max(highest, point.count), 0);
  return (
    <MapContainer center={[26.8, 30.8]} zoom={6} scrollWheelZoom={false} className="h-96 w-full rounded-lg">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {points.map((point) => (
        <CircleMarker
          key={point.id}
          center={[point.latitude, point.longitude]}
          radius={10 + Math.sqrt(point.count) * 6}
          pathOptions={{ color: "#1e3a8a", fillColor: fill(point.count, max), fillOpacity: 0.75, weight: 1 }}
        >
          <Popup>
            {point.label}: {point.count} {point.count === 1 ? "case" : "cases"}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
