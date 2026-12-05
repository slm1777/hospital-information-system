import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { flagLabels, flagTone, type ResultFlagName } from "./labels";
import { formatWhen } from "./time";

export async function ReleasedLabResults({
  patientId,
  viewerId,
}: {
  patientId: string;
  viewerId: string;
}) {
  const results = await prisma.labResult.findMany({
    where: { releasedAt: { not: null }, order: { patientId } },
    orderBy: { releasedAt: "asc" },
    include: {
      order: { include: { labTest: { select: { id: true, name: true, code: true } } } },
    },
  });
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "LabResult",
    entityId: patientId,
    details: { scope: "released" },
  });
  if (results.length === 0) {
    return <p className="text-sm text-slate-600">No released lab results.</p>;
  }

  const groups = new Map<string, typeof results>();
  for (const result of results) {
    const key = result.order.labTest?.id ?? result.id;
    const group = groups.get(key) ?? [];
    group.push(result);
    groups.set(key, group);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              {["Released", "Test", "Value", "Flag", "Range", "Comment"].map((header) => (
                <th key={header} className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...results].reverse().map((result) => {
              const flag = result.flag as ResultFlagName;
              return (
                <tr key={result.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">{result.releasedAt ? formatWhen(result.releasedAt) : ""}</td>
                  <td className="px-3 py-2">
                    {result.order.labTest?.name} ({result.order.labTest?.code})
                  </td>
                  <td className="px-3 py-2">
                    {result.value} {result.unit}
                  </td>
                  <td className={`px-3 py-2 ${flagTone(flag)}`}>{flagLabels[flag]}</td>
                  <td className="px-3 py-2">
                    {result.referenceLow}–{result.referenceHigh}
                  </td>
                  <td className="px-3 py-2">{result.comment || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {[...groups.values()].some((group) => group.length > 1) ? null : (
        <p className="text-sm text-slate-600">A trend chart appears after a second released result for the same test.</p>
      )}
      {[...groups.values()]
        .filter((group) => group.length > 1 && group[0]?.order.labTest)
        .map((group) => (
          <div key={group[0]?.order.labTest?.id}>
            <h4 className="mb-1 text-sm font-semibold text-blue-950">{group[0]?.order.labTest?.name} trend</h4>
            <TrendChart points={group.map((result) => ({ value: result.value, flag: result.flag as ResultFlagName }))} />
          </div>
        ))}
    </div>
  );
}

function TrendChart({ points }: { points: { value: number; flag: ResultFlagName }[] }) {
  const width = 360;
  const height = 120;
  const pad = 18;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = points.map((point, index) => {
    const x = pad + (index * (width - pad * 2)) / Math.max(points.length - 1, 1);
    const y = height - pad - ((point.value - min) / span) * (height - pad * 2);
    return { x, y, flag: point.flag, value: point.value };
  });
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-32 w-full max-w-md" role="img" aria-label="Repeated test trend">
      <polyline fill="none" stroke="#1d4ed8" strokeWidth="2" points={coords.map((point) => `${point.x},${point.y}`).join(" ")} />
      {coords.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r="4"
          fill={point.flag === "CRITICAL_LOW" || point.flag === "CRITICAL_HIGH" ? "#b91c1c" : "#1d4ed8"}
        >
          <title>{`${point.value} ${flagLabels[point.flag]}`}</title>
        </circle>
      ))}
      <text x={pad} y="12" fontSize="10" fill="#64748b">
        {max}
      </text>
      <text x={pad} y={height - 4} fontSize="10" fill="#64748b">
        {min}
      </text>
    </svg>
  );
}
