import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { PriceForm } from "../forms";
import { categoryLabels, isCategory, serviceCategories } from "../labels";
import { BillingFrame } from "../nav";
import { listPrices } from "../records";

export default function PricesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Prices />
    </Suspense>
  );
}

async function Prices() {
  const user = await requireModule("billing");
  const prices = await listPrices();
  await logAction({ userId: user.id, action: "VIEW", entity: "ServicePrice", entityId: "list" });
  const groups = serviceCategories
    .map((category) => ({
      label: categoryLabels[category],
      rows: prices
        .filter((price) => price.category === category)
        .map((price) => ({ id: price.id, name: price.name, code: price.code, amount: price.amount })),
    }))
    .filter((group) => group.rows.length > 0);
  const extra = prices.filter((price) => !isCategory(price.category));
  if (extra.length > 0) {
    groups.push({
      label: "Other",
      rows: extra.map((price) => ({ id: price.id, name: price.name, code: price.code, amount: price.amount })),
    });
  }
  return (
    <BillingFrame current="prices">
      <h1 className="text-2xl font-semibold text-blue-950">Price list</h1>
      <PriceForm groups={groups} />
    </BillingFrame>
  );
}
