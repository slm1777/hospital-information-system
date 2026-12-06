"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReportChart } from "./types";

export function ChartPanel({ chart }: { chart: ReportChart }) {
  if (chart.points.length === 0) {
    return <p className="text-sm text-slate-600">No rows in this range.</p>;
  }
  const chartBody =
    chart.kind === "line" ? (
      <LineChart data={chart.points}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip />
        <Line type="monotone" dataKey="value" stroke="#1e3a8a" strokeWidth={2} dot={false} />
      </LineChart>
    ) : (
      <BarChart data={chart.points}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" interval={0} angle={-25} textAnchor="end" height={70} tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip />
        <Bar dataKey="value" fill="#1e40af" />
      </BarChart>
    );
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 288 }}>
        {chartBody}
      </ResponsiveContainer>
    </div>
  );
}
