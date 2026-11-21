import { expect, test } from "@playwright/test";
import { PASSWORD, cameraPhoto, login, newPage } from "./helpers";

test("a companion account opening /admin is told to switch, and can log in as admin from there", async ({ browser, baseURL }) => {
  const p = await newPage(browser, baseURL!);
  await login(p, "0911000001");
  await p.goto("/admin");
  await expect(p.getByTestId("not-admin")).toContainText("isn't the safety-team (admin) account");
  await expect(p.getByTestId("not-admin")).toContainText("Hanna");
  await p.getByRole("button", { name: "Log out and log in as admin" }).click();
  await expect(p).toHaveURL(/\/login\?next=%2Fadmin/);
  await p.getByLabel(/phone number or email/i).fill("admin@wedaj.demo");
  await p.getByLabel(/^password/i).fill(PASSWORD);
  await p.locator("form").getByRole("button", { name: "Log in" }).click();
  await expect(p).toHaveURL(/\/admin$/);
  await expect(p.getByRole("heading", { name: "Safety team dashboard" })).toBeVisible();
});

test("a companion without an approved main photo shows their first extra photo on the home card", async ({ browser, baseURL }) => {
  const kidus = await newPage(browser, baseURL!);
  await login(kidus, "0911000006");
  await kidus.goto("/profile");
  await kidus.getByTestId("gallery-photo").setInputFiles({ name: "k.jpg", mimeType: "image/jpeg", buffer: await cameraPhoto() });
  await expect(kidus.getByText("Done. Tap to change.")).toBeVisible();
  await kidus.getByRole("button", { name: "Upload photo" }).click();
  await expect(kidus.getByText(/Photo added/)).toBeVisible();
  // Waits for the safety team first.
  const admin = await newPage(browser, baseURL!);
  await login(admin, "admin@wedaj.demo");
  await admin.goto("/admin#gallery");
  await admin.getByTestId("gallery-row").filter({ hasText: "Kidus" }).getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText("Photo approved.")).toBeVisible();

  const visitor = await newPage(browser, baseURL!);
  await visitor.goto("/");
  const img = visitor.getByTestId("home-companions").getByTestId("companion-Kidus").getByTestId("avatar-photo");
  await expect(img).toHaveAttribute("src", /\/api\/gallery\//);
  const res = await visitor.request.get((await img.getAttribute("src"))!);
  expect(res.status()).toBe(200);
});

test("a companion listed in ADMIN_ACCOUNTS opens the safety-team page and still appears as a companion", async ({ browser, baseURL }) => {
  const yonas = await newPage(browser, baseURL!);
  await login(yonas, "0911000004");
  await yonas.goto("/admin");
  await expect(yonas.getByRole("heading", { name: "Safety team dashboard" })).toBeVisible();
  await expect(yonas.getByTestId("not-admin")).toHaveCount(0);
  await yonas.goto("/profile");
  await expect(yonas.getByRole("link", { name: /Safety team \(admin\)/ })).toBeVisible();

  const visitor = await newPage(browser, baseURL!);
  await visitor.goto("/companions");
  await expect(visitor.getByTestId("companion-Yonas")).toBeVisible();
});
