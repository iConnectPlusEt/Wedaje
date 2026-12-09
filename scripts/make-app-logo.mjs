import sharp from "sharp";
// The Wedaj mark (two friends, one smile) on transparent, padded for icon/splash composition.
const S = 9.6, tx = 205, ty = 171; // scale 64-grid mark to ~60% of 1024, centered
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <g transform="translate(${tx} ${ty}) scale(${S})">
    <circle cx="23" cy="24" r="7" fill="#f7d21a"/>
    <circle cx="41" cy="24" r="7" fill="#fefcf8"/>
    <path d="M16 38 Q32 54 48 38" fill="none" stroke="#fefcf8" stroke-width="7" stroke-linecap="round"/>
  </g>
</svg>`;
const buf = Buffer.from(svg);
await sharp(buf).png().toFile("assets/logo.png");
await sharp(buf).png().toFile("assets/logo-dark.png");
console.log("wrote assets/logo.png and assets/logo-dark.png");
