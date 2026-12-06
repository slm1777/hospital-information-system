"use client";

import dynamic from "next/dynamic";
import type { MapPoint } from "./surveillance";

const AreaMap = dynamic(() => import("./map").then((mod) => mod.AreaMap), {
  ssr: false,
  loading: () => <p className="text-sm text-slate-600">Loading the map…</p>,
});

export function HealthMap({ points }: { points: MapPoint[] }) {
  if (points.length === 0) {
    return <p className="text-sm text-slate-600">No mapped cases in this range.</p>;
  }
  return <AreaMap points={points} />;
}
