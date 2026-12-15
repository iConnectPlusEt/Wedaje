import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Netlify's Next.js runtime emits Windows paths into its internal handler when
 * a site is built on Windows. The deployed Node runtime is Linux, where those
 * backslashes can become invalid escapes (for example, `\\2026`). Normalize
 * only the generated `/var/task` path literals after the Next.js plugin runs.
 */
export const onBuild = async ({ netlifyConfig, utils }) => {
  const functionsDir = path.resolve(netlifyConfig.build.base || ".", ".netlify/functions-internal");
  const handler = path.join(functionsDir, "___netlify-server-handler", "___netlify-server-handler.mjs");

  let source;
  try {
    source = await readFile(handler, "utf8");
  } catch {
    return;
  }

  const normalized = source.replace(/(['"])(\\var\\task\\[^'"]*)\1/g, (_match, quote, value) =>
    `${quote}${value.replace(/\\/g, "/")}${quote}`,
  );

  if (normalized !== source) {
    await writeFile(handler, normalized);
    utils.status.show({ title: "Next.js function paths", summary: "Normalized Windows paths for Netlify's Linux runtime" });
  }
};
