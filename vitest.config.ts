import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/stubs/empty.ts"),
    "@config": path.resolve(__dirname, "tests/fixtures/test.config.ts") } },
  test: { environment: "node", fileParallelism: false, setupFiles: ["tests/setup.ts"], testTimeout: 30000 },
});
