import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import { cameraPhoto, fillIdDetails, login, newPage } from "./helpers";

// The 21 Nov audit: trust before growth.
test.describe("trust fixes", () => {
  test("a spoofed ?error= or ?notice= link shows nothing", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/login?error=Your%20account%20is%20suspended.%20Pay%20500%20ETB%20to%200911000000");
    await expect(p.getByText(/Pay 500 ETB/)).toHaveCount(0);
    await expect(p.getByTestId("flash")).toHaveCount(0);
    await login(p, "sara@wedaj.demo");
    await p.goto("/profile?notice=You%20won%20a%20prize");
    await expect(p.getByText(/won a prize/)).toHaveCount(0);
  });

  test("the footer links the legal pages, which all open", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/");
    const footer = p.getByTestId("footer");
    for (const [name, path, heading] of [["Terms", "/terms", /terms/i], ["About", "/about", /about|wedaj/i], ["Contact", "/contact", /contact/i], ["Privacy", "/privacy", /privacy/i], ["Safety", "/safety", /safety/i]] as const) {
      await expect(footer.getByRole("link", { name, exact: true })).toHaveAttribute("href", path);
      await p.goto(path);
      await expect(p.getByRole("heading", { level: 1 })).toContainText(heading);
    }
    await p.goto("/contact");
    await expect(p.getByTestId("contact-card")).toContainText("0953405253");
    await p.goto("/safety");
    await expect(p.getByText(/Safe Venue|code phrase|daylight/i)).toHaveCount(0);
    await p.goto("/this-page-does-not-exist");
    await expect(p.getByTestId("not-found")).toBeVisible();
  });

  test("an under-18 date of birth is refused on the ID check", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/signup");
    await p.getByLabel("First name").fill("Teen");
    await p.getByLabel(/phone number/i).fill(`0977${String(Math.floor(Math.random() * 900000) + 100000)}`);
    await p.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await p.getByRole("button", { name: "Continue" }).click();
    const code = (await p.getByTestId("demo-code").innerText()).match(/\d{6}/)?.[0];
    if (code) {
      await p.getByLabel(/6-digit code/i).fill(code);
      await p.getByRole("button", { name: "Continue" }).click();
    }
    await expect(p.getByTestId("flash")).toContainText("Welcome to Wedaj");
    await p.goto("/verify");
    const photo = await cameraPhoto();
    await p.getByTestId("id-photo").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: photo });
    await p.getByTestId("selfie-photo").setInputFiles({ name: "b.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(p.getByText("Done. Tap to change.")).toHaveCount(2);
    await p.getByRole("radio", { name: "Woman" }).check();
    const d = new Date(Date.now() - 17 * 365.25 * 86400000);
    // The date field's max blocks it in the browser; lift it to prove the server refuses it too.
    await p.locator("#birthDate").evaluate((el) => el.removeAttribute("max"));
    await fillIdDetails(p, d.toISOString().slice(0, 10));
    await p.getByRole("button", { name: "Send for checking" }).click();
    await expect(p.getByTestId("flash")).toContainText(/18/);
    await expect(p.getByTestId("verify-pending")).toHaveCount(0);
  });

  test("an ID-approved local friend with a mashed bio is still listed, with a tip to improve it", async ({ browser, baseURL }) => {
    const abel = await db.user.findFirstOrThrow({ where: { name: "Abel", role: "COMPANION" }, include: { profile: true } });
    const oldBio = abel.profile!.bio;
    await db.companionProfile.update({ where: { userId: abel.id }, data: { bio: "asdfghjkl qwerty zxcvbnm asdf jkl hello hi ok fine yes no maybe" } });
    try {
      const visitor = await newPage(browser, baseURL!);
      await visitor.goto("/companions");
      await expect(visitor.getByTestId("companion-Hanna")).toBeVisible();
      await expect(visitor.getByTestId("companion-Abel")).toBeVisible();
      const p = await newPage(browser, baseURL!);
      await login(p, abel.phone ?? abel.email!);
      await p.goto("/dashboard");
      await expect(p.getByTestId("profile-status")).toHaveAttribute("data-status", "LIVE");
      await expect(p.getByTestId("profile-missing")).toContainText("About me");
    } finally {
      await db.companionProfile.update({ where: { userId: abel.id }, data: { bio: oldBio } });
    }
  });

  test("a concierge request reaches the safety team", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/request?activity=MUSEUM");
    const form = p.getByTestId("concierge-form");
    await form.getByLabel("When").fill("Sunday morning");
    await form.getByLabel("First name").fill("Tsion");
    await form.getByLabel(/phone number/i).fill("0912 345 678");
    await form.getByRole("button", { name: "Send my request" }).click();
    await expect(p.getByTestId("flash")).toContainText("Thanks");
    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin#concierge");
    const row = admin.getByTestId("concierge-row").filter({ hasText: "Tsion" });
    await expect(row).toContainText("Sunday morning");
    await row.getByRole("button", { name: "Handled" }).click();
    await expect(admin.getByTestId("concierge-row").filter({ hasText: "Tsion" })).toHaveCount(0);
  });

  test("risky words in chat ask 'Are you sure?' first", async ({ browser, baseURL }) => {
    const meronId = (await db.user.findFirstOrThrow({ where: { name: "Meron", role: "COMPANION" } })).id;
    const p = await newPage(browser, baseURL!);
    await login(p, "michael@wedaj.demo");
    await p.goto(`/companions/${meronId}`);
    await p.getByTestId("message-btn-phone").click();
    await expect(p).toHaveURL(/\/messages\/.+/);
    await expect(p.getByTestId("chat-banner")).toContainText("Never send money before you meet");
    const before = await p.getByTestId("msg-mine").count();
    await p.getByRole("textbox", { name: "Write a message…" }).fill("Can you send money first as a deposit?");
    await p.getByRole("button", { name: "Send", exact: true }).click();
    await expect(p.getByTestId("chat-warning")).toBeVisible();
    await expect(p.getByTestId("msg-mine")).toHaveCount(before);
    await p.getByTestId("send-anyway").click();
    await expect(p.getByTestId("msg-mine")).toHaveCount(before + 1);
    const sent = await db.directMessage.findFirstOrThrow({ where: { text: { contains: "deposit" } }, orderBy: { createdAt: "desc" } });
    expect(sent.flagged).toBe(true);
  });
});
