import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": fromRoot("./src"),
      // "server-only" throws outside a React Server Components bundle.
      "server-only": fromRoot("./tests/support/server-only.ts"),
    },
  },
  test: { include: ["tests/{unit,integration}/**/*.test.ts"], restoreMocks: true },
});
