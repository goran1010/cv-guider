import type { AiProvider } from "@cv-guider/core";
import type { ReactNode } from "react";

interface Guide {
  title: string;
  // list items
  steps: ReactNode;
  dataUse: ReactNode;
}

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      className="text-accent-800 underline"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      {children}
    </a>
  );
}

// checked against the providers' own pages on 2026-12-19
const GUIDES: Record<AiProvider, Guide> = {
  groq: {
    title: "Get a free key from Groq",
    steps: (
      <>
        <li>
          Open{" "}
          <ExternalLink href="https://console.groq.com/keys">
            Groq's API keys page
          </ExternalLink>{" "}
          and log in with Google, GitHub or your email.
        </li>
        <li>Create an API key. Any name will do, such as CVGuider.</li>
        <li>Copy the key right away, as Groq may not show it again.</li>
        <li>Paste it below.</li>
      </>
    ),
    dataUse: (
      <>
        Groq doesn't keep what you send by default, though it may log requests
        for up to 30 days to fix problems or look into abuse. See{" "}
        <ExternalLink href="https://console.groq.com/docs/your-data">
          Groq's page on your data
        </ExternalLink>
        .
      </>
    ),
  },
  gemini: {
    title: "Get a free key from Google",
    steps: (
      <>
        <li>
          Open{" "}
          <ExternalLink href="https://aistudio.google.com/apikey">
            the API keys page in Google AI Studio
          </ExternalLink>{" "}
          and sign in with your Google account. Google asks you to be 18 or
          over.
        </li>
        <li>
          If you're new there, a key may already be waiting. If not, choose
          "Create API key".
        </li>
        <li>
          Copy the key and paste it below. A new key can take a minute to start
          working.
        </li>
      </>
    ),
    dataUse: (
      <>
        On the free plan Google uses what you send to improve its products,
        people may read it, and its terms ask you not to send personal
        information. If you're in the EU, the rest of the EEA, Switzerland or
        the UK, Google says it doesn't use it to improve its products. See the{" "}
        <ExternalLink href="https://ai.google.dev/gemini-api/terms">
          Gemini API terms
        </ExternalLink>
        .
      </>
    ),
  },
};

export function KeyGuide({ provider }: { provider: AiProvider }) {
  const { title, steps, dataUse } = GUIDES[provider];
  return (
    <div className="space-y-4 rounded-md bg-stone-50 p-4 text-sm">
      <div className="space-y-1">
        <h3 className="font-medium text-stone-900">{title}</h3>
        <ol className="list-decimal space-y-1 pl-5">{steps}</ol>
      </div>
      <div className="space-y-1">
        <h3 className="font-medium text-stone-900">What the AI gets</h3>
        <p>
          Your jobs, education, projects and skills, your CV's preferences and
          the guidance you use. Your name, contact details and photo are left
          out.
        </p>
        <p>{dataUse}</p>
      </div>
    </div>
  );
}
