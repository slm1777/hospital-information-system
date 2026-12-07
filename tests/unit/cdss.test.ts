import { describe, expect, it } from "vitest";
import { blocksOrder, evaluateCdss } from "@/lib/cdss/engine";
import { facts } from "./support";

const on: (ruleId: string) => boolean = () => true;

function alerts(
  triggers: Parameters<typeof evaluateCdss>[0]["triggers"],
  value: ReturnType<typeof facts>,
  enabled: (ruleId: string) => boolean = on,
) {
  return evaluateCdss({ triggers, facts: value, enabled });
}

describe("CDSS rules", () => {
  it("flags a penicillin-class order against a drug allergy", () => {
    const hits = alerts(["medication_order"], facts({
      allergies: [{ allergen: "penicillin", type: "DRUG" }],
      medicationOrder: { name: "Amoxicillin", dose: "500 mg" },
    }));
    expect(hits.map((hit) => hit.ruleId)).toContain("drug-allergy");
    expect(hits[0]?.severity).toBe("critical");
    expect(blocksOrder(hits[0]!)).toBe(true);
  });

  it("ignores a food allergy and a disabled rule", () => {
    const hits = alerts(
      ["medication_order"],
      facts({
        allergies: [{ allergen: "penicillin", type: "FOOD" }],
        medicationOrder: { name: "Amoxicillin", dose: "500 mg" },
      }),
      (ruleId: string) => ruleId !== "drug-allergy",
    );
    expect(hits.map((hit) => hit.ruleId)).not.toContain("drug-allergy");
  });

  it("flags warfarin with a new aspirin order", () => {
    const hits = alerts(["medication_order"], facts({
      activeDrugs: ["Warfarin"],
      medicationOrder: { name: "Aspirin", dose: "81 mg" },
    }));
    const hit = hits.find((item) => item.ruleId === "drug-drug");
    expect(hit?.severity).toBe("critical");
    expect(hit ? blocksOrder(hit) : false).toBe(true);
  });

  it("flags a child dose above the mg/kg ceiling and a missing weight", () => {
    const high = alerts(["medication_order"], facts({
      dateOfBirth: new Date("2020-03-10T00:00:00Z"),
      weightKg: 20,
      medicationOrder: { name: "Paracetamol", dose: "2000 mg" },
    }));
    expect(high.some((hit) => hit.ruleId === "dose-range" && hit.key === "dose-range:paracetamol")).toBe(true);

    const unweighed = alerts(["medication_order"], facts({
      dateOfBirth: new Date("2020-03-10T00:00:00Z"),
      weightKg: null,
      medicationOrder: { name: "Paracetamol", dose: "500 mg" },
    }));
    expect(unweighed.some((hit) => hit.key === "dose-range:paracetamol:weight")).toBe(true);

    const adult = alerts(["medication_order"], facts({
      medicationOrder: { name: "Paracetamol", dose: "500 mg" },
    }));
    expect(adult.some((hit) => hit.ruleId === "dose-range")).toBe(false);
  });

  it("shows a released critical lab and skips a result that is not released", () => {
    const released = alerts(["lab_result"], facts({
      labs: [{
        code: "WBC",
        name: "White blood cells",
        status: "COMPLETED",
        orderedAt: new Date("2026-12-06T10:00:00Z"),
        releasedAt: new Date("2026-12-06T12:00:00Z"),
        flag: "CRITICAL_HIGH",
        value: 28,
        unit: "10^9/L",
        resultId: "result-1",
      }],
    }));
    expect(released.map((hit) => hit.ruleId)).toContain("critical-lab");

    const held = alerts(["lab_result"], facts({
      labs: [{
        code: "WBC",
        name: "White blood cells",
        status: "IN_PROGRESS",
        orderedAt: new Date("2026-12-06T10:00:00Z"),
        releasedAt: null,
        flag: "CRITICAL_HIGH",
        value: 28,
        unit: "10^9/L",
        resultId: "result-2",
      }],
    }));
    expect(held).toHaveLength(0);
  });

  it("scores abnormal adult vital signs and stays quiet for a normal set", () => {
    const sick = alerts(["vitals"], facts({
      vitals: {
        temperature: 39.2,
        heartRate: 130,
        respiratoryRate: 30,
        bloodPressure: "88/50",
        oxygenSaturation: 90,
      },
    }));
    const warning = sick.find((hit) => hit.ruleId === "early-warning");
    expect(warning?.severity).toBe("critical");

    const well = alerts(["vitals"], facts({
      vitals: {
        temperature: 36.8,
        heartRate: 78,
        respiratoryRate: 16,
        bloodPressure: "120/70",
        oxygenSaturation: 98,
      },
    }));
    expect(well.some((hit) => hit.ruleId === "early-warning")).toBe(false);

    const oneSign = alerts(["vitals"], facts({
      vitals: {
        temperature: null,
        heartRate: null,
        respiratoryRate: 30,
        bloodPressure: "",
        oxygenSaturation: null,
      },
    }));
    expect(oneSign).toHaveLength(0);
  });

  it("reminds for overdue childhood vaccines and for influenza after 65", () => {
    const child = alerts(["chart_open"], facts({
      dateOfBirth: new Date("2022-01-08T00:00:00Z"),
      immunizations: [],
    }));
    expect(child.some((hit) => hit.key === "immunization-reminder:hepb")).toBe(true);

    const adult = alerts(["chart_open"], facts({ immunizations: [] }));
    expect(adult.some((hit) => hit.ruleId === "immunization-reminder")).toBe(false);

    const older = alerts(["chart_open"], facts({
      dateOfBirth: new Date("1950-05-02T00:00:00Z"),
      immunizations: [{ vaccine: "Hepatitis B", date: new Date("2020-01-01T00:00:00Z"), doseNumber: 1 }],
    }));
    expect(older.some((hit) => hit.key === "immunization-reminder:influenza")).toBe(true);
  });

  it("asks for follow-up labs and shows a guideline only for the diagnosis being entered", () => {
    const followUp = alerts(["chart_open"], facts({
      diagnoses: [
        { code: "E11.9", createdAt: new Date("2026-11-07T00:00:00Z") },
        { code: "I10", createdAt: new Date("2026-11-07T00:00:00Z") },
      ],
    }));
    expect(followUp.map((hit) => hit.key)).toEqual(
      expect.arrayContaining(["follow-up-lab:diabetes-hba1c", "follow-up-lab:hypertension-creatinine"]),
    );

    const onChart = alerts(["diagnosis"], facts({ focusCodes: ["E11.9"] }));
    expect(onChart.some((hit) => hit.key === "guideline:diabetes")).toBe(true);

    const withoutFocus = alerts(["diagnosis"], facts({ diagnoses: [{ code: "J45.909", createdAt: new Date("2026-12-01T00:00:00Z") }] }));
    expect(withoutFocus.some((hit) => hit.ruleId === "guideline")).toBe(false);

    const asthma = alerts(["diagnosis"], facts({ focusCodes: ["J45.909"] }));
    expect(asthma.some((hit) => hit.key === "guideline:asthma")).toBe(true);
  });
});
