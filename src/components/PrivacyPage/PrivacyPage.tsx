import type { ReactNode } from "react";
import { Link } from "react-router";
import { EMAIL, REPOSITORY } from "../../utils/contact.ts";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a className="underline" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-prose">
      <PageHeading title="Privacy">
        CVGuider has no server and no accounts. What you enter stays in this
        browser, apart from what you send to the AI provider you choose.
      </PageHeading>
      <div className="space-y-6 text-pretty text-stone-800">
        <Part title="What stays in your browser">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Your info, your CVs, the advice and your settings are saved in
              this browser's storage, on this device. Nobody else can see them,
              the people who make CVGuider included. They stay until you delete
              them, on each page or with{" "}
              <Link className="underline" to="/settings">
                Reset everything
              </Link>
              , or clear the site's data in your browser.
            </li>
            <li>
              Your AI key lasts until you close the browser, unless you tick
              "Remember my key on this device".
            </li>
            <li>
              A backup file has everything but the key, as plain text. Keep it
              where you'd keep your CV.
            </li>
            <li>
              A file you add or import is read in the browser. Only its text is
              kept, and the file doesn't leave your device.
            </li>
            <li>
              There are no cookies, no analytics, no ads and nothing loaded from
              other sites.
            </li>
          </ul>
        </Part>
        <Part title="What goes to the AI provider">
          <p>
            Only when you ask the AI for something: your browser sends it
            straight to Groq or to Google, with your key. It doesn't pass
            through us.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Your info, without your name, contact details and photo, and the
              advice you have on.
            </li>
            <li>
              What a CV is for: the role, the job ad and your own instructions.
            </li>
            <li>
              To change part of a CV, that part and what you asked for. To read
              an article or a note, its text.
            </li>
            <li>
              To import a CV, its text with the contact details the app
              recognizes taken out. You see the exact text before it's sent.
            </li>
            <li>To test a key, a short question with none of your info.</li>
          </ul>
          <p>
            The app points out email addresses and phone numbers in what you
            type or add, so you can take them out. It goes by how they look, so
            it can miss some: don't put anything in a job ad, a note or a
            description that you wouldn't want the provider to have.
          </p>
          <p>What the providers do with it, by their own terms:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Groq doesn't keep what you send by default, though it may log
              requests for up to 30 days to fix problems or look into abuse. See{" "}
              <ExternalLink href="https://console.groq.com/docs/your-data">
                Groq's page on your data
              </ExternalLink>
              .
            </li>
            <li>
              On Google's free plan, Google uses what you send to improve its
              products, people may read it, and its terms ask you not to send
              personal information. See the{" "}
              <ExternalLink href="https://ai.google.dev/gemini-api/terms">
                Gemini API terms
              </ExternalLink>
              .
            </li>
          </ul>
        </Part>
        <Part title="What the host sees">
          <p>
            Netlify serves the site's files. Like any host, it logs each request
            for one, with the IP address and the browser, and keeps those logs
            for 30 days, then archived for up to 13 months. These requests carry
            none of your info. See{" "}
            <ExternalLink href="https://www.netlify.com/privacy/">
              Netlify's privacy policy
            </ExternalLink>
            .
          </p>
        </Part>
        <Part title="Who runs it">
          <p>
            Goran Jović makes CVGuider as an open-source project. Write to{" "}
            <a className="underline" href={`mailto:${EMAIL}`}>
              {EMAIL}
            </a>{" "}
            or{" "}
            <ExternalLink href={`${REPOSITORY}/issues/new/choose`}>
              open an issue
            </ExternalLink>
            . The <ExternalLink href={REPOSITORY}>source code</ExternalLink> is
            public, so you can check all of this, or run a copy of your own.
          </p>
          <p className="text-sm text-stone-600">
            The providers' and Netlify's terms were last read on 22 December
            2026.
          </p>
        </Part>
      </div>
    </div>
  );
}
