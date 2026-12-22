# CVGuider

An open-source CV builder for people after their first developer job: self-taught, out of a course or bootcamp, or changing careers. You write down once what you've built, done and learned, then make a CV for each kind of role, by hand or with AI. You choose the advice the AI follows, and you see what it took from each source.

![A CV in CVGuider: what's on it on the left, its PDF on the right](docs/images/cv-page.png)

**Try it at <https://cv-guider.goranjovic.dev>.** No account and nothing to install: what you enter stays in your browser.

## How to start

1. Look at an example CV on the CVs page, or try one out to click around with a made-up person's info.
2. Fill in your info. If you have a CV already, import it: paste it, or drop the PDF or Word file.
3. Make a new CV and say what it's for: the role you're after, or the ad for one job.
4. Write it, by hand or with AI, then download it as a PDF, a Word file, or text for application forms.

Everything but the AI works without a key. The AI needs a Groq or Gemini key of your own, which is free, needs no payment card and takes a couple of minutes to get; the app shows you how.

## What it does

- A CV is made from your info: you pick, order and reword what's on it, and see the PDF as you type. A CV you haven't changed follows your info; on one you have, you decide what to take over.
- The AI sorts a CV you have already into your info for you to look over, plans a new CV with you and says why, writes it, and changes a part of it the way you ask. What it writes waits beside your text until you use it. It doesn't state facts: names, dates, places and links on a CV come from your info.
- The AI follows a default set of CV advice that you can read, edit, turn off or replace with your own. Add articles, notes and files (PDF, Word, text or Markdown), and see what it took from each.
- Downloads as PDF, Word, Markdown, plain text or JSON. The Word file has real headings and lists, for screen readers and forms that ask for Word.
- The app and its CVs are in English for now.

## Your data

Everything you enter is saved in your browser only. There's no server behind the app and no account; back up your data from Settings, as clearing the browser's data for the site removes it. When you use the AI, the provider you chose gets your career facts, without your name, contact details and photo. A CV you import goes with the contact details the app recognizes taken out, and you see the text first. The privacy page in the app says what goes where.

## Host it, change it

- [Host it yourself](docs/DEPLOYMENT.md#host-it-yourself): a static build on any host that can send headers
- [Contributing](docs/CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## Accessibility

Every page is checked with axe against the WCAG 2.2 AA rules, and the main flow, from the home page to a downloaded CV, works by keyboard alone. Pages fit a screen 320 pixels wide, as at 400% zoom, and nothing moves when your system asks for reduced motion. What's known to be missing:

- The PDF has no tags, so a screen reader reads it as plain text, in no set order. The Word file has real headings and lists: send that one where a screen reader may read it.
- The PDF preview is your browser's own viewer, which works differently in each browser. The preview can show plain text instead.
- Nobody has tried it with a screen reader yet. If something doesn't work for you, [report it](https://github.com/goran1010/cv-guider/issues/new/choose).

## Where the default advice comes from

CVGuider comes with a short set of guidelines for you to keep, edit or turn off. They're taken from:

- The [Getting Hired](https://www.theodinproject.com/paths/full-stack-javascript/courses/getting-hired) lessons of The Odin Project, by Erik Trautman and contributors
- Articles those lessons link: [Getting Your Résumé Read](https://www.joelonsoftware.com/2004/01/26/getting-your-resume-read/) by Joel Spolsky, [Beyond a Resume](https://www.udacity.com/blog/beyond-resume-what-tech-recruiters-want/) by Carrie McComb, [The Power of a Programming Portfolio](https://www.grokcode.com/58/the-power-of-a-programming-portfolio/) by Jess Johnson, [How to Explain Your Career Transition](https://web.archive.org/web/20190822194330/https://hbr.org/2013/04/how-to-explain-your-career-tra) by Dorie Clark and [How to Get a Programmer Job](https://web.archive.org/web/20160925155912/http://www.happybearsoftware.com/how-to-get-a-programmer-job.html) by Happy Bear Software

The guidelines are in our own words, each with a short quote and a link to its source. None of the authors endorse CVGuider.

## License

[AGPL-3.0](LICENSE), except for one file: the guidelines taken from The Odin Project's lessons, [odin-project.json](src/core/defaultPack/odin-project.json), are under [CC BY-NC-SA 4.0](src/core/defaultPack/odin-project.LICENSE.md), like the lessons themselves. Leave that file out if you use CVGuider commercially.
