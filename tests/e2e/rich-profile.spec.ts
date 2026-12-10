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
    await form.getByLabel("About you", { exact: true }).fill("Call me on 0911 223 344 for tours of Piassa, Merkato and the museums. I know all the best cafes.");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(hanna.getByText(/remove the phone number/)).toBeVisible();

    await form.getByLabel("About you", { exact: true }).fill("Tourism graduate who loves Piassa's old cafés, museums and the stories behind them. I explain coffee ceremonies and help with Amharic phrases.");
    await form.getByLabel("Headline (shown on your card)").fill("Piassa history lover and coffee guide");
    await form.getByLabel("Date of birth (as on your ID)").fill("1998-03-14");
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
      await expect(hanna.getByText(/Photo added/)).toBeVisible();
    }
    // Extra photos wait for the safety team before anyone else sees them.
    await expect(hanna.getByTestId("gallery-manager").locator("img")).toHaveCount(2);
    await expect(hanna.getByTestId("gallery-manager").getByText("Checking")).toHaveCount(2);
    const hannaId = (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto(`/companions/${hannaId}`);
    const shownBefore = await visitor.getByTestId("photo-strip").locator("img").count(); // the main photo, if approved
    expect(shownBefore).toBeLessThanOrEqual(1);

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    for (let i = 0; i < 2; i++) {
      await admin.getByTestId("admin-gallery").getByRole("button", { name: /Approve/ }).first().click();
      await expect(admin.getByText(/Photo (approved|kept)/)).toBeVisible();
    }
  });

  test("visitors and members see the rich profile", async ({ browser, baseURL }) => {
    const hannaId = (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto(`/companions/${hannaId}`);
    expect(await visitor.getByTestId("photo-strip").locator("img").count()).toBeGreaterThanOrEqual(2);
    await expect(visitor.getByTestId("headline")).toHaveText("Piassa history lover and coffee guide");
    const now = new Date();
    const age = now.getFullYear() - 1998 - (now.getMonth() < 2 || (now.getMonth() === 2 && now.getDate() < 14) ? 1 : 0);
    await expect(visitor.getByRole("heading", { level: 1 })).toContainText(`Hanna, ${age}`);
    await expect(visitor.getByTestId("what-we-can-do")).toBeVisible();
    await expect(visitor.getByTestId("booking-stepper")).toBeVisible();

    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${hannaId}`);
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
    await visitor.getByTestId("home-search").getByRole("searchbox").press("Enter");
    await expect(visitor.getByTestId("companion-Hanna")).toBeVisible();
    await expect(visitor.getByTestId("companion-Abel")).toHaveCount(0);
    await expect(visitor.getByTestId("companion-Hanna").getByTestId("card-area")).toBeVisible();
    await expect(visitor.getByTestId("companion-Hanna").getByTestId("card-price")).toContainText("ETB"); // guests can compare rates before opening a profile

    await visitor.goto("/companions?q=football");
    await expect(visitor.getByTestId("companion-Abel")).toBeVisible();
    await expect(visitor.getByTestId("companion-Hanna")).toHaveCount(0);

    await visitor.goto("/companions?group=explore");
    await visitor.getByTestId("chip-GUIDE").click();
    await expect(visitor).toHaveURL(/category=GUIDE/);
    await expect(visitor.getByTestId("companion-Hanna")).toBeVisible();

    await visitor.goto("/companions?age=18-25");
    await expect(visitor.getByTestId("no-results")).toBeVisible(); // nobody aged 18-25; suggestions are shown instead
    await visitor.goto("/companions?q=xyzzy");
    await expect(visitor.getByTestId("no-results")).toBeVisible();

    await visitor.goto("/companions?sort=price");
    const names = (await visitor.locator("[data-testid^=companion-]").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("companion-", ""))));
    const rates = new Map((await db.user.findMany({ where: { name: { in: names } }, include: { profile: true } })).map((u) => [u.name, u.profile?.hourlyRate ?? 0]));
    const prices = names.map((n) => rates.get(n)!);
    expect(prices.length).toBeGreaterThan(2);
    expect(prices).toEqual([...prices].sort((x, y) => x - y));
  });

  test("you can browse one profile at a time instead of the grid, and the choice sticks", async ({ browser, baseURL }) => {
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto("/companions");
    await expect(visitor.locator("ul.grid [data-testid^=companion-]").first()).toBeVisible(); // grid by default

    await visitor.getByTestId("view-focus").click();
    const deck = visitor.getByTestId("focus-deck");
    await expect(deck).toBeVisible();
    await expect(deck.getByTestId("card-price")).toBeVisible(); // the big card shows price, hidden on grid tiles
    await expect(visitor.getByTestId("focus-back")).toBeDisabled();

    const counter = visitor.getByTestId("focus-counter");
    const first = await counter.innerText();
    await visitor.getByTestId("focus-next").click();
    await expect(counter).not.toHaveText(first); // advanced to the next person
    await visitor.getByTestId("focus-back").click();
    await expect(visitor.getByTestId("focus-back")).toBeDisabled(); // back at the start

    await visitor.reload();
    await expect(visitor.getByTestId("focus-deck")).toBeVisible(); // remembered
  });
});
