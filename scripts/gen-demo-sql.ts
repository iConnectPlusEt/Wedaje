// Generates the demo-data migration for Netlify Database from prisma/demo-data.ts.
// Run once: npx tsx scripts/gen-demo-sql.ts > netlify/database/migrations/<timestamp>_demo_data.sql
// (Applied migrations must never be edited, so create a new migration if the demo data changes.)
import bcrypt from "bcryptjs";
import { DEMO_PASSWORD, companions, customers, venues } from "../prisma/demo-data";

const q = (v: string | null | undefined) => (v == null ? "NULL" : `'${v.replace(/'/g, "''")}'`);
const b = (v: boolean) => (v ? "true" : "false");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
const out: string[] = ["-- Demo data for the Wedaj demo. Every person and venue is fictional.", ""];

const user = (id: string, o: { role: string; name: string; gender: string; phone?: string; email?: string; trusted?: string }) =>
  out.push(
    `INSERT INTO "User" ("id","role","name","gender","phone","email","passwordHash","verificationStatus","trustedContact") VALUES (${q(id)},${q(o.role)},${q(o.name)},${q(o.gender)},${q(o.phone)},${q(o.email)},${q(hash)},'APPROVED',${q(o.trusted)});`,
    `INSERT INTO "Verification" ("id","userId","idType","status","reviewedAt","note") VALUES (${q("ver_" + id)},${q(id)},'FAYDA','APPROVED',CURRENT_TIMESTAMP,'Demo seed');`,
  );

user("usr_admin", { role: "ADMIN", name: "Safety team", gender: "UNSPECIFIED", email: "admin@wedaj.demo" });
for (const v of venues) {
  out.push(
    `INSERT INTO "Venue" ("id","name","area","address","kind","checkinCode","safeVenue","staffBriefed") VALUES (${q("ven_" + v.checkinCode.toLowerCase())},${q(v.name)},${q(v.area)},${q(v.address)},${q(v.kind)},${q(v.checkinCode)},${b(v.safeVenue ?? true)},${b(v.safeVenue ?? true)});`,
  );
}
for (const c of companions) {
  const id = "usr_" + slug(c.name);
  user(id, { role: "COMPANION", name: c.name, gender: c.gender, phone: c.phone, trusted: "0933000000" });
  out.push(
    `INSERT INTO "CompanionProfile" ("id","userId","bio","categories","languages","areas","hourlyRate","womenOnly","avatarHue") VALUES (${q("prof_" + id)},${q(id)},${q(c.bio)},${q(c.categories)},${q(c.languages)},${q(c.areas)},${c.hourlyRate},${b(c.womenOnly)},${c.hue});`,
  );
}
for (const c of customers) {
  user("usr_" + slug(c.name), { role: "CUSTOMER", name: c.name, gender: c.gender, email: c.email, trusted: c.trustedContact });
}
console.log(out.join("\n"));
