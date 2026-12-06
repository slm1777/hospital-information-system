"use server";

import { redirect } from "next/navigation";
import { requireModule } from "@/lib/session";
import { addPayer, addProcedure, saveClaim, takePayment, updateInvoiceTerms, updatePrices } from "./records";

export async function savePricesAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("billing");
  const rows = formData.getAll("id").map((id) => ({
    id: String(id),
    amount: Number(formData.get(`amount_${String(id)}`)),
  }));
  const result = await updatePrices(user, rows);
  if ("error" in result) {
    return result;
  }
  redirect("/billing/prices");
}

export async function addPayerAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("billing");
  const result = await addPayer(user, {
    name: String(formData.get("name") ?? ""),
    coveragePercent: String(formData.get("coveragePercent") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect("/billing/payers");
}

export async function termsAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("billing");
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const result = await updateInvoiceTerms(user, {
    invoiceId,
    discount: Number(formData.get("discount")),
    taxPercent: Number(formData.get("taxPercent")),
    payerId: String(formData.get("payerId") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/billing/invoices/${invoiceId}`);
}

export async function procedureAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("billing");
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const result = await addProcedure(user, {
    invoiceId,
    serviceId: String(formData.get("serviceId") ?? ""),
    quantity: Number(formData.get("quantity")),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/billing/invoices/${invoiceId}`);
}

export async function paymentAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("billing");
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const result = await takePayment(user, {
    invoiceId,
    amount: Number(formData.get("amount")),
    method: String(formData.get("method") ?? ""),
    kind: String(formData.get("kind") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/billing/invoices/${invoiceId}`);
}

export async function claimAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("billing");
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const result = await saveClaim(user, {
    invoiceId,
    intent: String(formData.get("intent") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/billing/invoices/${invoiceId}`);
}
