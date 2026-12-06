import type { Edge, Step } from "./machine";

export const outpatientSteps: readonly Step[] = [
  { id: "registered", label: "Register" },
  { id: "booked", label: "Book" },
  { id: "checked_in", label: "Check in" },
  { id: "consult", label: "Consult" },
  { id: "orders", label: "Orders" },
  { id: "results", label: "Results" },
  { id: "billing", label: "Billing" },
  { id: "payment", label: "Payment" },
];

export const outpatientEdges: readonly Edge[] = [
  { from: "", to: "registered" },
  { from: "", to: "booked" },
  { from: "booked", to: "checked_in" },
  { from: "booked", to: "cancelled" },
  { from: "booked", to: "no_show" },
  { from: "checked_in", to: "consult" },
  { from: "checked_in", to: "cancelled" },
  { from: "checked_in", to: "no_show" },
  { from: "consult", to: "orders" },
  { from: "consult", to: "billing" },
  { from: "consult", to: "cancelled" },
  { from: "orders", to: "results" },
  { from: "orders", to: "billing" },
  { from: "billing", to: "payment" },
];
