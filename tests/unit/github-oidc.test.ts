import { describe, expect, it } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { GITHUB_ISSUER, TICK_AUDIENCE, isGithubTickToken } from "@/lib/github-oidc";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1" };
const keys = async () => [jwk];
const NOW = Date.UTC(2026, 11, 5, 12);
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

function token(claims: Record<string, unknown> = {}, key = privateKey, kid = "k1") {
  const body = { iss: GITHUB_ISSUER, aud: TICK_AUDIENCE, repository: "iConnectPlusEt/Wedaje", ref: "refs/heads/main", exp: NOW / 1000 + 300, nbf: NOW / 1000 - 10, ...claims };
  const data = `${b64({ alg: "RS256", kid })}.${b64(body)}`;
  return `${data}.${sign("RSA-SHA256", Buffer.from(data), key).toString("base64url")}`;
}
const check = (t: string | null) => isGithubTickToken(t, { keys, now: NOW, env: {} });

describe("isGithubTickToken", () => {
  it("accepts a token from Wedaj's repository, main branch, for this job", async () => {
    expect(await check(token())).toBe(true);
    expect(await check(token({ repository: "philipos2424/wedaje" }))).toBe(true);
  });
  it("refuses other repositories, branches, audiences and issuers", async () => {
    expect(await check(token({ repository: "someone/else" }))).toBe(false);
    expect(await check(token({ ref: "refs/heads/feature" }))).toBe(false);
    expect(await check(token({ aud: "other" }))).toBe(false);
    expect(await check(token({ iss: "https://evil.example" }))).toBe(false);
  });
  it("refuses expired, unsigned, wrongly signed and garbage tokens", async () => {
    expect(await check(token({ exp: NOW / 1000 - 1 }))).toBe(false);
    expect(await check(token({}, other.privateKey))).toBe(false);
    expect(await check(token({}, privateKey, "unknown"))).toBe(false);
    const [h, p] = token().split(".");
    expect(await check(`${h}.${p}.`)).toBe(false);
    expect(await check("not-a-token")).toBe(false);
    expect(await check(null)).toBe(false);
  });
});
