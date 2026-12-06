export type OrderChargeIntent = {
  pending: true;
  orderId: string;
  patientId: string;
  encounterId: string;
  amount: number | null;
  itemCode: string;
};

export function prepareOrderCharge(input: Omit<OrderChargeIntent, "pending">): OrderChargeIntent {
  // TODO: Billing — lab and radiology charges are still created when that module is built.
  // A medication charge is written by pharmacy when the order is dispensed.
  return { pending: true, ...input };
}
