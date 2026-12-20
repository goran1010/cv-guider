# cv-guider

CVGuider is an open-source, AI-assisted CV builder for people after their first developer job: self-taught, out of a course or bootcamp, or changing careers. It follows the advice you choose. You control the facts (your info) and the advice the AI follows, and you can see what it took from each source.

Try it at <https://cv-guider.goranjovic.dev>. Everything you enter is saved in your browser only. When you use the AI, the provider you chose gets your career facts, without your name, contact details and photo. When you add an article by its link, the app's server gets the link, reads the page and keeps nothing.

Early development: you can write a CV by hand from your info, preview it as a PDF and download it as PDF, Markdown, plain text or JSON. A CV you haven't changed follows your info; on one you have, you decide what to take over. With a free Groq or Gemini key of your own, the AI plans a CV with you and says why, writes it, and changes a part of it the way you ask. What you type is on the CV at once; what the AI writes waits beside it until you use it. It follows a default set of CV advice that you can edit, turn off or replace with your own, and you can add articles, notes and files (PDF, Word, text or Markdown) and see what the AI took from them. To see how it works before you enter anything, look at an example CV, or load one and click around. The app and its CVs are in English for now.

- [Contributing](docs/CONTRIBUTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Security policy](SECURITY.md)

## Where the default advice comes from

CVGuider comes with a short set of guidelines for you to keep, edit or turn off. They're taken from:

- The [Getting Hired](https://www.theodinproject.com/paths/full-stack-javascript/courses/getting-hired) lessons of The Odin Project, by Erik Trautman and contributors
- Articles those lessons link: [Getting Your Résumé Read](https://www.joelonsoftware.com/2004/01/26/getting-your-resume-read/) by Joel Spolsky, [Beyond a Resume](https://www.udacity.com/blog/beyond-resume-what-tech-recruiters-want/) by Carrie McComb, [The Power of a Programming Portfolio](https://www.grokcode.com/58/the-power-of-a-programming-portfolio/) by Jess Johnson, [How to Explain Your Career Transition](https://web.archive.org/web/20190822194330/https://hbr.org/2013/04/how-to-explain-your-career-tra) by Dorie Clark and [How to Get a Programmer Job](https://web.archive.org/web/20160925155912/http://www.happybearsoftware.com/how-to-get-a-programmer-job.html) by Happy Bear Software

The guidelines are in our own words, each with a short quote and a link to its source. None of the authors endorse CVGuider.

## If CVGuider read a page of yours

When somebody adds the link of an article, the server reads that one page, once, and gives its text to that person. It doesn't follow links, come back or keep a copy, so it doesn't look at `robots.txt`, which is for crawlers. It calls itself `CVGuider` in the `User-Agent` header: refuse that name if you don't want it, and the app asks the person to paste the text instead.

## License

[AGPL-3.0](LICENSE), except for one file: the guidelines taken from The Odin Project's lessons, [odin-project.json](packages/core/src/default-pack/odin-project.json), are under [CC BY-NC-SA 4.0](packages/core/src/default-pack/odin-project.LICENSE.md), like the lessons themselves. Leave that file out if you use CVGuider commercially.
