import { expect, test } from "@playwright/test";
import { person, shown, signIn } from "./helpers";

test("admit, transfer, and discharge", async ({ page }) => {
  const patient = person();

  await signIn(page, "nurse@hospital.test");
  await page.goto("/patients/new");
  await shown(page, "National ID").fill(patient.nationalId);
  await shown(page, "Full name").fill(patient.fullName);
  await shown(page, "Date of birth").fill("1984-09-03");
  await page.getByRole("textbox", { name: "Phone", exact: true }).filter({ visible: true }).fill(patient.phone);
  await page.getByRole("button", { name: "Register patient" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: patient.fullName })).toBeVisible();

  await page.goto("/admissions/admit");
  await shown(page, "Search patients").fill(patient.fullName);
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("link", { name: patient.fullName }).click();
  await page.getByRole("link", { name: "Attending Doctor" }).click();
  await shown(page, "Admission diagnosis").fill("Observation after a fall");
  await shown(page, "Available bed").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Admit patient" }).click();
  await expect(page).toHaveURL(/\/admissions\//);
  await expect(page.getByText(/Admitted ·/)).toBeVisible();

  const transfer = page.locator("section").filter({ has: page.getByRole("heading", { name: "Transfer" }) });
  const transferBed = transfer.getByLabel("Available bed");
  await transferBed.selectOption({ index: 1 });
  const nextBed = await transferBed.locator("option:checked").innerText();
  const bedNumber = nextBed.match(/Bed\s+(\S+)/)?.[1] ?? "";
  await page.getByRole("button", { name: "Transfer" }).click();
  await expect(page.getByRole("cell", { name: "Current" })).toBeVisible();
  await expect(page.getByText(/Admitted ·/)).toContainText(`bed ${bedNumber}`);

  await shown(page, "Discharge diagnosis").fill("Recovered");
  await shown(page, "Treatment given").fill("Observation");
  await shown(page, "Discharge medications").fill("None");
  await shown(page, "Follow-up").fill("Clinic in one week");
  await page.getByRole("button", { name: "Discharge" }).click();
  await expect(page.getByText(/Discharged ·/)).toBeVisible();
});
