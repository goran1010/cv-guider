import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { defineConfig } from "vite";

interface HeaderRule {
  for: string;
  values: Record<string, string>;
}

function isHeaderRule(value: unknown): value is HeaderRule {
  if (typeof value !== "object" || value === null) return false;
  if (!("for" in value) || !("values" in value)) return false;
  const { values } = value;
  return (
    typeof value.for === "string" &&
    typeof values === "object" &&
    values !== null &&
    Object.values(values).every((header) => typeof header === "string")
  );
}

// the headers Netlify sends for every path, so the preview runs under the production CSP
function productionHeaders(): Record<string, string> {
  const config = parse(
    readFileSync(new URL("netlify.toml", import.meta.url), "utf8"),
  );
  const rules: unknown = config["headers"];
  if (!Array.isArray(rules) || !rules.every(isHeaderRule)) {
    throw new Error("netlify.toml: expected [[headers]] with for and values");
  }
  return Object.fromEntries(
    rules
      .filter((rule) => rule.for === "/*")
      .flatMap((rule) => Object.entries(rule.values)),
  );
}

export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  build: {
    rolldownOptions: {
      output: {
        // pdfjs's worker is an .mjs file, which some hosts don't serve as a script
        assetFileNames: ({ names }) =>
          names.some((name) => name.endsWith(".mjs"))
            ? "assets/[name]-[hash].js"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
  // .env holds the keys of the scripts, and the app has no use for any of it
  envDir: false,
  // not the saved web pages that can lie in gitignored folders
  optimizeDeps: {
    entries: "index.html",
  },
  preview: {
    headers: productionHeaders(),
  },
});
