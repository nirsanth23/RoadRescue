import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const MAILPIT_API = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:8025";

interface MailpitSummary {
  ID: string;
  Subject: string;
  To: Array<{ Address: string }>;
}

function loadEnvMap(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), "../.env");
  const fallbackPath = path.resolve(process.cwd(), "../.env.example");
  const target = fs.existsSync(envPath) ? envPath : fallbackPath;
  const result: Record<string, string> = {};
  if (!fs.existsSync(target)) {
    return result;
  }
  const content = fs.readFileSync(target, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim();
    result[key] = val;
  }
  return result;
}

function provisionE2EAdmin(email: string, fullName: string, password: string) {
  const envMap = loadEnvMap();
  const scriptPath = path.resolve(process.cwd(), "../scripts/provision-admin.sh");
  execFileSync("bash", [scriptPath], {
    env: {
      ...process.env,
      ADMIN_EMAIL: email,
      ADMIN_FULL_NAME: fullName,
      ADMIN_PASSWORD: password,
      KEYCLOAK_ADMIN: process.env.KEYCLOAK_ADMIN ?? envMap.KEYCLOAK_ADMIN ?? "kc_admin",
      KEYCLOAK_ADMIN_PASSWORD:
        process.env.KEYCLOAK_ADMIN_PASSWORD ??
        envMap.KEYCLOAK_ADMIN_PASSWORD ??
        "change_me_kc_admin_dev_only",
    },
    stdio: "pipe",
  });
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

async function registerFuelSupplier(
  page: Page,
  email: string,
  displayName: string,
  password: string,
) {
  await page.goto("/register");
  await page.getByRole("button", { name: /Service Provider Register/i }).click();
  await page.getByRole("button", { name: /Fuel Supplier Individual emergency/i }).click();
  await page
    .getByRole("button", { name: /Continue to Create Credentials \(FUEL SUPPLIER\)/i })
    .click();

  await expect(page.locator("#kc-register-form")).toBeVisible({ timeout: 15_000 });
  await page.locator("#email").fill(email);
  await page.locator("#firstName").fill("Kamal");
  await page.locator("#lastName").fill("Courier");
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

  await page.waitForURL(/\/onboarding/, { timeout: 25_000 });
  await page.getByLabel(/Public service display name/i).fill(displayName);
  await page.getByLabel(/Contact full name/i).fill("Kamal Courier");
  await page.getByLabel(/Contact phone number/i).fill("+94775551234");
  await page.getByLabel(/National ID \/ Passport/i).fill("199312345678");
  await page.getByLabel(/Service city/i).fill("Kandy");
  await page.getByLabel(/Service district/i).fill("Kandy");
  await page.getByLabel(/Coverage radius/i).fill("15");
  await page.getByLabel(/Cars/i).check();
  await page.getByLabel(/Delivery vehicle registration/i).fill("CP-BK-7788");
  await page.getByLabel(/Fuel transport permit/i).fill("FTP-E2E-1");
  await page.getByLabel(/Driver's licence number/i).fill("DL-E2E-1");
  await page.getByLabel(/Petrol 92/i).check();
  await page.getByRole("button", { name: /Submit Fuel Supplier Application/i }).click();

  await page.waitForURL(/\/provider\/approval-status/, { timeout: 20_000 });
}

async function signInWithKeycloak(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Continue with Keycloak Sign In/i }).click();
  await expect(page.locator("#kc-form-login")).toBeVisible({ timeout: 15_000 });
  await page.locator("#username").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#kc-login").click();
}

