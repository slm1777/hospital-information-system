import { recordOrderCharge } from "../billing/post";

export type OrderChargeIntent = {
  pending: true;
  orderId: string;
  patientId: string;
  encounterId: string;
  amount: number | null;
  itemCode: string;
};

export async function prepareOrderCharge(
  actorId: string,
  input: Omit<OrderChargeIntent, "pending">,
): Promise<OrderChargeIntent> {
  if (input.amount != null && input.itemCode) {
    await recordOrderCharge(actorId, input);
  }
  return { pending: true, ...input };
}
