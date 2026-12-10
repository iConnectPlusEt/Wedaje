import { rmSync } from "node:fs";

// The browser suite rebuilds only its disposable SQLite database before each run.
for (const file of ["prisma/e2e.db", "prisma/e2e.db-journal"]) {
  rmSync(file, { force: true });
}
