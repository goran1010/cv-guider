import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        extends: "./vite.config.ts",
        test: {
          name: "app",
          include: ["__tests__/unit/**/*.test.{ts,tsx}"],
          exclude: ["__tests__/unit/core/**", "__tests__/unit/scripts/**"],
          environment: "jsdom",
          setupFiles: ["./__tests__/setup/setup.ts"],
        },
      },
      {
        test: {
          name: "core",
          include: ["__tests__/unit/core/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "scripts",
          include: ["__tests__/unit/scripts/**/*.test.ts"],
        },
      },
    ],
  },
});
