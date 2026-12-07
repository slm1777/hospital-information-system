import { describe, expect, it } from "vitest";
import { allowed, type Edge } from "@/lib/workflows/machine";
import { inpatientEdges } from "@/lib/workflows/inpatient";
import { labEdges } from "@/lib/workflows/lab";
import { outpatientEdges } from "@/lib/workflows/outpatient";
import { radiologyEdges } from "@/lib/workflows/radiology";

function walk(edges: readonly Edge[], steps: string[]) {
  const done = new Set<string>();
  for (const step of steps) {
    expect(allowed(edges, done, step), step).toBe(true);
    done.add(step);
  }
  return done;
}

describe("workflow transitions", () => {
  it("walks an outpatient visit and refuses a step whose predecessor is missing", () => {
    walk(outpatientEdges, ["booked", "checked_in", "consult", "orders", "results", "billing", "payment"]);
    expect(allowed(outpatientEdges, new Set(), "consult")).toBe(false);
    expect(allowed(outpatientEdges, new Set(), "payment")).toBe(false);
    expect(allowed(outpatientEdges, new Set(["booked"]), "consult")).toBe(false);
    expect(allowed(outpatientEdges, new Set(["consult"]), "payment")).toBe(false);
    expect(allowed(outpatientEdges, new Set(["billing"]), "payment")).toBe(true);
    expect(allowed(outpatientEdges, new Set(["booked"]), "cancelled")).toBe(true);
    expect(allowed(outpatientEdges, new Set(["checked_in"]), "no_show")).toBe(true);
  });

  it("walks a lab order from collection through verification", () => {
    walk(labEdges, ["ordered", "collected", "resulted", "verified"]);
    expect(allowed(labEdges, new Set(["ordered"]), "verified")).toBe(false);
    expect(allowed(labEdges, new Set(["ordered"]), "cancelled")).toBe(true);
    expect(allowed(labEdges, new Set(["resulted"]), "cancelled")).toBe(false);
  });

  it("walks an admission to discharge, including the medication path", () => {
    walk(inpatientEdges, ["admitted", "bed", "summary", "bill", "discharged"]);
    walk(inpatientEdges, ["admitted", "bed", "orders", "mar", "summary", "bill", "discharged"]);
    expect(allowed(inpatientEdges, new Set(["admitted"]), "discharged")).toBe(false);
    expect(allowed(inpatientEdges, new Set(["admitted", "bed"]), "summary")).toBe(true);
  });

  it("walks a radiology exam in order", () => {
    walk(radiologyEdges, ["ordered", "scheduled", "arrived", "scanned", "reported", "delivered"]);
    expect(allowed(radiologyEdges, new Set(["ordered"]), "scanned")).toBe(false);
    expect(allowed(radiologyEdges, new Set(["ordered"]), "cancelled")).toBe(true);
  });
});
