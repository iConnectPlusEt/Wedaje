import { expect, test } from "@playwright/test";
import { newPage } from "./helpers";

test.describe("richer tiles and For you", () => {
  test("tiles show a short bio and tags", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/");
    const hanna = p.getByTestId("companion-Hanna");
    await expect(hanna.getByTestId("tile-bio")).not.toBeEmpty();
    await expect(hanna.getByTestId("tile-tags")).toContainText("City guide");
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await p.screenshot({ path: "test-results/shots/tiles-en.png" });
  });

  test("a new customer says what they like and Home shows the best match first, with the reason", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/signup");
    await p.getByLabel("First name").fill("Mahlet");
    await p.getByLabel(/phone number/i).fill(`0978${String(Math.floor(Math.random() * 900000) + 100000)}`);
    await p.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await p.getByRole("button", { name: "Continue" }).click();
    const code = (await p.getByTestId("demo-code").innerText()).match(/\d{6}/)?.[0];
    if (code) {
      await p.getByLabel(/6-digit code/i).fill(code);
      await p.getByRole("button", { name: "Continue" }).click();
    }
    await expect(p).toHaveURL(/\/preferences/);
    await expect(p.getByRole("heading", { level: 1 })).toHaveText("What do you like?");
    await p.screenshot({ path: "test-results/shots/prefs-en.png", fullPage: true });
    const form = p.getByTestId("prefs-form");
    await form.getByText("Museums and art").click();
    await form.getByText("History", { exact: true }).click();
    await form.getByText("English", { exact: true }).click();
    await form.getByLabel("Your area").selectOption("Piassa");
    await form.getByTestId("prefs-save").click();

    await expect(p).toHaveURL(/\/$/);
    await expect(p.getByTestId("for-you-bar")).toContainText("For you");
    const first = p.getByTestId("home-companions").locator("[data-testid^=companion-]").first();
    await expect(first).toHaveAttribute("data-testid", "companion-Selam");
    await expect(first.getByTestId("match-reason")).toContainText("museums");
    await p.screenshot({ path: "test-results/shots/foryou-en.png" });

    // "Everyone" switches back; the Profile tab can edit the preferences.
    await p.getByTestId("for-you-toggle").click();
    await expect(p.getByTestId("for-you-bar")).toContainText("Everyone");
    await p.goto("/profile");
    await p.getByTestId("profile-prefs").click();
    await expect(p.getByTestId("prefs-form").locator("input[value=MUSEUM]")).toBeChecked();
  });

  test("skipping 'What do you like?' goes to Home with a gentle nudge", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/signup");
    await p.getByLabel("First name").fill("Bethel");
    await p.getByLabel(/phone number/i).fill(`0979${String(Math.floor(Math.random() * 900000) + 100000)}`);
    await p.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await p.getByRole("button", { name: "Continue" }).click();
    const code = (await p.getByTestId("demo-code").innerText()).match(/\d{6}/)?.[0];
    if (code) {
      await p.getByLabel(/6-digit code/i).fill(code);
      await p.getByRole("button", { name: "Continue" }).click();
    }
    await p.getByTestId("prefs-skip").click();
    await expect(p).toHaveURL(/\/$/);
    await expect(p.getByTestId("prefs-nudge")).toBeVisible();
    await expect(p.getByTestId("for-you-bar")).toHaveCount(0);
  });
});
