import type { Edge, Step } from "./machine";

export const labSteps: readonly Step[] = [
  { id: "ordered", label: "Ordered" },
  { id: "collected", label: "Collected" },
  { id: "resulted", label: "Result entered" },
  { id: "verified", label: "Verified" },
];

export const labEdges: readonly Edge[] = [
  { from: "", to: "ordered" },
  { from: "ordered", to: "collected" },
  { from: "ordered", to: "cancelled" },
  { from: "collected", to: "resulted" },
  { from: "resulted", to: "verified" },
];
