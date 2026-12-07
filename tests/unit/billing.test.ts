import { describe, expect, it } from "vitest";
import { bedDays, invoiceTotals } from "@/app/(workspace)/(modules)/billing/money";

const base = {
  discount: 0,
  taxPercent: 0,
  payer: null,
  lines: [{ amount: 40 }, { amount: 25.5 }],
  payments: [],
};

describe("billing calculations", () => {
  it("sums lines and applies a capped discount, tax, and coverage", () => {
    const totals = invoiceTotals({
      ...base,
      discount: 10,
      taxPercent: 10,
      payer: { coveragePercent: 80 },
    });
    expect(totals.subtotal).toBe(65.5);
    expect(totals.discount).toBe(10);
    expect(totals.tax).toBe(5.55);
    expect(totals.total).toBe(61.05);
    expect(totals.insurerShare).toBe(48.84);
    expect(totals.patientShare).toBe(12.21);
    expect(totals.patientBalance).toBe(12.21);
  });

  it("does not discount more than the subtotal", () => {
    const totals = invoiceTotals({ ...base, discount: 500, lines: [{ amount: 40 }] });
    expect(totals.discount).toBe(40);
    expect(totals.total).toBe(0);
  });

  it("subtracts payments and adds refunds back to the patient balance", () => {
    const totals = invoiceTotals({
      ...base,
      lines: [{ amount: 100 }],
      payments: [
        { kind: "PAYMENT", amount: 60 },
        { kind: "PAYMENT", amount: 20 },
        { kind: "REFUND", amount: 10 },
      ],
    });
    expect(totals.paid).toBe(70);
    expect(totals.patientBalance).toBe(30);
  });

  it("counts at least one bed-day and rounds a partial day up", () => {
    const start = new Date("2026-12-01T08:00:00Z");
    expect(bedDays(start, new Date("2026-12-01T10:00:00Z"))).toBe(1);
    expect(bedDays(start, new Date("2026-12-02T08:00:00Z"))).toBe(1);
    expect(bedDays(start, new Date("2026-12-02T08:00:01Z"))).toBe(2);
  });
});
