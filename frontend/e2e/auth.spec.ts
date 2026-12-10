import { expect, test, type Page } from "@playwright/test";

const MAILPIT_API = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:8025";

interface MailpitSummary {
  ID: string;
  Subject: string;
  To: Array<{ Address: string }>;
}

async function waitForEmailLink(recipientEmail: string, subjectPattern: RegExp): Promise<string> {
  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_API}/api/v1/messages`);
    if (res.ok) {
      const data = (await res.json()) as { messages?: MailpitSummary[] };
      const match = data.messages?.find(
        (msg) =>
          msg.To?.some((to) => to.Address.toLowerCase() === recipientEmail.toLowerCase()) &&
          subjectPattern.test(msg.Subject),
      );
      if (match) {
        const detailRes = await fetch(`${MAILPIT_API}/api/v1/message/${match.ID}`);
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as { Text?: string; HTML?: string };
          const htmlHref = detail.HTML?.match(/href="(https?:\/\/localhost:8081\/[^"]+)"/);
          const textUrl = detail.Text?.match(/https?:\/\/localhost:8081\/[^\s"'<>]+/);
          const rawUrl = htmlHref?.[1] ?? textUrl?.[0];
          if (rawUrl) {
            return rawUrl.replace(/&amp;/g, "&");
          }
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Timed out waiting for Mailpit email to ${recipientEmail}`);
}

async function registerInKeycloakAndVerifyEmail(
  page: Page,
  email: string,
  firstName: string,
  lastName: string,
  password: string,
) {
  await expect(page.locator("#kc-register-form")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('link[href*="roadrescue-theme.css"]')).toHaveCount(1);

  await page.locator("#email").fill(email);
  await page.locator("#firstName").fill(firstName);
  await page.locator("#lastName").fill(lastName);
  if ((await page.locator("#password").count()) > 0) {
    await page.locator("#password").fill(password);
    await page.locator("#password-confirm").fill(password);
  }
  await page
    .locator('#kc-register-form input[type="submit"], #kc-register-form button[type="submit"]')
    .click();

  await expect(page.getByRole("heading", { name: /Verify your email address/i })).toBeVisible({
    timeout: 15_000,
  });

  const verifyUrl = await waitForEmailLink(email, /verify/i);
  await page.goto(verifyUrl);

  // Keycloak 26.8 prompts the user to set their password right after email verification.
  const updatePasswordForm = page.locator("#kc-passwd-update-form");
  if (await updatePasswordForm.isVisible({ timeout: 10_000 }).catch(() => false)) {
    await page.locator("#password-new").fill(password);
    await page.locator("#password-confirm").fill(password);
    await page
      .locator(
        '#kc-passwd-update-form input[type="submit"], #kc-passwd-update-form button[type="submit"]',
      )
      .click();
  }

  await page.waitForURL(/\/onboarding/, { timeout: 20_000 });
}

