import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Live queries power the booking chat (src/lib/realtime.ts).
  preview: {
    realtime: true,
  },
  auth: false,
  // AI moderation of chat messages (src/lib/ai-moderation.ts).
  aiGateway: true,
  functions: {
    // Missed safety check-in alerts (functions/sweep.ts).
    sweep: { name: "Safety check-in sweep", source: "./functions/sweep.ts" },
  },
  triggers: {
    // Neon calls the function every minute.
    "safety-sweep": { type: "schedule", function: "sweep", cron: "* * * * *", functionPath: "/cron" },
  },
  buckets: {
    // Private bucket for ID photos and selfies (src/lib/adapters/id-check.ts).
    assets: { access: "private" },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