test.describe.serial("RoadRescue Phase 3 Admin Portal E2E", () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const adminEmail = `admin.e2e.${uniqueSuffix}@roadrescue.local`;
  const adminPassword = `AdM!${crypto.randomUUID().slice(0, 12)}Aa1`;
  const fuelEmail = `fuel.e2e.${uniqueSuffix}@roadrescue.local`;
  const fuelDisplayName = `Kandy Fuel Courier ${uniqueSuffix}`;
  const fuelPassword = "RoadRescue!2026Fuel";

  test("provisions out-of-band admin, verifies & approves fuel supplier, manages catalogs, pricing, policies, KB, and audit logs", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    provisionE2EAdmin(adminEmail, "E2E Platform Admin", adminPassword);

    // 1. Register & onboard a Fuel Supplier first (still PENDING_APPROVAL)
    const fuelContext = await browser.newContext();
    const fuelPage = await fuelContext.newPage();
    await registerFuelSupplier(fuelPage, fuelEmail, fuelDisplayName, fuelPassword);
    await expect(fuelPage.getByTestId("provider-approval-badge")).toHaveText(
      "Pending Admin Approval",
    );

    // Non-admin trying /admin is blocked
    await fuelPage.goto("/admin");
    await fuelPage.waitForURL(/\/unauthorized/, { timeout: 15_000 });

    // 2. Admin signs in and verifies overview & provider queue
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await signInWithKeycloak(adminPage, adminEmail, adminPassword);
    await adminPage.waitForURL(/\/admin$/, { timeout: 25_000 });
    await expect(adminPage.getByText("Platform Governance Overview")).toBeVisible();
    await expect(adminPage.getByText("Phase 4 & Phases 6-9")).toBeVisible();

    // 3. Inspect Fuel Supplier, complete checklist, approve -> Fuel Supplier unlocks /fuel
    await adminPage.goto("/admin/providers");
    await adminPage.getByPlaceholder("Search providers...").fill(fuelDisplayName);
    await expect(adminPage.getByText(fuelDisplayName)).toBeVisible({ timeout: 10_000 });
    await adminPage
      .getByRole("button", { name: /Review & Verify/i })
      .first()
      .click();

    await expect(adminPage.getByRole("button", { name: /Approve Provider/i })).toBeDisabled();
    const checkboxes = adminPage.locator('input[type="checkbox"]:not([disabled])');
    const count = await checkboxes.count();
    for (let i = 0; i < count; i += 1) {
      await checkboxes.nth(i).check();
    }
    await adminPage.getByRole("button", { name: /Save Verification Checklist/i }).click();
    await expect(adminPage.getByText(/Verification checklist saved/i)).toBeVisible({
      timeout: 10_000,
    });

    await adminPage.getByRole("button", { name: /Approve Provider/i }).click();
    await adminPage.getByRole("button", { name: /^Confirm$/i }).click();
    await expect(adminPage.getByText(/updated to APPROVED/i)).toBeVisible({ timeout: 10_000 });

    // Fuel Supplier accesses /fuel directly after admin approval
    await fuelPage.goto("/fuel");
    await fuelPage.waitForURL(/\/fuel/, { timeout: 20_000 });
    await expect(fuelPage.getByRole("heading", { name: /Fuel Supplier Portal/i })).toBeVisible();

    // 4. Vehicle brand & model creation
    await adminPage.goto("/admin/vehicles");
    const brandName = `Honda-${uniqueSuffix}`;
    await adminPage.getByLabel("Brand Name").fill(brandName);
    await adminPage.getByLabel("Country").fill("Japan");
    await adminPage.getByRole("button", { name: /Add Brand/i }).click();
    await expect(adminPage.getByText(`Created vehicle brand ${brandName}.`)).toBeVisible({
      timeout: 10_000,
    });

    await adminPage.getByLabel("Model Name").fill("Civic RS");
    await adminPage.getByRole("button", { name: /Add Model/i }).click();
    await expect(adminPage.getByText(/Added vehicle model/i)).toBeVisible({ timeout: 10_000 });

    // 5. Mechanic versioned pricing + Operational Policy (restore to initial 2 after verifying update)
    await adminPage.goto("/admin/pricing");
    const mechCode = `JUMP_${uniqueSuffix.replace(/[^A-Z0-9]/gi, "_")}`.slice(0, 32).toUpperCase();
    await adminPage.getByLabel("Service Code").fill(mechCode);
    await adminPage.getByLabel("Service Title").fill("Battery Jump Start");
    await adminPage.getByLabel("Fixed Price (LKR)").fill("2500");
    await adminPage.getByRole("button", { name: /Save Standard Price/i }).click();
    await expect(adminPage.getByText(/Created standard pricing rule/i)).toBeVisible({
      timeout: 10_000,
    });

    await adminPage.getByRole("tab", { name: /Operational Policies/i }).click();
    const policyInput = adminPage.getByLabel("Value for FUEL_MAX_EMERGENCY_DELIVERY_LITRES");
    await expect(policyInput).toHaveValue("2");
    await policyInput.fill("4");
    await adminPage
      .getByRole("button", { name: /Save Policy/i })
      .first()
      .click();
    await expect(
      adminPage.getByText(/Updated FUEL_MAX_EMERGENCY_DELIVERY_LITRES to 4/i),
    ).toBeVisible({ timeout: 10_000 });
    await policyInput.fill("2");
    await adminPage
      .getByRole("button", { name: /Save Policy/i })
      .first()
      .click();
    await expect(
      adminPage.getByText(/Updated FUEL_MAX_EMERGENCY_DELIVERY_LITRES to 2/i),
    ).toBeVisible({ timeout: 10_000 });

    // 6. Spare Parts indicative catalog
    await adminPage.goto("/admin/spare-parts");
    await expect(adminPage.getByText("Indicative Reference Prices Only")).toBeVisible();
    const partCode = `BAT_${uniqueSuffix.replace(/[^A-Z0-9]/gi, "_")}`.slice(0, 32).toUpperCase();
    await adminPage.getByLabel("Part Code").fill(partCode);
    await adminPage.getByLabel("Part Name").fill("12V 45Ah Maintenance-Free Battery");
    await adminPage.getByLabel("Min Indicative (LKR)").fill("24000");
    await adminPage.getByLabel("Max Indicative (LKR)").fill("31000");
    await adminPage.getByRole("button", { name: /Add Reference Part/i }).click();
    await expect(adminPage.getByText(/Added indicative spare-part reference/i)).toBeVisible({
      timeout: 10_000,
    });

    // 7. Knowledge Base article creation
    await adminPage.goto("/admin/knowledge-base");
    await adminPage.getByLabel("Article Title").fill(`Flat Battery Checks ${uniqueSuffix}`);
    await adminPage.getByLabel("Short Summary").fill("Safe roadside steps before dispatch.");
    await adminPage.getByLabel("Observed Symptoms (Markdown)").fill("- Rapid starter clicking");
    await adminPage.getByLabel("Safe Customer Checks (Markdown)").fill("- Verify gear in Park");
    await adminPage.getByLabel("Safety Warnings / Do Not Do").fill("- Never reverse polarity");
    await adminPage.getByRole("button", { name: /Save Knowledge Article/i }).click();
    await expect(adminPage.getByText(/PENDING_EMBEDDING/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // 8. Honest future operations page + Immutable audit logs
    await adminPage.goto("/admin/operations");
    await expect(adminPage.getByText(/Operational Workflows Not Yet Active/i)).toBeVisible();

    await adminPage.goto("/admin/audit-logs");
    await expect(adminPage.getByText("PROVIDER_APPROVED").first()).toBeVisible({ timeout: 10_000 });
    await expect(adminPage.getByText("MECHANIC_PRICING_CREATED").first()).toBeVisible();

    await fuelContext.close();
    await adminContext.close();
  });
});
