import { defineConfig } from "vitest/config";
import { shared } from "./vitest.config.mjs";

// Integration tests against the local Supabase (`npm run db:start` first).
export default defineConfig({
  ...shared,
  test: {
    environment: "node",
    include: ["tests/**/*.db.test.ts"],
    setupFiles: ["tests/load-env.ts"],
    testTimeout: 15000,
    fileParallelism: false,
  },
});
