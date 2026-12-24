import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Unit and route-handler tests. src/proxy.test.ts uses node:test and has its own script.
    include: ["src/lib/**/*.test.ts", "src/app/**/*.test.ts", "src/components/**/*.test.tsx"],
    environment: "node",
  },
});
