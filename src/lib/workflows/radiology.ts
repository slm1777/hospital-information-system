import type { Edge, Step } from "./machine";

export const radiologySteps: readonly Step[] = [
  { id: "ordered", label: "Ordered" },
  { id: "scheduled", label: "Scheduled" },
  { id: "arrived", label: "Arrived" },
  { id: "scanned", label: "Scanned" },
  { id: "reported", label: "Reported" },
  { id: "delivered", label: "Delivered" },
];

export const radiologyEdges: readonly Edge[] = [
  { from: "", to: "ordered" },
  { from: "ordered", to: "scheduled" },
  { from: "ordered", to: "cancelled" },
  { from: "scheduled", to: "arrived" },
  { from: "arrived", to: "scanned" },
  { from: "scanned", to: "reported" },
  { from: "reported", to: "delivered" },
];
