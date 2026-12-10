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
  options: { openInNewTab?: boolean; clearStorageBeforeVerify?: boolean } = {},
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

  if (options.clearStorageBeforeVerify) {
    await verificationPage.goto("/");
    await verificationPage.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
  }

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
  const fuelRecoveredEmail = `fuel.rec.${uniqueSuffix}@roadrescue.local`;
  const initialPassword = "RoadRescue!2026Strong";
  const updatedPassword = "RoadRescue!2026Reset";

  test("customer registers cross-tab, sees only mandatory customer setup, rejects API role bypass, and signs in again", async ({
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

    // No role-switching tabs, and URL tampering preserves locked CUSTOMER form
    await expect(onboardingPage.getByRole("tab")).toHaveCount(0);
    await onboardingPage.goto("/onboarding?role=MECHANIC");
    await expect(
      onboardingPage.getByRole("button", { name: /Complete Customer Setup/i }),
    ).toBeVisible();
    await expect(
      onboardingPage.getByRole("button", { name: /Submit Mechanic Application/i }),
    ).toHaveCount(0);

    // Customer form has no primary vehicle category and no optional labels
    await expect(onboardingPage.getByLabel(/Primary vehicle category/i)).toHaveCount(0);
    await expect(onboardingPage.getByText(/\(optional\)/i)).toHaveCount(0);

    // Server-side enforcement rejects unauthorized mechanic onboarding request for CUSTOMER-bound account
    const conflictStatus = await onboardingPage.evaluate(async () => {
      const userKey = Object.keys(window.sessionStorage).find((k) => k.startsWith("oidc.user:"));
      const rawUser = userKey ? window.sessionStorage.getItem(userKey) : null;
      const token = rawUser ? (JSON.parse(rawUser) as { access_token?: string }).access_token : "";
      const res = await fetch("/api/v1/onboarding/mechanic", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          common: {
            fullName: "Asha",
            phoneNumber: "+94771234567",
            preferredLanguage: "EN",
            operatingMode: "INDIVIDUAL",
            displayName: "Bypass Attempt",
            nationalIdNumber: "199012345678",
            serviceCity: "Colombo",
            serviceDistrict: "Colombo",
            serviceRadiusKm: 15,
            supportedVehicleCategories: ["CAR"],
          },
          mobileServiceAvailable: true,
          specializations: ["GENERAL"],
          driversLicenceNumber: "DL-1",
          yearsOfExperience: 2,
        }),
      });
      return res.status;
    });
    expect(conflictStatus).toBe(409);

    // Missing mandatory fields block submission
    await onboardingPage.getByLabel(/Mobile phone number/i).fill("+94 77 123 4567");
    await onboardingPage.getByRole("button", { name: /Complete Customer Setup/i }).click();
    await expect(
      onboardingPage.getByText(/emergency contact phone are all required/i),
    ).toBeVisible();

    // Fill all remaining mandatory fields
    await onboardingPage.getByLabel(/Home city/i).fill("Colombo");
    await onboardingPage.getByLabel(/Emergency contact name/i).fill("Suresh Kumari");
    await onboardingPage.getByLabel(/Emergency contact phone/i).fill("+94 77 000 9999");
    await onboardingPage.getByRole("button", { name: /Complete Customer Setup/i }).click();

    await onboardingPage.waitForURL(/\/customer$/, { timeout: 20_000 });
    await expect(onboardingPage.getByText(/Backend RBAC Verified \(CUSTOMER\)/i)).toBeVisible({
      timeout: 15_000,
    });

    // Tokens and cleared onboarding intent must not remain in localStorage
    const localStorageKeys = await onboardingPage.evaluate(() => Object.keys(window.localStorage));
    expect(localStorageKeys.some((key) => key.startsWith("oidc."))).toBe(false);
    expect(localStorageKeys).not.toContain("roadrescue.registration_intent_token");

    // Role restriction: customer visiting /admin lands on /unauthorized
    await onboardingPage.goto("/admin");
    await onboardingPage.waitForURL(/\/unauthorized/, { timeout: 10_000 });
    await expect(onboardingPage.getByRole("heading", { name: /Access Restricted/i })).toBeVisible();

    await onboardingPage.getByRole("button", { name: /Sign out/i }).click();
    await onboardingPage.waitForURL(/\/$/, { timeout: 15_000 });

    // Existing completed user signs back in cleanly without repeating onboarding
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

  test("mechanic onboarding shows empty defaults, enforces explicit values, and stays gated in PENDING_APPROVAL", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /Service Provider Register/i }).click();
    await page.getByRole("button", { name: /Mechanic Independent roadside/i }).click();
    await page
      .getByRole("button", { name: /Continue to Create Credentials \(MECHANIC\)/i })
      .click();

    await registerInKeycloakAndVerifyEmail(page, mechanicEmail, "Ruwan", "Dias", initialPassword);

    await expect(page.getByRole("tab")).toHaveCount(0);
    await expect(page.getByLabel(/Coverage radius/i)).toHaveValue("");
    await expect(page.getByLabel(/Years of experience/i)).toHaveValue("");
    await expect(page.getByLabel(/Motorcycles/i)).not.toBeChecked();
    await expect(page.getByLabel(/Cars/i)).not.toBeChecked();

    await page.getByLabel(/Public service display name/i).fill("Ruwan Independent Repairs");
    await page.getByLabel(/Contact phone number/i).fill("+94 77 222 3344");
    await page.getByLabel(/National ID \/ Passport/i).fill("199012345678");
    await page.getByLabel(/Service city/i).fill("Gampaha");
    await page.getByLabel(/Service district/i).fill("Gampaha");
    await page.getByLabel(/Driver's licence number/i).fill("DL-884411");

    // Reject missing coverage radius / vehicle categories / experience
    await page.getByRole("button", { name: /Submit Mechanic Application/i }).click();
    await expect(page.getByText(/coverage radius between 1 and 200 km/i)).toBeVisible();

    await page.getByLabel(/Coverage radius/i).fill("25");
    await page.getByLabel(/Motorcycles/i).check();
    await page.getByLabel(/Cars/i).check();
    await page.getByLabel(/Years of experience/i).fill("6");
    await page.getByRole("button", { name: /Submit Mechanic Application/i }).click();

    await page.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await expect(page.getByTestId("provider-approval-badge")).toHaveText("Pending Admin Approval");

    // Unapproved mechanic cannot enter /mechanic portal
    await page.goto("/mechanic");
    await page.waitForURL(/\/provider\/approval-status/, { timeout: 10_000 });

    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL(/\/$/, { timeout: 15_000 });
  });

  test("fuel supplier onboarding omits operating mode and container capacity and works cross-tab without station name", async ({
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

    await expect(onboardingPage.getByRole("tab")).toHaveCount(0);
    await expect(onboardingPage.getByText(/How do you operate\?/i)).toHaveCount(0);
    await expect(onboardingPage.getByLabel(/Approved container capacity/i)).toHaveCount(0);
    await expect(onboardingPage.getByLabel(/^Partner fuel station name$/i)).toBeVisible();
    await expect(onboardingPage.getByLabel(/Coverage radius/i)).toHaveValue("");
    await expect(onboardingPage.getByLabel(/Cars/i)).not.toBeChecked();
    await expect(onboardingPage.getByLabel(/Petrol 92/i)).not.toBeChecked();

    await onboardingPage.getByLabel(/Public service display name/i).fill("Tharindu Fuel Courier");
    await onboardingPage.getByLabel(/Contact phone number/i).fill("+94 77 444 5566");
    await onboardingPage.getByLabel(/National ID \/ Passport/i).fill("199412345678");
    await onboardingPage.getByLabel(/Service city/i).fill("Matara");
    await onboardingPage.getByLabel(/Service district/i).fill("Matara");
    await onboardingPage.getByLabel(/Coverage radius/i).fill("15");
    await onboardingPage.getByLabel(/Motorcycles/i).check();
    await onboardingPage.getByLabel(/Fuel transport permit/i).fill("DG-PERMIT-77");
    await onboardingPage.getByLabel(/Driver's licence number/i).fill("DL-900112");
    await onboardingPage.getByLabel(/Delivery vehicle registration/i).fill("SP BGT-4410");
    await onboardingPage.getByLabel(/Petrol 92/i).check();
    await onboardingPage.getByRole("button", { name: /Submit Fuel Supplier Application/i }).click();

    await onboardingPage.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await expect(onboardingPage.getByTestId("provider-approval-badge")).toHaveText(
      "Pending Admin Approval",
    );

    await onboardingPage.getByRole("button", { name: /Sign out/i }).click();
    await onboardingPage.waitForURL(/\/$/, { timeout: 15_000 });
  });

  test("missing registration intent opens safe recovery instead of defaulting to customer and supports optional station name", async ({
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
      fuelRecoveredEmail,
      "Niroshan",
      "Silva",
      initialPassword,
      { openInNewTab: true, clearStorageBeforeVerify: true },
    );

    // Must not silently fall back to Customer form when browser storage lacked intent token
    await expect(
      onboardingPage.getByRole("heading", { name: /Confirm Your Registration Portal/i }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      onboardingPage.getByRole("button", { name: /Complete Customer Setup/i }),
    ).toHaveCount(0);

    await onboardingPage.getByRole("button", { name: /Fuel Supplier Portal/i }).click();
    await onboardingPage.getByRole("button", { name: /Confirm Portal & Continue/i }).click();

    await expect(
      onboardingPage.getByRole("button", { name: /Submit Fuel Supplier Application/i }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(onboardingPage.getByRole("tab")).toHaveCount(0);

    // Reload keeps locked Fuel Supplier form via PostgreSQL INTENT_BOUND status
    await onboardingPage.reload();
    await expect(
      onboardingPage.getByRole("button", { name: /Submit Fuel Supplier Application/i }),
    ).toBeVisible({ timeout: 15_000 });

    await onboardingPage.getByLabel(/Public service display name/i).fill("Niroshan Station Fuel");
    await onboardingPage.getByLabel(/Contact phone number/i).fill("+94 77 666 1122");
    await onboardingPage.getByLabel(/National ID \/ Passport/i).fill("199112345679");
    await onboardingPage.getByLabel(/Service city/i).fill("Galle");
    await onboardingPage.getByLabel(/Service district/i).fill("Galle");
    await onboardingPage.getByLabel(/Coverage radius/i).fill("20");
    await onboardingPage.getByLabel(/Cars/i).check();
    await onboardingPage.getByLabel(/Fuel transport permit/i).fill("DG-PERMIT-88");
    await onboardingPage.getByLabel(/Driver's licence number/i).fill("DL-900222");
    await onboardingPage.getByLabel(/Delivery vehicle registration/i).fill("SP BGT-9910");
    await onboardingPage.getByLabel(/^Partner fuel station name$/i).fill("Ceypetco Galle Station");
    await onboardingPage.getByLabel(/Auto Diesel/i).check();
    await onboardingPage.getByRole("button", { name: /Submit Fuel Supplier Application/i }).click();

    await onboardingPage.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await onboardingPage.getByRole("button", { name: /Sign out/i }).click();
    await onboardingPage.waitForURL(/\/$/, { timeout: 15_000 });
  });

  test("towing provider onboarding requires explicit numeric values and supports forgot/reset password", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /Service Provider Register/i }).click();
    await page.getByRole("button", { name: /Towing Provider Licensed flatbed/i }).click();
    await page
      .getByRole("button", { name: /Continue to Create Credentials \(TOWING PROVIDER\)/i })
      .click();

    await registerInKeycloakAndVerifyEmail(page, towingEmail, "Saman", "Fernando", initialPassword);

    await expect(page.getByRole("tab")).toHaveCount(0);
    await expect(page.getByLabel(/Coverage radius/i)).toHaveValue("");
    await expect(page.getByLabel(/Maximum load capacity/i)).toHaveValue("");
    await expect(page.getByLabel(/Cars/i)).not.toBeChecked();

    await page.getByLabel(/Public service display name/i).fill("Island Flatbed Recovery");
    await page.getByLabel(/Contact phone number/i).fill("+94 77 333 4455");
    await page.getByLabel(/National ID \/ Passport/i).fill("198512345678");
    await page.getByLabel(/Registered business name/i).fill("Island Towing Pvt Ltd");
    await page.getByLabel(/Business registration number/i).fill("PV-90881");
    await page.getByLabel(/Service city/i).fill("Negombo");
    await page.getByLabel(/Service district/i).fill("Gampaha");
    await page.getByLabel(/Coverage radius/i).fill("50");
    await page.getByLabel(/Cars/i).check();
    await page.getByLabel(/Minivans/i).check();
    await page.getByLabel(/Recovery vehicle registration number/i).fill("WP LK-7741");
    await page.getByLabel(/Commercial driving licence number/i).fill("CDL-55412");
    await page.getByLabel(/Carrier \/ transport permit number/i).fill("CARRIER-09");
    await page.getByLabel(/Maximum load capacity/i).fill("4.5");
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

    await page.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
    await expect(page.getByTestId("provider-approval-badge")).toHaveText("Pending Admin Approval");
  });
});
