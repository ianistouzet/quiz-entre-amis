import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export const shared = {
  resolve: {
    alias: {
      "@": src,
      // `server-only` throws outside Next's server bundle; tests run in plain Node.
      "server-only": fileURLToPath(new URL("./tests/empty.ts", import.meta.url)),
    },
  },
};

export default defineConfig({
  ...shared,
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    exclude: ["**/*.db.test.ts", "tests/e2e/**", "node_modules/**"],
  },
});
