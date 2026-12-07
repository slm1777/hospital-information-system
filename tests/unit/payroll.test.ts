import { describe, expect, it } from "vitest";
import { netPay, overtimePay, unpaidLeavePay } from "@/app/(workspace)/(modules)/hr/money";

describe("payroll calculation", () => {
  it("pays overtime at one and a half times the hourly rate from a 160-hour month", () => {
    expect(overtimePay(1600, 10)).toBe(150);
    expect(overtimePay(1600, 0)).toBe(0);
  });

  it("treats emergency leave as unpaid at basic salary divided by 30", () => {
    expect(unpaidLeavePay(1600, 2)).toBe(106.67);
    expect(unpaidLeavePay(1600, 0)).toBe(0);
  });

  it("nets basic pay plus allowances and overtime, minus deductions and unpaid leave", () => {
    expect(netPay({
      basicSalary: 1600,
      allowances: 200,
      overtimeHours: 10,
      unpaidDays: 2,
      deductions: 40,
    })).toEqual({ overtime: 150, unpaidLeave: 106.67, net: 1803.33 });
  });
});
