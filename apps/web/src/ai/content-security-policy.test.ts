import { PROVIDERS } from "@cv-guider/core";
import { parse } from "smol-toml";
import { expect, it } from "vitest";
import netlifyConfig from "../../netlify.toml?raw";

it("the production policy lets the page call the AI providers, our server and nobody else", () => {
  const { headers } = parse(netlifyConfig) as {
    headers: { values: Record<string, string> }[];
  };
  const policy = headers
    .map(({ values }) => values["Content-Security-Policy"])
    .find((value) => value !== undefined);
  const sources = /connect-src ([^;]+)/.exec(policy ?? "")?.[1]?.split(" ");

  expect(sources).toEqual([
    "'self'",
    "data:",
    ...Object.values(PROVIDERS).map(({ baseUrl }) => new URL(baseUrl).origin),
    "https://api.cv-guider.goranjovic.dev",
  ]);
});
