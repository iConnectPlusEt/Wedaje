import { expect, test } from "@playwright/test";
import { login, newPage } from "./helpers";

test("the admin sees how Wedaj is doing, and can switch the time range", async ({ browser, baseURL }) => {
  const admin = await newPage(browser, baseURL!);
  await login(admin, "admin@wedaj.demo");
  await admin.goto("/admin");
  const o = admin.getByTestId("admin-overview");
  await expect(o.getByRole("heading", { name: "How Wedaj is doing" })).toBeVisible();
  for (const k of ["kpi-signups", "kpi-requests", "kpi-held", "kpi-fees"]) await expect(o.getByTestId(k)).toBeVisible();
  await expect(o.getByTestId("kpi-fees")).toContainText("ETB");
  await expect(o.getByTestId("chart-bookings").locator("svg")).toBeVisible();
  await expect(o.getByTestId("chart-signups").locator("svg")).toBeVisible();
  // The demo data has local friends, so the supply bars are drawn.
  await expect(o.getByTestId("chart-supply")).toContainText("ID approved");

  // The numbers behind a chart are one tap away.
  await o.getByTestId("chart-bookings").getByText("See the numbers").click();
  await expect(o.getByTestId("chart-bookings").locator("tbody tr")).toHaveCount(30);

  await o.getByTestId("overview-range").getByRole("link", { name: "7 days" }).click();
  await expect(admin).toHaveURL(/range=7/);
  await expect(o.getByTestId("overview-range").getByRole("link", { name: "7 days" })).toHaveAttribute("aria-current", "page");
  await o.getByTestId("chart-bookings").getByText("See the numbers").click();
  await expect(o.getByTestId("chart-bookings").locator("tbody tr")).toHaveCount(7);

  // The latest-bookings table sorts when a heading is tapped.
  const table = o.getByTestId("recent-bookings");
  if (await table.locator("tbody tr").count()) {
    await table.getByRole("button", { name: "Total" }).click();
    await expect(table.locator("th[aria-sort='descending']")).toContainText("Total");
  }
});
