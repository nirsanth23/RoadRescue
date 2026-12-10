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
  options: { openInNewTab?: boolean } = {},
): Promise<Page> {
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
  const verificationPage = options.openInNewTab ? await page.context().newPage() : page;

  let sawCallbackFailure = false;
  verificationPage.on("load", async () => {
    if (verificationPage.url().includes("/auth/callback")) {
      const hasFailure = await verificationPage
        .getByText(/Sign-in callback failed/i)
        .isVisible()
        .catch(() => false);
      if (hasFailure) {
        sawCallbackFailure = true;
      }
    }
  });

  await verificationPage.goto(verifyUrl);

  // Keycloak 26.8 prompts the user to set their password right after email verification.
  const updatePasswordForm = verificationPage.locator("#kc-passwd-update-form");
  if (await updatePasswordForm.isVisible({ timeout: 10_000 }).catch(() => false)) {
    await verificationPage.locator("#password-new").fill(password);
    await verificationPage.locator("#password-confirm").fill(password);
    await verificationPage
      .locator(
        '#kc-passwd-update-form input[type="submit"], #kc-passwd-update-form button[type="submit"]',
      )
      .click();
  }

  await verificationPage.waitForURL(/\/onboarding/, { timeout: 25_000 });
  await expect(verificationPage.getByText(/Sign-in callback failed/i)).toHaveCount(0);
  await expect(verificationPage.getByRole("button", { name: /Try Signing In Again/i })).toHaveCount(
    0,
  );
  expect(sawCallbackFailure).toBe(false);

  if (options.openInNewTab) {
    await page.close();
  }
  return verificationPage;
}

test.describe.serial("RoadRescue Authentication & Onboarding E2E", () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const customerEmail = `customer.${uniqueSuffix}@roadrescue.local`;
  const mechanicEmail = `mechanic.${uniqueSuffix}@roadrescue.local`;
  const towingEmail = `towing.${uniqueSuffix}@roadrescue.local`;
  const fuelEmail = `fuel.${uniqueSuffix}@roadrescue.local`;
  const initialPassword = "RoadRescue!2026Strong";
  const updatedPassword = "RoadRescue!2026Reset";

  test("customer registers and verifies email in a new tab without callback failure, completes onboarding, enforces RBAC and signs in again", async ({
    page,
  }) => {
    await page.goto("/register");
    await expect(page.getByText(/cannot be requested via public registration/i)).toBeVisible();
    await page.getByRole("button", { name: /Continue to Create Credentials/i }).click();

    const onboardingPage = await registerInKeycloakAndVerifyEmail(
      page,
      customerEmail,
      "Asha",
      "Kumari",
      initialPassword,
      { openInNewTab: true },
    );

    await onboardingPage.getByLabel(/Mobile phone number/i).fill("+94 77 123 4567");
    await onboardingPage.getByLabel(/Home city/i).fill("Colombo");
    await onboardingPage.getByRole("button", { name: /Complete Customer Setup/i }).click();

    await onboardingPage.waitForURL(/\/customer$/, { timeout: 20_000 });
    await expect(onboardingPage.getByText(/Backend RBAC Verified \(CUSTOMER\)/i)).toBeVisible({
      timeout: 15_000,
    });

    // Tokens and cleared onboarding intent must not remain in localStorage
    const localStorageKeys = await onboardingPage.evaluate(() => Object.keys(window.localStorage));
    expect(localStorageKeys.some((key) => key.startsWith("oidc."))).toBe(false);
    expect(localStorageKeys).not.toContain("roadrescue.registration_intent");

    // Role restriction: customer visiting /admin lands on /unauthorized
    await onboardingPage.goto("/admin");
    await onboardingPage.waitForURL(/\/unauthorized/, { timeout: 10_000 });
    await expect(onboardingPage.getByRole("heading", { name: /Access Restricted/i })).toBeVisible();

    await onboardingPage.getByRole("button", { name: /Sign out/i }).click();
    await onboardingPage.waitForURL(/\/$/, { timeout: 15_000 });

    // Existing user signs back in cleanly
    await onboardingPage.goto("/login");
    await onboardingPage.getByRole("button", { name: /Continue with Keycloak Sign In/i }).click();
    await expect(onboardingPage.locator("#kc-form-login")).toBeVisible({ timeout: 15_000 });
    await onboardingPage.locator("#username").fill(customerEmail);
    await onboardingPage.locator("#password").fill(initialPassword);
    await onboardingPage.locator("#kc-login").click();

    await onboardingPage.waitForURL(/\/customer$/, { timeout: 20_000 });
    await onboardingPage.getByRole("button", { name: /Sign out/i }).click();
    await onboardingPage.waitForURL(/\/$/, { timeout: 15_000 });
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

  test("individual fuel supplier registers with cross-tab email verification and preserves selected provider role", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /Service Provider Register/i }).click();
    await page.getByRole("button", { name: /Fuel Supplier Individual emergency/i }).click();
    await page
      .getByRole("button", { name: /Continue to Create Credentials \(FUEL SUPPLIER\)/i })
      .click();

    const onboardingPage = await registerInKeycloakAndVerifyEmail(
      page,
      fuelEmail,
      "Tharindu",
      "Perera",
      initialPassword,
      { openInNewTab: true },
    );

    await expect(
      onboardingPage.getByRole("button", { name: /Submit Fuel Supplier Application/i }),
    ).toBeVisible();
    await onboardingPage.getByLabel(/Public service display name/i).fill("Tharindu Fuel Courier");
    await onboardingPage.getByLabel(/Contact phone number/i).fill("+94 77 444 5566");
    await onboardingPage.getByLabel(/National ID \/ Passport/i).fill("199412345678");
    await onboardingPage.getByLabel(/Service city/i).fill("Matara");
    await onboardingPage.getByLabel(/Service district/i).fill("Matara");
    await onboardingPage.getByLabel(/Fuel transport permit/i).fill("DG-PERMIT-77");
    await onboardingPage.getByLabel(/Driver's licence number/i).fill("DL-900112");
    await onboardingPage.getByLabel(/Delivery vehicle registration/i).fill("SP BGT-4410");
    await onboardingPage.getByRole("button", { name: /Submit Fuel Supplier Application/i }).click();

    await onboardingPage.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await expect(onboardingPage.getByTestId("provider-approval-badge")).toHaveText(
      "Pending Admin Approval",
    );

    await onboardingPage.getByRole("button", { name: /Sign out/i }).click();
    await onboardingPage.waitForURL(/\/$/, { timeout: 15_000 });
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