test.describe.serial("RoadRescue Authentication & Onboarding E2E", () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const customerEmail = `customer.${uniqueSuffix}@roadrescue.local`;
  const mechanicEmail = `mechanic.${uniqueSuffix}@roadrescue.local`;
  const towingEmail = `towing.${uniqueSuffix}@roadrescue.local`;
  const fuelEmail = `fuel.${uniqueSuffix}@roadrescue.local`;
  const initialPassword = "RoadRescue!2026Strong";
  const updatedPassword = "RoadRescue!2026Reset";

  test("customer registers, verifies email via Mailpit, accesses customer portal, enforces RBAC and logs out", async ({
    page,
  }) => {
    await page.goto("/register");
    await expect(page.getByText(/cannot be requested via public registration/i)).toBeVisible();
    await page.getByRole("button", { name: /Continue to Create Credentials/i }).click();

    await registerInKeycloakAndVerifyEmail(page, customerEmail, "Asha", "Kumari", initialPassword);

    await page.getByLabel(/Mobile phone number/i).fill("+94 77 123 4567");
    await page.getByLabel(/Home city/i).fill("Colombo");
    await page.getByRole("button", { name: /Complete Customer Setup/i }).click();

    await page.waitForURL(/\/customer$/, { timeout: 20_000 });
    await expect(page.getByText(/Backend RBAC Verified \(CUSTOMER\)/i)).toBeVisible({
      timeout: 15_000,
    });

    // Tokens must never be stored in localStorage
    const localStorageKeys = await page.evaluate(() => Object.keys(window.localStorage));
    expect(localStorageKeys.some((key) => key.startsWith("oidc."))).toBe(false);

    // Role restriction: customer visiting /admin lands on /unauthorized
    await page.goto("/admin");
    await page.waitForURL(/\/unauthorized/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: /Access Restricted/i })).toBeVisible();

    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL(/\/$/, { timeout: 15_000 });
  });

  test("independent mechanic onboards without business registration and stays gated in PENDING_APPROVAL", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /Service Provider Register/i }).click();
    await page.getByRole("button", { name: /Mechanic Independent roadside/i }).click();
    await page
      .getByRole("button", { name: /Continue to Create Credentials \(MECHANIC\)/i })
      .click();

    await registerInKeycloakAndVerifyEmail(page, mechanicEmail, "Ruwan", "Dias", initialPassword);

    await page.getByLabel(/Public service display name/i).fill("Ruwan Independent Repairs");
    await page.getByLabel(/Contact phone number/i).fill("+94 77 222 3344");
    await page.getByLabel(/National ID \/ Passport/i).fill("199012345678");
    await page.getByLabel(/Service city/i).fill("Gampaha");
    await page.getByLabel(/Service district/i).fill("Gampaha");
    await page.getByLabel(/Driver's licence number/i).fill("DL-884411");
    await page.getByRole("button", { name: /Submit Mechanic Application/i }).click();

    await page.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await expect(page.getByTestId("provider-approval-badge")).toHaveText("Pending Admin Approval");

    // Unapproved mechanic cannot enter /mechanic portal
    await page.goto("/mechanic");
    await page.waitForURL(/\/provider\/approval-status/, { timeout: 10_000 });

    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL(/\/$/, { timeout: 15_000 });
  });

  test("individual fuel supplier registers without business details", async ({ page }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /Service Provider Register/i }).click();
    await page.getByRole("button", { name: /Fuel Supplier Individual emergency/i }).click();
    await page
      .getByRole("button", { name: /Continue to Create Credentials \(FUEL SUPPLIER\)/i })
      .click();

    await registerInKeycloakAndVerifyEmail(page, fuelEmail, "Tharindu", "Perera", initialPassword);

    await page.getByLabel(/Public service display name/i).fill("Tharindu Fuel Courier");
    await page.getByLabel(/Contact phone number/i).fill("+94 77 444 5566");
    await page.getByLabel(/National ID \/ Passport/i).fill("199412345678");
    await page.getByLabel(/Service city/i).fill("Matara");
    await page.getByLabel(/Service district/i).fill("Matara");
    await page.getByLabel(/Fuel transport permit/i).fill("DG-PERMIT-77");
    await page.getByLabel(/Driver's licence number/i).fill("DL-900112");
    await page.getByLabel(/Delivery vehicle registration/i).fill("SP BGT-4410");
    await page.getByRole("button", { name: /Submit Fuel Supplier Application/i }).click();

    await page.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await expect(page.getByTestId("provider-approval-badge")).toHaveText("Pending Admin Approval");

    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL(/\/$/, { timeout: 15_000 });
  });

  test("towing provider registers and completes forgot password and reset via Mailpit", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /Service Provider Register/i }).click();
    await page.getByRole("button", { name: /Towing Provider Licensed flatbed/i }).click();
    await page
      .getByRole("button", { name: /Continue to Create Credentials \(TOWING PROVIDER\)/i })
      .click();

    await registerInKeycloakAndVerifyEmail(page, towingEmail, "Saman", "Fernando", initialPassword);

    await page.getByLabel(/Public service display name/i).fill("Island Flatbed Recovery");
    await page.getByLabel(/Contact phone number/i).fill("+94 77 333 4455");
    await page.getByLabel(/National ID \/ Passport/i).fill("198512345678");
    await page.getByLabel(/Registered business name/i).fill("Island Towing Pvt Ltd");
    await page.getByLabel(/Business registration number/i).fill("PV-90881");
    await page.getByLabel(/Service city/i).fill("Negombo");
    await page.getByLabel(/Service district/i).fill("Gampaha");
    await page.getByLabel(/Recovery vehicle registration number/i).fill("WP LK-7741");
    await page.getByLabel(/Commercial driving licence number/i).fill("CDL-55412");
    await page.getByLabel(/Carrier \/ transport permit number/i).fill("CARRIER-09");
    await page.getByRole("button", { name: /Submit Towing Provider Application/i }).click();

    await page.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL(/\/$/, { timeout: 15_000 });

    // Forgot password -> Mailpit reset email -> set new password -> sign in
    await page.goto("/forgot-password");
    await page.getByLabel(/Account email address/i).fill(towingEmail);
    await page.getByRole("button", { name: /Continue to Password Reset/i }).click();

    await expect(page.locator("#kc-form-login")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("link", { name: /Forgot Password/i }).click();

    await expect(page.locator("#kc-reset-password-form")).toBeVisible({ timeout: 15_000 });
    await page.locator("#username").fill(towingEmail);
    await page
      .locator(
        '#kc-reset-password-form input[type="submit"], #kc-reset-password-form button[type="submit"]',
      )
      .click();

    const resetUrl = await waitForEmailLink(towingEmail, /reset/i);
    await page.goto(resetUrl);

    await expect(page.locator("#kc-passwd-update-form")).toBeVisible({ timeout: 15_000 });
    await page.locator("#password-new").fill(updatedPassword);
    await page.locator("#password-confirm").fill(updatedPassword);
    await page
      .locator(
        '#kc-passwd-update-form input[type="submit"], #kc-passwd-update-form button[type="submit"]',
      )
      .click();

    // After resetting password, user completes OIDC callback to /provider/approval-status
    await page.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await expect(page.getByTestId("provider-approval-badge")).toHaveText("Pending Admin Approval");
  });
});
