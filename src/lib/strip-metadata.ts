// Removes hidden metadata (EXIF, including GPS location, XMP, IPTC, comments) from JPEG and PNG photos before they are
// stored, even when the phone could not shrink the photo first. Pure function, unit tested. Other formats pass through.

/** JPEG: drop APP1 (EXIF/XMP), APP13 (IPTC) and COM segments; keep everything else (APP0/JFIF, ICC colour, image data). */
function stripJpeg(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 2)]; // SOI
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return buf; // not a marker where we expect one: leave the file untouched
    const marker = buf[i + 1];
    if (marker === 0xda) { out.push(buf.subarray(i)); return Buffer.concat(out); } // start of scan: copy the rest
    if (marker === 0xd9) { out.push(buf.subarray(i, i + 2)); return Buffer.concat(out); }
    if (marker >= 0xd0 && marker <= 0xd7) { out.push(buf.subarray(i, i + 2)); i += 2; continue; }
    const len = buf.readUInt16BE(i + 2);
    const end = i + 2 + len;
    if (end > buf.length) return buf;
    const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!drop) out.push(buf.subarray(i, end));
    i = end;
  }
  return buf;
}

/** PNG: drop eXIf and text chunks (tEXt, zTXt, iTXt), which can hold location or camera details. */
function stripPng(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.subarray(i + 4, i + 8).toString("latin1");
    const end = i + 12 + len;
    if (end > buf.length) return buf;
    if (!["eXIf", "tEXt", "zTXt", "iTXt"].includes(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === "IEND") break;
  }
  return Buffer.concat(out);
}

export function stripMetadata(buf: Buffer): Buffer {
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) return stripJpeg(buf);
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return stripPng(buf);
  return buf;
}
