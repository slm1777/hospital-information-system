import type { JourneyNode } from "@/lib/workflows/journey";

function when(value: Date) {
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  const hour = String(value.getHours()).padStart(2, "0");
  const minute = String(value.getMinutes()).padStart(2, "0");
  return `${value.getFullYear()}-${month}-${day} ${hour}:${minute}`;
}

const tone = {
  done: "border-blue-300 bg-blue-50",
  current: "border-amber-400 bg-amber-50",
  upcoming: "border-slate-200 bg-white text-slate-500",
  skipped: "border-dashed border-slate-200 bg-white text-slate-400",
};

export function JourneyTimeline({ nodes }: { nodes: JourneyNode[] }) {
  return (
    <ol className="flex gap-3 overflow-x-auto pb-2">
      {nodes.map((node) => (
        <li key={node.id} className={`w-44 shrink-0 rounded-lg border p-3 text-sm ${tone[node.state]}`}>
          <p className="font-medium text-blue-950">{node.label}</p>
          <p className="mt-2 text-xs uppercase tracking-wide">
            {node.state === "done" ? "Done" : node.state === "current" ? "Current" : node.state === "skipped" ? "Not needed" : "Waiting"}
          </p>
          {node.at ? <p className="mt-2">{when(node.at)}</p> : null}
          {node.who ? <p>{node.who}</p> : null}
        </li>
      ))}
    </ol>
  );
}
