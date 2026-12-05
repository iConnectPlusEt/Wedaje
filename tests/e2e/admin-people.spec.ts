import { expect, test } from "@playwright/test";
import { PASSWORD, login, newPage } from "./helpers";

test("the admin finds a local friend on the People page, disapproves them, then approves them again", async ({ browser, baseURL }) => {
  const admin = await newPage(browser, baseURL!);
  await login(admin, "admin@wedaj.demo");
  await admin.goto("/admin");
  await admin.getByTestId("people-link").click();
  await expect(admin.getByRole("heading", { name: "People", exact: true })).toBeVisible();
  // Admin accounts are never listed.
  await expect(admin.getByTestId("person-row").filter({ hasText: "Safety team" })).toHaveCount(0);

  await admin.getByTestId("people-role").getByRole("link", { name: "Local friends" }).click();
  await expect(admin).toHaveURL(/role=COMPANION/);
  await expect(admin.getByTestId("person-row").first()).toContainText("Local friend");
  await admin.getByLabel("Search by name, phone or email").fill("abel");
  await admin.getByRole("button", { name: "Search" }).click();
  await expect(admin.getByTestId("person-row")).toHaveCount(1);
  await admin.getByTestId("person-row").click();

  await expect(admin.getByTestId("person-status")).toHaveText("Approved");
  await expect(admin.getByTestId("person-profile")).toContainText("an hour");
  await admin.getByTestId("person-decision").getByRole("button", { name: "Disapprove" }).click();
  await expect(admin.getByTestId("person-status")).toHaveText("Not approved");

  // A rejected local friend disappears from search.
  const visitor = await newPage(browser, baseURL!);
  await visitor.goto("/companions");
  await expect(visitor.getByTestId("companion-Abel")).toHaveCount(0);

  // Approving without an ID check needs the box ticked.
  await admin.getByTestId("person-decision").getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText("Tick the box to confirm")).toBeVisible();
  await expect(admin.getByTestId("person-status")).toHaveText("Not approved");
  await admin.getByLabel(/I checked who this person is/).check();
  await admin.getByTestId("person-decision").getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByTestId("person-status")).toHaveText("Approved");
  await visitor.goto("/companions");
  await expect(visitor.getByTestId("companion-Abel")).toBeVisible();

  // The status filter narrows the list.
  await admin.goto("/admin/people?status=REJECTED");
  await expect(admin.getByTestId("person-row").filter({ hasText: "Abel" })).toHaveCount(0);
});

test("a local friend can't open the People page", async ({ browser, baseURL }) => {
  const p = await newPage(browser, baseURL!);
  await login(p, "0911000001");
  await p.goto("/admin/people");
  await expect(p.getByTestId("people-admin")).toHaveCount(0);
});

test("opening People while logged out returns there after logging in", async ({ browser, baseURL }) => {
  const p = await newPage(browser, baseURL!);
  await p.goto("/admin/people");
  await expect(p).toHaveURL(/\/login\?next=%2Fadmin%2Fpeople/);
  await p.getByLabel(/phone number or email/i).fill("admin@wedaj.demo");
  await p.getByLabel(/password/i).first().fill(PASSWORD);
  await p.getByRole("button", { name: /log in/i }).first().click();
  await expect(p).toHaveURL(/\/admin\/people$/);
  await expect(p.getByTestId("people-admin")).toBeVisible();
});
