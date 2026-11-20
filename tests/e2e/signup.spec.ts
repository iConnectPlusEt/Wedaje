import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { cameraPhoto, login, newPage } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

const phone = `0978${String(Math.floor(Math.random() * 900000) + 100000)}`;

test("a customer signs up in 3 short steps with phone photos and can book once approved", async ({ browser, baseURL }) => {
  const photo = await cameraPhoto();
  const person = await newPage(browser, baseURL!);
  await person.goto("/");
  await expect(person.getByText(/Book a verified local/)).toBeVisible();
  await person.getByRole("link", { name: "Sign up free" }).click();
  await expect(person.getByTestId("signup-steps")).toContainText("Step 1 of 3");
  await person.getByLabel("First name").fill("Liya");
  await person.getByLabel(/phone number/i).fill(phone);
  await person.getByLabel(/^password/i).fill("wedaj-demo-2026");
  await person.getByRole("button", { name: "Continue" }).click();
  const code = (await person.getByTestId("demo-code").innerText()).match(/\d{6}/)![0];
  await person.getByLabel(/6-digit code/i).fill(code);
  await person.getByRole("button", { name: "Continue" }).click();

  await expect(person).toHaveURL(/verify/);
  await expect(person.getByTestId("signup-steps")).toContainText("Step 2 of 3");
  await person.getByTestId("id-photo").setInputFiles({ name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: photo });
  await person.getByTestId("selfie-photo").setInputFiles({ name: "IMG_2.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(person.getByText("Done. Tap to change.")).toHaveCount(2);
  await person.getByRole("radio", { name: "Woman" }).check();
  await person.getByRole("button", { name: "Send for checking" }).click();
  await expect(person.getByTestId("verify-pending")).toContainText("We're checking your ID");
  await expect(person.getByTestId("signup-steps")).toContainText("Step 3 of 3");

  await person.goto("/dashboard");
  await expect(person.getByTestId("account-checklist")).toContainText("ID being checked");

  const admin = await newPage(browser, baseURL!);
  await login(admin, "admin@wedaj.demo");
  await admin.goto("/admin");
  await admin.getByTestId("verification-row").filter({ hasText: "Liya" }).getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByTestId("verification-row").filter({ hasText: "Liya" })).toHaveCount(0);

  await person.goto("/dashboard");
  await expect(person.getByTestId("account-checklist")).toContainText("ID verified");
  await person.goto("/");
  await person.getByTestId("home-companions").getByTestId("companion-Hanna").click();
  await expect(person.getByTestId("booking-stepper")).toBeVisible();
  expect((await db.user.findFirstOrThrow({ where: { phone } })).gender).toBe("FEMALE");
});
