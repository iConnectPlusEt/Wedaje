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
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await expect(page.getByTestId("tab-profile")).toBeVisible();
}

/** "YYYY-MM-DDTHH:mm" for `daysAhead` days from now, at the given Addis Ababa hour. */
export function addisSlot(daysAhead: number, hour: number): string {
  const shifted = new Date(Date.now() + 3 * 3600_000 + daysAhead * 24 * 3600_000);
  return `${shifted.toISOString().slice(0, 10)}T${String(hour).padStart(2, "0")}:00`;
}

/** Books through the 5-step form: activity, day + time, hours, place, confirm. */
export async function bookViaSteps(page: Page, o: { activity?: string | RegExp; slot: string; hours: number; place: string | RegExp; typed?: { name: string; area: string; map?: string }; submit?: boolean }) {
  const form = page.getByTestId("booking-stepper");
  await form.waitFor();
  if (o.activity) await form.getByRole("button", { name: o.activity }).click();
  await form.getByTestId("step-next").click();
  await form.locator(`[data-testid="day-options"] button[data-day="${o.slot.slice(0, 10)}"]`).click();
  await form.locator(`button[data-value="${o.slot}"]`).click();
  await form.getByTestId("step-next").click();
  for (let i = 0; i < 10; i++) {
    const shown = Number((await form.getByTestId("hours-value").innerText()).replace(/\D/g, ""));
    if (shown === o.hours) break;
    await form.getByRole("button", { name: shown < o.hours ? "Longer" : "Shorter" }).click();
  }
  await form.getByTestId("step-next").click();
  if (o.typed) {
    await form.getByTestId("place-name").fill(o.typed.name);
    await form.getByTestId("place-area").selectOption(o.typed.area);
    if (o.typed.map) await form.getByLabel(/Google Maps link/).fill(o.typed.map);
  } else {
    await form.getByTestId("place-option").filter({ hasText: o.place }).click();
  }
  await form.getByTestId("step-next").click();
  await form.getByTestId("platonic-agree").locator("input").check();
  if (o.submit !== false) await form.getByRole("button", { name: "Send request" }).click();
}

/** A camera-sized JPEG (3000×2250, about 3 MB), like a phone photo. */
export async function cameraPhoto(): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const w = 3000, h = 2250;
  const raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, n = Math.random() * 60;
    raw[i] = (x / w) * 200 + n; raw[i + 1] = (y / h) * 200 + n; raw[i + 2] = 120 + n;
  }
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 90 }).toBuffer();
}

/** The ID-check screen also asks for the date of birth and a separate consent to process the ID photos. */
export async function fillIdDetails(page: Page, birthDate = "1996-05-20") {
  await page.getByLabel("Date of birth (as on your ID)").fill(birthDate);
  await page.getByTestId("id-consent").check();
}

/** SOS sends only after holding the button for 2 seconds. */
export async function holdSos(page: Page, ms = 2300) {
  await page.getByTestId("sos-button").scrollIntoViewIfNeeded();
  const box = (await page.getByTestId("sos-button").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}
