import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import { addisSlot, bookViaSteps, login, newPage } from "./helpers";

test("prices are visible early; local friends set any price and per-activity prices", async ({ browser, baseURL }) => {
  const abel = await db.user.findFirstOrThrow({ where: { phone: "0911000008" }, include: { profile: true } });
  const before = { hourlyRate: abel.profile!.hourlyRate, activityPrices: abel.profile!.activityPrices };
  try {
    // Abel sets 375 ETB, Coffee 250 and Language practice "pay what you want".
    const a = await newPage(browser, baseURL!);
    await login(a, "0911000008");
    await a.goto("/profile");
    const form = a.getByTestId("companion-edit");
    await form.locator("#hourlyRate").fill("375");
    await form.getByTestId("activity-prices").locator("summary").click();
    await form.getByTestId("price-COFFEE").fill("250");
    await form.getByTestId("pwyw-CONVERSATION").check();
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(a.getByText("Saved.")).toBeVisible();
    const saved = await db.companionProfile.findUniqueOrThrow({ where: { userId: abel.id } });
    expect(saved.hourlyRate).toBe(375);
    expect(JSON.parse(saved.activityPrices)).toEqual({ COFFEE: 250, CONVERSATION: 0 });

    // Visitors can compare rates on the tile and profile before opening the detailed price section.
    const v = await newPage(browser, baseURL!);
    await v.goto("/");
    await expect(v.getByTestId("companion-Abel").getByTestId("card-price")).toContainText("375 ETB");
    await v.goto(`/companions/${abel.id}`);
    await expect(v.getByTestId("profile-facts")).not.toContainText("ETB");
    await expect(v.getByTestId("profile-rate-summary")).toContainText("375 ETB");
    await expect(v.getByTestId("book-bar-price")).toContainText("375 ETB");
    const price = v.getByTestId("price-section");
    await expect(price).toContainText("375 ETB/hr");
    await expect(v.getByTestId("price-row-COFFEE")).toContainText("250 ETB/hr");
    await expect(v.getByTestId("price-row-CONVERSATION")).toContainText("Pay what you want");
    await price.scrollIntoViewIfNeeded();
    await v.screenshot({ path: "test-results/shots/price-section.png" });

    // Booking uses the activity's own price.
    const s = await newPage(browser, baseURL!);
    await login(s, "sara@wedaj.demo");
    await s.goto(`/companions/${abel.id}`);
    await bookViaSteps(s, { activity: /Coffee and conversation/, slot: addisSlot(5, 11), hours: 2, place: "Buna Bet Bole", submit: false });
    await expect(s.getByTestId("booking-review")).toContainText("250 ETB × 2 h"); // Coffee's own price, not the 375 main price
    await s.goto(`/companions/${abel.id}`);
    await bookViaSteps(s, { activity: /Language practice/, slot: addisSlot(5, 15), hours: 1, place: "Buna Bet Bole", submit: false });
    await expect(s.getByTestId("booking-total")).toContainText("Pay what you want");
  } finally {
    await db.companionProfile.update({ where: { userId: abel.id }, data: before });
  }
});
