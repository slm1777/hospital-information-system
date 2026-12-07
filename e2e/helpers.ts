import { expect, type Page } from "@playwright/test";

const password = "Password123!";

async function waitForLoginForm(page: Page) {
  let sessions = 0;
  const bothSessions = page
    .waitForResponse(
      (response) => {
        if (!response.url().includes("/api/auth/session") || response.status() !== 200) {
          return false;
        }
        sessions += 1;
        return sessions >= 2;
      },
      { timeout: 20_000 },
    )
    .catch(() => undefined);

  await page.goto("/login");
  await Promise.race([bothSessions, page.waitForTimeout(8_000)]);
  await page.waitForFunction(() => {
    const form = document.querySelector("form");
    if (!form) {
      return false;
    }
    const key = Object.keys(form).find((item) => item.startsWith("__reactProps"));
    if (!key) {
      return false;
    }
    const props = (form as unknown as Record<string, { onSubmit?: unknown }>)[key];
    return typeof props.onSubmit === "function";
  });

  const cookies = await page.context().cookies();
  const csrf = cookies.filter((cookie) => cookie.name === "next-auth.csrf-token");
  if (csrf.length > 1) {
    await page.context().clearCookies({ name: "next-auth.csrf-token" });
    await page.context().addCookies(csrf.slice(-1));
  }
}

async function signInOutcome(page: Page) {
  const signedIn = page.getByRole("button", { name: "Sign out" });
  const failed = page.getByText("Invalid email or password, or the account is inactive.");
  const limited = page.getByText("Too many sign-in attempts. Wait a minute and try again.");
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    if (await signedIn.isVisible().catch(() => false)) {
      return "in" as const;
    }
    if (await failed.isVisible().catch(() => false)) {
      return "bad" as const;
    }
    if (await limited.isVisible().catch(() => false)) {
      return "limited" as const;
    }
    const signingIn = await page.getByRole("button", { name: "Signing in…" }).isVisible().catch(() => false);
    if (!signingIn && page.url().includes("callbackUrl=")) {
      return "again" as const;
    }
    await page.waitForTimeout(250);
  }
  return "timeout" as const;
}

export async function signIn(page: Page, email: string) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await waitForLoginForm(page);
    await page.getByLabel("Email").filter({ visible: true }).fill(email);
    await page.getByLabel("Password").filter({ visible: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).filter({ visible: true }).click();
    const outcome = await signInOutcome(page);
    if (outcome === "again") {
      continue;
    }
    if (outcome === "bad") {
      throw new Error("Sign-in was rejected.");
    }
    if (outcome === "limited") {
      throw new Error("Sign-in was rate limited.");
    }
    if (outcome === "timeout") {
      throw new Error("Sign-in did not leave the login page.");
    }
    return;
  }
  throw new Error("Sign-in returned to the login page.");
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
}

export function shown(page: Page, name: string) {
  return page.getByLabel(name).filter({ visible: true });
}

export function person() {
  const stamp = Date.now().toString();
  return {
    nationalId: `8${stamp.slice(-13)}`,
    fullName: `Huda Test ${stamp.slice(-6)}`,
    phone: `015${stamp.slice(-8)}`,
  };
}
