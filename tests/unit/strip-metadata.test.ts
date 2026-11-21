import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { stripMetadata } from "@/lib/strip-metadata";

describe("photos are stored without hidden metadata", () => {
  it("removes EXIF (including GPS) from a JPEG and keeps the image readable", async () => {
    const withExif = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#0f766e" } })
      .jpeg().withMetadata({ exif: { IFD0: { Make: "PhoneMaker", Model: "X1" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "9/1 0/1 0/1" } } })
      .toBuffer();
    expect(withExif.includes(Buffer.from("PhoneMaker"))).toBe(true);
    const clean = stripMetadata(withExif);
    expect(clean.includes(Buffer.from("PhoneMaker"))).toBe(false);
    expect((await sharp(clean).metadata()).exif).toBeUndefined();
    expect((await sharp(clean).metadata()).width).toBe(40);
  });
  it("removes text chunks from a PNG", async () => {
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#fff" } }).png().withMetadata({ exif: { IFD0: { Make: "PhoneMaker" } } }).toBuffer();
    const clean = stripMetadata(png);
    expect(clean.includes(Buffer.from("PhoneMaker"))).toBe(false);
    expect((await sharp(clean).metadata()).width).toBe(10);
  });
  it("leaves other files alone", () => {
    const b = Buffer.from("RIFF....WEBP");
    expect(stripMetadata(b)).toBe(b);
  });
});
