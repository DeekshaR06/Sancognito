import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["b/**/*.test.ts", "c/**/*.test.ts"], testTimeout: 30000 } });
