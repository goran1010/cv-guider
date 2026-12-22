import type { ReactNode } from "react";
import { Link } from "react-router";
import type { AiProvider } from "../../core/index.ts";

interface Guide {
  title: string;
  // list items
  steps: ReactNode;
  freePlan: ReactNode;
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

function Press({ children }: { children: string }) {
  return <strong className="font-medium text-stone-900">{children}</strong>;
}

// Checked on 2026-12-20 against the providers' own pages. Groq's don't describe the
// window that makes a key: that part is from guides of others.
const GUIDES: Record<AiProvider, Guide> = {
  groq: {
    title: "Get your free key from Groq",
    steps: (
      <>
        <li>
          Open{" "}
          <ExternalLink href="https://console.groq.com/keys">
            Groq's API keys page
          </ExternalLink>
          . It opens in a new tab, and this page waits for you here.
        </li>
        <li>
          Log in with Google, GitHub or your email. The first time, that makes
          your free account.
        </li>
        <li>
          Press <Press>Create API Key</Press>, type a name for it, such as
          CVGuider, and press <Press>Submit</Press>.
        </li>
        <li>
          Copy the key, which starts with gsk_. Groq shows it only this once. If
          you lose it, make another.
        </li>
        <li>
          Come back here, paste it into <Press>Groq key</Press> below and press{" "}
          <Press>Save and test</Press>.
        </li>
      </>
    ),
    freePlan: (
      <>
        About ten CVs a day, each with a plan. You don't need Groq's Developer
        plan: that's the paid one, and the only one that asks how you'll pay.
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
    title: "Get your free key from Google",
    steps: (
      <>
        <li>
          Open{" "}
          <ExternalLink href="https://aistudio.google.com/apikey">
            the API keys page in Google AI Studio
          </ExternalLink>
          . It opens in a new tab, and this page waits for you here.
        </li>
        <li>
          Sign in with your Google account and accept the terms. Google asks you
          to be 18 or over, and some people to confirm with their phone.
        </li>
        <li>
          If you're new there, Google has made a key for you, and it's in the
          list. If the list is empty, press <Press>Create API key</Press> and
          follow the steps.
        </li>
        <li>Copy the key from the list.</li>
        <li>
          Come back here, paste it into <Press>Gemini key</Press> below and
          press <Press>Save and test</Press>. A new key can take a minute to
          start working.
        </li>
      </>
    ),
    freePlan: (
      <>
        More CVs a day than you'll need. Leave <Press>Set up billing</Press>{" "}
        alone: that's the paid plan. If you pay for Google Cloud already, make
        the key in a project without billing, as Google charges for the others.
      </>
    ),
    dataUse: (
      <>
        On the free plan Google uses what you send to improve its products,
        people may read it, and its terms ask you not to send personal
        information. See the{" "}
        <ExternalLink href="https://ai.google.dev/gemini-api/terms">
          Gemini API terms
        </ExternalLink>
        .
      </>
    ),
  },
};

export function KeyGuide({ provider }: { provider: AiProvider }) {
  const { title, steps, freePlan, dataUse } = GUIDES[provider];
  return (
    <div className="space-y-4 rounded-md bg-stone-50 p-4 text-sm">
      <div className="space-y-1">
        <h3 className="font-medium text-stone-900">{title}</h3>
        <ol className="list-decimal space-y-1.5 pl-5">{steps}</ol>
      </div>
      <div className="space-y-1">
        <h3 className="font-medium text-stone-900">What you get for free</h3>
        <p>{freePlan}</p>
      </div>
      <div className="space-y-1">
        <h3 className="font-medium text-stone-900">What the AI gets</h3>
        <p>
          Your jobs, education, projects and skills, your CV's preferences and
          the advice you use. Your name, contact details and photo are left out.
          The{" "}
          <Link className="underline" to="/privacy">
            privacy page
          </Link>{" "}
          has the rest.
        </p>
        <p>{dataUse}</p>
      </div>
    </div>
  );
}
