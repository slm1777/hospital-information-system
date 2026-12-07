import { expect, test } from "@playwright/test";
import { person, shown, signIn, signOut } from "./helpers";

test("register, book, consult, result, invoice, and payment", async ({ page }) => {
  const patient = person();

  await signIn(page, "receptionist@hospital.test");
  await page.goto("/patients/new");
  await shown(page, "National ID").fill(patient.nationalId);
  await shown(page, "Full name").fill(patient.fullName);
  await shown(page, "Date of birth").fill("1992-04-12");
  await page.getByRole("textbox", { name: "Phone", exact: true }).filter({ visible: true }).fill(patient.phone);
  await page.getByRole("button", { name: "Register patient" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: patient.fullName })).toBeVisible();

  await page.goto("/appointments/book");
  await page.getByRole("link", { name: "Emergency Medicine" }).click();
  await page.getByRole("link", { name: "Attending Doctor" }).click();
  const slots = page.locator("section").filter({ has: page.getByRole("heading", { name: "3. Open slot" }) });
  await slots.getByRole("link").first().click();
  await shown(page, "Search patients").fill(patient.fullName);
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("link", { name: patient.fullName }).click();
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page).toHaveURL(/\/appointments\/today/);
  const visit = page.locator("tr").filter({ hasText: patient.fullName });
  await visit.getByRole("button", { name: "Check in" }).click();
  await expect(visit).toContainText("Checked-in");
  await signOut(page);

  await signIn(page, "doctor@hospital.test");
  await page.goto("/appointments/mine");
  const mine = page.locator("li").filter({ hasText: patient.fullName });
  await mine.getByRole("button", { name: "Start consultation" }).click();
  await expect(page).toHaveURL(/\/emr\/encounters\//);
  const lab = shown(page, "Lab test");
  const wbc = await lab.locator("option", { hasText: "White blood cells" }).getAttribute("value");
  if (!wbc) {
    throw new Error("White blood cells is not in the lab list.");
  }
  await lab.selectOption(wbc);
  await page.getByRole("button", { name: "Order lab test" }).click();
  await expect(page.getByText("White blood cells (WBC)", { exact: true })).toBeVisible();
  await signOut(page);

  await signIn(page, "lab@hospital.test");
  await page.goto("/laboratory");
  await page.getByRole("link", { name: patient.fullName }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/laboratory\//);
  const orderUrl = page.url();
  await page.getByRole("button", { name: "Collect specimen" }).click();
  await page.getByRole("link", { name: "Back to the order" }).click();
  await expect(page).toHaveURL(orderUrl);
  await shown(page, "Value").fill("7");
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll("button")].find((item) => item.textContent?.includes("Save result"));
    return Boolean(button && Object.keys(button).some((key) => key.startsWith("__reactProps")));
  });
  await page.getByRole("button", { name: "Save result" }).click();
  await expect(page.getByText("Waiting for a pathologist to verify.")).toBeVisible();
  await expect(page.getByText("Normal", { exact: true }).filter({ visible: true })).toBeVisible();
  await signOut(page);

  await signIn(page, "pathologist@hospital.test");
  await page.goto(orderUrl);
  await page.getByRole("button", { name: "Verify and release" }).click();
  await expect(page.getByText(/Released /)).toBeVisible();
  await signOut(page);

  await signIn(page, "doctor@hospital.test");
  await page.goto("/appointments/mine");
  const finishing = page.locator("li").filter({ hasText: patient.fullName });
  await finishing.getByRole("button", { name: "Mark completed" }).click();
  await expect(finishing).toContainText("Completed");
  await signOut(page);

  await signIn(page, "accountant@hospital.test");
  await page.goto("/billing/invoices");
  const invoiceRow = page.locator("tr").filter({ hasText: patient.fullName });
  await invoiceRow.getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("INV-");
  const balance = await page.getByText(/^Balance:/).filter({ visible: true }).innerText();
  const amount = balance.replace("Balance:", "").trim();
  expect(Number(amount)).toBeGreaterThan(0);
  await shown(page, "Amount").fill(amount);
  await page.getByRole("button", { name: "Save receipt" }).click();
  await expect(page.getByText("Balance: 0.00")).toBeVisible();
});
