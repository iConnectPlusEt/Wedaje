import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { cameraPhoto, login, newPage, fillIdDetails } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

const phone = `0978${String(Math.floor(Math.random() * 900000) + 100000)}`;

test("a customer signs up in one short step, verifies with phone photos later, and can book once approved", async ({ browser, baseURL }) => {
  const photo = await cameraPhoto();
  const person = await newPage(browser, baseURL!);
  await person.goto("/");
  await expect(person.getByTestId("home-search")).toBeVisible();
  await person.goto("/signup");
  await person.getByLabel("First name").fill("Liya");
  await person.getByLabel(/phone number/i).fill(phone);
  await person.getByLabel(/^password/i).fill("wedaj-demo-2026");
  await person.getByRole("button", { name: "Continue" }).click();
  const code = (await person.getByTestId("demo-code").innerText()).match(/\d{6}/)![0];
  await person.getByLabel(/6-digit code/i).fill(code);
  await person.getByRole("button", { name: "Continue" }).click();

  await expect(person).toHaveURL(/\/preferences/); // a quick "What do you like?" first; ID is asked when they book
  await expect(person.getByTestId("flash")).toContainText("Welcome to Wedaj");
  await person.goto("/verify");
  await expect(person.getByTestId("signup-steps")).toContainText("Step 2 of 3");
  // Today's live-selfie code: 4 digits to hold on paper in the selfie. It stays the same on reload.
  const liveCode = (await person.getByTestId("live-code").innerText()).trim();
  expect(liveCode).toMatch(/^[1-9]\d{3}$/);
  await person.reload();
  await expect(person.getByTestId("live-code")).toHaveText(liveCode);
  await person.getByTestId("id-photo").setInputFiles({ name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: photo });
  await person.getByTestId("selfie-photo").setInputFiles({ name: "IMG_2.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(person.getByText("Done. Tap to change.")).toHaveCount(2);
  await person.getByRole("radio", { name: "Woman" }).check();
  await fillIdDetails(person);
  await person.getByRole("button", { name: "Send for checking" }).click();
  await expect(person.getByTestId("verify-pending")).toContainText("We're checking your ID");
  await expect(person.getByTestId("signup-steps")).toContainText("Step 3 of 3");

  await person.goto("/dashboard");
  await expect(person.getByTestId("account-checklist")).toContainText("ID being checked");

  const admin = await newPage(browser, baseURL!);
  await login(admin, "admin@wedaj.demo");
  await admin.goto("/admin");
  // The admin is told which code the selfie must show, on the main page and on the person's page.
  const row = admin.getByTestId("verification-row").filter({ hasText: "Liya" });
  await expect(row.getByTestId("live-code-check")).toContainText(`must show the code ${liveCode}`);
  const liyaId = (await db.user.findFirstOrThrow({ where: { phone } })).id;
  const onPeople = await newPage(browser, baseURL!);
  await login(onPeople, "admin@wedaj.demo");
  await onPeople.goto(`/admin/people/${liyaId}`);
  await expect(onPeople.getByTestId("live-code-check")).toContainText(liveCode);
  expect((await db.verification.findFirstOrThrow({ where: { userId: liyaId } })).liveCode).toBe(liveCode);
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByTestId("verification-row").filter({ hasText: "Liya" })).toHaveCount(0);

  await person.goto("/dashboard");
  await expect(person.getByTestId("account-checklist")).toContainText("ID verified");
  await person.goto("/");
  await person.getByTestId("home-companions").getByTestId("companion-Hanna").click();
  await expect(person.getByTestId("booking-stepper")).toBeVisible();
  expect((await db.user.findFirstOrThrow({ where: { phone } })).gender).toBe("FEMALE");
});

test("companions and customers edit their profile from the Profile tab", async ({ browser, baseURL }) => {
  const hanna = await newPage(browser, baseURL!);
  await login(hanna, "0911000001");
  await hanna.getByTestId("tab-profile").click();
  await expect(hanna.getByTestId("profile-page")).toContainText("ID verified");
  await hanna.getByLabel("About you", { exact: true }).fill("Coffee lover and Piassa history fan. Happy to show you around.");
  await hanna.getByLabel("Your price per hour (ETB)").fill("650");
  await hanna.getByRole("button", { name: "Save changes" }).click();
  await expect(hanna.getByText("Saved.")).toBeVisible();
  const saved = await db.companionProfile.findFirstOrThrow({ where: { user: { phone: "0911000001" } } });
  expect(saved.hourlyRate).toBe(650);
  expect(saved.bio).toContain("Piassa history");

  const sara = await newPage(browser, baseURL!);
  await login(sara, "sara@wedaj.demo");
  await sara.getByTestId("tab-profile").click();
  await sara.getByTestId("basic-photo").setInputFiles({ name: "IMG_9.jpg", mimeType: "image/jpeg", buffer: await cameraPhoto() });
  await expect(sara.getByText("Done. Tap to change.")).toBeVisible();
  await sara.getByLabel("First name").fill("Sara");
  await sara.getByRole("button", { name: "Save changes" }).click();
  await expect(sara.getByText(/Saved. Your new photo shows/)).toBeVisible();
  await sara.getByTestId("logout").click();
  await expect(sara.getByRole("link", { name: "Sign up", exact: true })).toBeVisible();
});
