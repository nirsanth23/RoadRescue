import { expect, test } from "@playwright/test";

test("RoadRescue Phase 1 shell loads and connects to backend health", async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  await page.goto("/");

  await expect(page).toHaveTitle(/RoadRescue/);
  await expect(
    page.getByRole("heading", {
      name: /Location-Based Roadside Vehicle Assistance/i,
    }),
  ).toBeVisible();

  await expect(page.getByTestId("backend-health-badge")).toHaveText(/API Status: UP/, {
    timeout: 15_000,
  });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
