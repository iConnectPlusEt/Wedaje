import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { cameraPhoto, login, newPage } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

test.describe.serial("Rich profiles and finding people (phone-sized)", () => {
  test("a companion fills in a rich profile and adds gallery photos; contact details are refused", async ({ browser, baseURL }) => {
    const hanna = await newPage(browser, baseURL!);
    await login(hanna, "0911000001");
    await hanna.getByTestId("tab-profile").click();
    await expect(hanna.getByTestId("profile-strength")).toContainText("Profile strength");

    const form = hanna.getByTestId("companion-edit");
    await form.getByLabel("About you", { exact: true }).fill("Call me on 0911 223 344 for tours!");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(hanna.getByText(/remove the phone number/)).toBeVisible();

    await form.getByLabel("About you", { exact: true }).fill("Tourism graduate who loves Piassa's old cafés, museums and the stories behind them. I explain coffee ceremonies and help with Amharic phrases.");
    await form.getByLabel("Headline (shown on your card)").fill("Piassa history lover and coffee guide");
    await form.getByLabel("Year born").fill("1998");
    await form.getByLabel("Work or study").fill("Tourism graduate");
    await form.getByLabel("Favourite spots, up to 5").fill("Tomoca, National Museum, Entoto Park");
    await form.getByLabel("A perfect meet-up with me").fill("A slow coffee ceremony in Piassa, then the National Museum to meet Lucy.");
    await form.getByRole("checkbox", { name: "Happy to take your photos" }).check();
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(hanna.getByText("Saved.")).toBeVisible();

    const photo = await cameraPhoto();
    for (const n of [1, 2]) {
      await hanna.getByTestId("gallery-photo").setInputFiles({ name: `IMG_${n}.jpg`, mimeType: "image/jpeg", buffer: photo });
      await expect(hanna.getByText("Done. Tap to change.").first()).toBeVisible();
      await hanna.getByRole("button", { name: "Upload photo" }).click();
      await expect(hanna.getByText(/Photo uploaded/)).toBeVisible();
    }
    // The owner sees both, marked as being checked; the safety team keeps them.
    await expect(hanna.getByTestId("gallery-manager").locator("img")).toHaveCount(2);
    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin#gallery");
    for (let i = 0; i < 2; i++) {
      await admin.getByTestId("gallery-row").filter({ hasText: "Hanna" }).first().getByRole("button", { name: "Keep" }).click();
    }
    await expect(admin.getByTestId("gallery-row").filter({ hasText: "Hanna" })).toHaveCount(0);
  });

  test("visitors and members see the rich profile", async ({ browser, baseURL }) => {
    const hannaId = (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto(`/companions/${hannaId}`);
    expect(await visitor.getByTestId("photo-strip").locator("img").count()).toBeGreaterThanOrEqual(2);
    await expect(visitor.getByTestId("headline")).toHaveText("Piassa history lover and coffee guide");
    await expect(visitor.getByRole("heading", { level: 1 })).toContainText(`Hanna, ${new Date().getFullYear() - 1998}`);
    await expect(visitor.getByTestId("what-we-can-do")).toBeVisible();
    await expect(visitor.getByTestId("profile-lock")).toBeVisible();

    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${hannaId}`);
    await expect(sara.getByTestId("trust-stats")).toContainText("Member since");
    await expect(sara.getByTestId("ideal-meetup")).toContainText("meet Lucy");
    await expect(sara.getByTestId("favorite-spots")).toContainText("Entoto Park");
    await expect(sara.getByTestId("good-to-know")).toContainText("Happy to take your photos");
    await expect(sara.getByTestId("free-times")).toContainText("Monday");
    await expect(sara.getByTestId("booking-stepper")).toBeVisible();
    expect(await sara.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("people find companions by words, activity, age and price", async ({ browser, baseURL }) => {
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto("/");
    await visitor.getByTestId("home-search").getByRole("searchbox").fill("museum");
    await visitor.getByTestId("home-search").getByRole("button", { name: "Search" }).click();
    await expect(visitor.getByTestId("companion-Hanna")).toBeVisible();
    await expect(visitor.getByTestId("companion-Abel")).toHaveCount(0);
    await expect(visitor.getByTestId("companion-Hanna").getByTestId("card-headline")).toHaveText("Piassa history lover and coffee guide");

    await visitor.goto("/companions?q=football");
    await expect(visitor.getByTestId("companion-Abel")).toBeVisible();
    await expect(visitor.getByTestId("companion-Hanna")).toHaveCount(0);

    await visitor.goto("/companions");
    await visitor.getByTestId("chip-GUIDE").click();
    await expect(visitor).toHaveURL(/category=GUIDE/);
    await expect(visitor.getByTestId("companion-Hanna")).toBeVisible();

    await visitor.goto("/companions?age=18-25");
    await expect(visitor.getByTestId("no-results")).toBeVisible(); // nobody aged 18-25; suggestions are shown instead
    await visitor.goto("/companions?q=xyzzy");
    await expect(visitor.getByTestId("no-results")).toBeVisible();

    await visitor.goto("/companions?sort=price");
    const prices = (await visitor.getByTestId("card-price").allInnerTexts()).map((p) => Number(p.split(" ")[0].replace(/,/g, "")));
    expect(prices.length).toBeGreaterThan(2);
    expect(prices).toEqual([...prices].sort((x, y) => x - y));
  });
});
