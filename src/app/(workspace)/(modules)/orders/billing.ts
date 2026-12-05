export type OrderChargeIntent = {
  pending: true;
  orderId: string;
  patientId: string;
  encounterId: string;
  amount: number | null;
  itemCode: string;
};

export function prepareOrderCharge(input: Omit<OrderChargeIntent, "pending">): OrderChargeIntent {
  // TODO: Billing — create a charge for this order when the Billing module exists.
  // Lab and radiology use the catalog price. A medication amount stays empty until pharmacy prices the order.
  return { pending: true, ...input };
}
