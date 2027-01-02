import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";
import { ALIAS } from "./vite.config.js";

const DOM_TEST_GLOBS = [
  "src/ui/**/*.test.{js,ts}",
  "src/media/**/*.test.{js,ts}",
  "src/utils/{dom,html,ingestion,text}.test.{js,ts}",
  "src/engine/transport.test.js",
  "src/main.test.js",
];

// Keep synced with ignores.master.json via `pnpm run agent:sync:ignores`.
const BASE_EXCLUDE_CONFIG = {
  // @agent:ignore-start
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.git/**",
      "**/scratch/**",
      "**/archive/**"
    ],
    // @agent:ignore-end
};

const SHARED_TEST = {
  globals: true,
  setupFiles: [".agents/skills/simulation/scripts/test-setup.js"],
  teardownTimeout: 4000,
  pool: "forks",
};

export default defineConfig({
  plugins: [svelte()],
  resolve: { conditions: ["browser"], alias: ALIAS },
  test: {
    projects: [
      {
        extends: true,
        test: {
          ...SHARED_TEST,
          name: "dom",
          environment: "jsdom",
          include: DOM_TEST_GLOBS,
          exclude: BASE_EXCLUDE_CONFIG.exclude,
        },
      },
      {
        extends: true,
        test: {
          ...SHARED_TEST,
          name: "node",
          environment: "node",
          include: ["src/**/*.test.{js,ts}", ".agents/skills/*/scripts/**/*.test.{js,ts}", "tests/**/*.test.{js,ts}"],
          exclude: [...BASE_EXCLUDE_CONFIG.exclude, ...DOM_TEST_GLOBS],
        },
      },
    ],
  },
});
