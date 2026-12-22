# cv-guider

CVGuider is an open-source, AI-assisted CV builder for people after their first developer job: self-taught, out of a course or bootcamp, or changing careers. It follows the advice you choose. You control the facts (your info) and the advice the AI follows, and you can see what it took from each source.

Try it at <https://cv-guider.goranjovic.dev>. Everything you enter is saved in your browser only. When you use the AI, the provider you chose gets your career facts, without your name, contact details and photo; a CV you import goes with the contact details the app recognizes taken out, and you see the text first. The privacy page in the app says what goes where. There's no server behind it: the app runs in your browser.

Early development: you can write a CV by hand from your info, preview it as a PDF and download it as PDF, Word, Markdown, plain text or JSON. The Word file has real headings and lists, for screen readers and forms that ask for Word. A CV you haven't changed follows your info; on one you have, you decide what to take over. The AI runs on a Groq or Gemini key of your own, which is free and needs no payment card. It sorts a CV you have already into your info for you to look over, plans a new CV with you and says why, writes it, and changes a part of it the way you ask. What you type is on the CV at once; what the AI writes waits beside it until you use it. It follows a default set of CV advice that you can edit, turn off or replace with your own, and you can add articles, notes and files (PDF, Word, text or Markdown) and see what the AI took from them. To see how it works before you enter anything, look at an example CV, or load one and click around. The app and its CVs are in English for now.

- [Contributing](docs/CONTRIBUTING.md)
- [Deployment](docs/DEPLOYMENT.md)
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
