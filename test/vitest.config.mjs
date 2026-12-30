import { defineConfig } from "vitest/config";

// the matches mostly wait for their clocks, so more of them can run at once than there are processors
export default defineConfig({ test: { maxWorkers: 6, testTimeout: 30_000, hookTimeout: 60_000, include: ["*.test.mjs"] } });
