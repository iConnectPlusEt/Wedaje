import { expect, type Browser, type Page } from "@playwright/test";

export const PASSWORD = "wedaj-demo-2026";

// A valid 1x1 PNG, used as the ID photo and selfie.
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export async function newPage(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 393, height: 851 },
    hasTouch: true,
    isMobile: true,
    permissions: ["geolocation"],
    geolocation: { latitude: 9.0192, longitude: 38.7525 },
  });
  return context.newPage();
}

export async function login(page: Page, contact: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel(/phone number or email/i).fill(contact);
  await page.getByLabel(/^password/i).fill(password);
  await page.locator("form").getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: /^Log out/ })).toBeVisible();
}

/** "YYYY-MM-DDTHH:mm" for `daysAhead` days from now, at the given Addis Ababa hour. */
export function addisSlot(daysAhead: number, hour: number): string {
  const shifted = new Date(Date.now() + 3 * 3600_000 + daysAhead * 24 * 3600_000);
  return `${shifted.toISOString().slice(0, 10)}T${String(hour).padStart(2, "0")}:00`;
}
