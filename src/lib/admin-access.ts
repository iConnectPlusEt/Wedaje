// Who gets the safety-team (admin) pages. Pure functions, unit tested.

/** "09XXXXXXXX" for an Ethiopian mobile in any common format (spaces, dashes, +251), otherwise null. */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  const m = /^(?:\+?251|0)([79]\d{8})$/.exec(digits);
  return m ? `0${m[1]}` : null;
}

/** Accounts listed in ADMIN_ACCOUNTS (emails or phones, comma-separated) get the safety-team pages too. */
export function adminAccounts(env = process.env.ADMIN_ACCOUNTS): Set<string> {
  return new Set((env ?? "").split(",").map((x) => x.trim()).filter(Boolean).map((x) => (x.includes("@") ? x.toLowerCase() : normalizePhone(x) ?? x)));
}

/** Safety-team access: the claimed admin account, or an account listed in ADMIN_ACCOUNTS (it keeps its own role). */
export function isAdmin(user: { role: string; email?: string | null; phone?: string | null } | null | undefined, env = process.env.ADMIN_ACCOUNTS): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  const list = adminAccounts(env);
  return (!!user.email && list.has(user.email.toLowerCase())) || (!!user.phone && list.has(user.phone));
}

