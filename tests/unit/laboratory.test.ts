import { describe, expect, it } from "vitest";
import { ageGroupFor, flagValue, referenceFor } from "@/app/(workspace)/(modules)/laboratory/range";

const ranges = [
  { sex: "FEMALE" as const, ageGroup: "ADULT" as const, low: 4, high: 11 },
  { sex: "MALE" as const, ageGroup: "ADULT" as const, low: 4.5, high: 11.5 },
  { sex: "FEMALE" as const, ageGroup: "CHILD" as const, low: 5, high: 14 },
  { sex: "MALE" as const, ageGroup: "CHILD" as const, low: 5.5, high: 15 },
];

describe("lab flagging", () => {
  const today = new Date(2026, 5, 15);

  it("groups age from the date of birth", () => {
    expect(ageGroupFor(new Date("1990-01-01T00:00:00Z"), today)).toBe("ADULT");
    expect(ageGroupFor(new Date("2016-01-01T00:00:00Z"), today)).toBe("CHILD");
    expect(ageGroupFor(new Date("2026-06-01T00:00:00Z"), today)).toBe("NEONATE");
  });

  it("uses the matching range, and the wider limits when sex is unknown", () => {
    expect(referenceFor(ranges, "FEMALE", "ADULT")).toMatchObject({ low: 4, high: 11 });
    expect(referenceFor(ranges, "UNKNOWN", "ADULT")).toMatchObject({ low: 4, high: 11.5 });
    expect(referenceFor(ranges, "MALE", "NEONATE")).toBeNull();
  });

  it("flags inside, outside, and more than one range-width beyond the limits", () => {
    expect(flagValue(7, 4, 11)).toBe("NORMAL");
    expect(flagValue(4, 4, 11)).toBe("NORMAL");
    expect(flagValue(11, 4, 11)).toBe("NORMAL");
    expect(flagValue(3.9, 4, 11)).toBe("LOW");
    expect(flagValue(11.1, 4, 11)).toBe("HIGH");
    expect(flagValue(4 - 7, 4, 11)).toBe("LOW");
    expect(flagValue(4 - 7 - 0.1, 4, 11)).toBe("CRITICAL_LOW");
    expect(flagValue(11 + 7, 4, 11)).toBe("HIGH");
    expect(flagValue(11 + 7 + 0.1, 4, 11)).toBe("CRITICAL_HIGH");
  });
});
