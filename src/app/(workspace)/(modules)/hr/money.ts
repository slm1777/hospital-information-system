export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function money(amount: number) {
  return amount.toFixed(2);
}

export function overtimePay(basicSalary: number, hours: number) {
  return roundMoney(hours * (basicSalary / 160) * 1.5);
}

export function unpaidLeavePay(basicSalary: number, days: number) {
  return roundMoney(days * (basicSalary / 30));
}

export function netPay(input: {
  basicSalary: number;
  allowances: number;
  overtimeHours: number;
  unpaidDays: number;
  deductions: number;
}) {
  const overtime = overtimePay(input.basicSalary, input.overtimeHours);
  const unpaidLeave = unpaidLeavePay(input.basicSalary, input.unpaidDays);
  return {
    overtime,
    unpaidLeave,
    net: roundMoney(input.basicSalary + input.allowances + overtime - input.deductions - unpaidLeave),
  };
}
