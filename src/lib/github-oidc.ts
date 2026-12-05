// Lets a GitHub Actions workflow in Wedaj's own repository call the 5-minute job without any stored secret:
// the workflow asks GitHub for a signed token (OIDC) and the site checks GitHub's signature and the claims.
import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

export const GITHUB_ISSUER = "https://token.actions.githubusercontent.com";
export const TICK_AUDIENCE = "wedaj-tick";
/** The repositories allowed to run the job (it was renamed once; both names are the same repository). */
export function allowedRepos(env: Record<string, string | undefined> = process.env): string[] {
  return (env.TICK_GITHUB_REPOS || "iConnectPlusEt/Wedaje,philipos2424/wedaje").split(",").map((r) => r.trim().toLowerCase()).filter(Boolean);
}

type Jwk = JsonWebKey & { kid?: string };
type FetchKeys = () => Promise<Jwk[]>;

let cache: { at: number; keys: Jwk[] } | undefined;
const fetchGithubKeys: FetchKeys = async () => {
  if (cache && Date.now() - cache.at < 3_600_000) return cache.keys;
  const res = await fetch(`${GITHUB_ISSUER}/.well-known/jwks`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`jwks ${res.status}`);
  const keys = ((await res.json()) as { keys: Jwk[] }).keys;
  cache = { at: Date.now(), keys };
  return keys;
};

const part = (s: string) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));

/** True only for a valid, unexpired GitHub Actions token minted for this job by an allowed repository's main branch. */
export async function isGithubTickToken(token: string | null | undefined, opts: { keys?: FetchKeys; now?: number; env?: Record<string, string | undefined> } = {}): Promise<boolean> {
  try {
    if (!token) return false;
    const [h, p, sig] = token.split(".");
    if (!h || !p || !sig) return false;
    const header = part(h);
    if (header.alg !== "RS256") return false;
    const jwk = (await (opts.keys ?? fetchGithubKeys)()).find((k) => k.kid === header.kid);
    if (!jwk) return false;
    const ok = verify("RSA-SHA256", Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(sig, "base64url"));
    if (!ok) return false;
    const c = part(p);
    const now = Math.floor((opts.now ?? Date.now()) / 1000);
    const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
    return (
      c.iss === GITHUB_ISSUER &&
      aud.includes(TICK_AUDIENCE) &&
      typeof c.exp === "number" && c.exp > now &&
      (typeof c.nbf !== "number" || c.nbf <= now + 60) &&
      allowedRepos(opts.env).includes(String(c.repository).toLowerCase()) &&
      c.ref === "refs/heads/main"
    );
  } catch {
    return false;
  }
}
