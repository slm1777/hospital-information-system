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
