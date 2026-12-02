import { expect, test } from "@playwright/test";
import { cameraPhoto, login, newPage } from "./helpers";

test("photo fields let people choose from the gallery, or take a photo", async ({ browser, baseURL }) => {
  const p = await newPage(browser, baseURL!);
  await login(p, "sara@wedaj.demo");
  await p.goto("/profile");
  const field = p.getByTestId("basic-photo");
  // `capture` forces the camera on phones; the main field must not have it, so Gallery and Files are offered.
  expect(await field.getAttribute("capture")).toBeNull();
  await expect(p.getByTestId("basic-photo-gallery")).toContainText("Choose from gallery");
  await expect(p.getByTestId("basic-photo-camera")).toContainText("Take a photo");
  const cam = p.locator("#photo-camera");
  expect(await cam.getAttribute("capture")).toBe("user");

  // A photo taken with the camera button lands in the real field (shrunk), ready to send.
  await cam.setInputFiles({ name: "IMG_cam.jpg", mimeType: "image/jpeg", buffer: await cameraPhoto() });
  await expect(p.getByText("Done. Tap to change.")).toBeVisible();
  expect(await field.evaluate((el) => (el as HTMLInputElement).files?.length)).toBe(1);
  expect(await field.evaluate((el) => (el as HTMLInputElement).files![0].size)).toBeLessThan(1_500_000);
});
