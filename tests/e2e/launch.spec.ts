import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { cameraPhoto, login, newPage, fillIdDetails } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

test.describe.serial("Launch checks (phone-sized)", () => {
  test("forgot password: the safety team sets a temporary one, the member logs in and changes it", async ({ browser, baseURL }) => {
    const michael = await newPage(browser, baseURL!);
    await michael.goto("/login");
    await michael.getByRole("link", { name: "Forgot password?" }).click();
    await expect(michael.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
    await michael.getByLabel(/phone number/i).fill("michael@wedaj.demo");
    await michael.getByRole("button", { name: "Ask for help" }).click();
    await expect(michael.getByTestId("help-sent")).toBeVisible();
    // Same answer for a number with no account, so the page can't be used to find members.
    await michael.goto("/forgot");
    await michael.getByLabel(/phone number/i).fill("0999 999 999");
    await michael.getByRole("button", { name: "Ask for help" }).click();
    await expect(michael.getByTestId("help-sent")).toBeVisible();

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    const row = admin.getByTestId("help-row").filter({ hasText: "Michael" });
    await expect(row).toHaveCount(1);
    await row.getByRole("button", { name: "Set temporary password" }).click();
    const temp = (await admin.getByTestId("temp-password").locator("strong.font-mono").innerText()).trim();
    expect(temp).toMatch(/^[a-z]+-\d{4}$/);
    await expect(admin.getByTestId("help-row")).toHaveCount(0);

    await login(michael, "michael@wedaj.demo", temp);
    await michael.goto("/profile");
    await michael.getByTestId("change-password").locator("summary").click();
    await michael.getByLabel("Current password").fill(temp);
    await michael.getByLabel(/New password/).fill("wedaj-demo-2026");
    await michael.getByRole("button", { name: "Change password" }).click();
    await expect(michael.getByText("Password changed.")).toBeVisible();
    await michael.getByTestId("logout").click();
    await login(michael, "michael@wedaj.demo", "wedaj-demo-2026");
  });

  test("signing up from a profile brings you back to that profile", async ({ browser, baseURL }) => {
    const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
    const person = await newPage(browser, baseURL!);
    await person.goto(`/companions/${hanna.id}`);
    const preview = person.getByTestId("booking-stepper");
    await preview.getByTestId("step-next").click();
    await preview.locator('[data-testid="day-options"] button').first().click();
    await preview.locator('[data-testid="time-options"] button').first().click();
    await preview.getByTestId("step-next").click();
    await expect(preview.getByTestId("booking-preview-summary")).toBeVisible();
    await preview.getByTestId("booking-preview-continue").click();
    await expect(person).toHaveURL(/\/signup\?next=/);
    await person.getByLabel("First name").fill("Abeba");
    await person.getByLabel(/phone number/i).fill("bad number");
    await person.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await person.getByRole("button", { name: "Continue" }).click();
    // The browser stops a wrong number before it is sent; nothing typed is lost.
    await expect(person).toHaveURL(/\/signup/);
    await expect(person.getByLabel("First name")).toHaveValue("Abeba");
    await person.getByLabel(/phone number/i).fill(`0975 ${String(Math.floor(Math.random() * 900000) + 100000)}`);
    await person.getByRole("button", { name: "Show" }).click();
    await expect(person.getByLabel(/^password/i)).toHaveAttribute("type", "text");
    await person.getByRole("button", { name: "Continue" }).click();
    const code = (await person.getByTestId("demo-code").innerText()).match(/\d{6}/)?.[0];
    if (code) {
      await person.getByLabel(/6-digit code/i).fill(code);
      await person.getByRole("button", { name: "Continue" }).click();
    }
    await expect(person).toHaveURL(new RegExp(`/companions/${hanna.id}\\?booking=1`)); // chosen activity and time return with the visitor
    await expect(person.getByTestId("step-label")).toContainText("3 / 3");
    await expect(person.getByTestId("flash")).toContainText("Welcome to Wedaj");
    await person.goto(`/verify?next=${encodeURIComponent(`/companions/${hanna.id}`)}`);
    const photo = await cameraPhoto();
    await person.getByTestId("id-photo").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: photo });
    await person.getByTestId("selfie-photo").setInputFiles({ name: "b.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(person.getByText("Done. Tap to change.")).toHaveCount(2);
    await person.getByRole("radio", { name: "Woman" }).check();
    await fillIdDetails(person);
    await person.getByRole("button", { name: "Send for checking" }).click();
    await person.getByRole("link", { name: "Back to the profile" }).click();
    await expect(person).toHaveURL(new RegExp(`/companions/${hanna.id}`));
  });

  test("21 activities: browse by activity, and an activity nobody offers yet still shows people", async ({ browser, baseURL }) => {
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto("/");
    await expect(visitor.getByTestId("home-groups").locator("a[data-testid^=quick-]")).toHaveCount(5);
    await visitor.getByTestId("home-groups").getByRole("link", { name: "More" }).click();
    await expect(visitor.locator("a[data-testid^=exp-]")).toHaveCount(21);
    await visitor.getByTestId("exp-MUSEUM").click();
    await expect(visitor.getByTestId("companion-Selam")).toBeVisible();
    await expect(visitor.getByTestId("result-count")).toContainText("1");
    await visitor.goto("/companions?category=STUDY");
    await expect(visitor.getByTestId("no-results")).toBeVisible();
    await expect(visitor.getByTestId("suggestions").locator("[data-testid^=companion-]").first()).toBeVisible();
  });

  test("everything new is in Amharic too", async ({ browser, baseURL }) => {
    const page = await newPage(browser, baseURL!);
    // Switching language keeps you on the page you were on.
    await page.goto("/companions?category=GUIDE");
    await page.getByRole("button", { name: "አማርኛ" }).click();
    await expect(page.getByRole("searchbox").first()).toHaveAttribute("placeholder", /ሰዎችን/);
    await expect(page).toHaveURL(/\/companions\?category=GUIDE/);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "በአዲስ አበባ ወዳጅዎን ያግኙ" })).toBeVisible();
    await expect(page.getByTestId("home-groups")).toContainText("ቡና");
    for (const path of ["/signup", "/signup?as=companion", "/companions", "/forgot", "/login"]) {
      await page.goto(path);
      const text = await page.locator("main").innerText();
      expect(text, path).not.toMatch(/\b(su|vf|cf|pf|pp|search|steps|fp|ck|ps|sort)\.[a-z]+/i); // no raw keys
    }
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "ወዳጅን ይቀላቀሉ" })).toBeVisible();
    await page.goto("/signup?as=companion");
    await expect(page.getByTestId("signup-steps")).toContainText("ደረጃ 1 ከ4");
    await page.goto("/companions");
    await expect(page.getByRole("searchbox").first()).toHaveAttribute("placeholder", /ሰዎችን/);
  });
});
