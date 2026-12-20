import type { Page } from "@playwright/test";

interface ProviderRequest {
  messages: { content: string }[];
}

// plays the provider: each of the app's AI tasks gets the reply made for it
export async function playProvider(
  page: Page,
  // the start of the task's message, with the reply to it
  replies: Record<string, (message: string) => object>,
): Promise<void> {
  await page.route(
    "https://generativelanguage.googleapis.com/**",
    async (route) => {
      const { messages } = route.request().postDataJSON() as ProviderRequest;
      const message = messages.at(-1)?.content ?? "";
      const [, reply] = Object.entries(replies).find(([start]) =>
        message.startsWith(start),
      ) ?? ["", () => ({ ok: true })];
      await route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: {
          choices: [{ message: { content: JSON.stringify(reply(message)) } }],
        },
      });
    },
  );
}
