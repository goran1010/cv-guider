import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { PROVIDERS, type Workspace } from "../../src/core/index.ts";
import { storeWith } from "./renderWithStore.tsx";
import { memoryAiSettingsStore, renderApp } from "./render.tsx";

// the button that has the AI read a new source
export const READ = "See what the AI takes from it";

export function renderGuidance({
  withKey = true,
  model = PROVIDERS.groq.defaultModel,
  workspace,
}: { withKey?: boolean; model?: string; workspace?: Workspace } = {}) {
  const aiSettingsStore = memoryAiSettingsStore();
  if (withKey) {
    aiSettingsStore.save({
      provider: "groq",
      apiKey: "gsk_test1234",
      model,
      remember: false,
    });
  }
  return renderApp({
    path: "/guidance",
    store: storeWith(workspace),
    aiSettingsStore,
  });
}

export const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }));

// what a provider sends back
export const aiReply = (content: object) =>
  new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(content) } }],
    }),
  );
