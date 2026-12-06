import type { Edge, Step } from "./machine";

export const inpatientSteps: readonly Step[] = [
  { id: "admitted", label: "Admit" },
  { id: "bed", label: "Bed" },
  { id: "orders", label: "Orders" },
  { id: "mar", label: "MAR" },
  { id: "summary", label: "Discharge summary" },
  { id: "bill", label: "Final bill" },
  { id: "discharged", label: "Discharge" },
];

export const inpatientEdges: readonly Edge[] = [
  { from: "", to: "admitted" },
  { from: "admitted", to: "bed" },
  { from: "bed", to: "orders" },
  { from: "bed", to: "summary" },
  { from: "orders", to: "mar" },
  { from: "orders", to: "summary" },
  { from: "mar", to: "summary" },
  { from: "summary", to: "bill" },
  { from: "bill", to: "discharged" },
];
