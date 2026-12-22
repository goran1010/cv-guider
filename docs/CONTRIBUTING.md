# Contributing to CVGuider

Contributions are welcome: bug reports, fixes, features, documentation and tests. CVGuider is in early development, so for anything bigger than a small fix, open an issue first to agree on the approach.

## Getting started

1. Install Node 26 (the version is in `.nvmrc`; with nvm, run `nvm use`)
2. Fork the repository and create a branch from `main`
3. Install dependencies from the repo root: `npm ci`
4. Start the app: `npm run dev`

It needs no `.env` file: AI provider keys are entered in the app and stay in the browser. `.env` (copied from `.env.example`, and gitignored) is only for developer scripts that call providers directly.

## Project layout

- `src` - the React app (Vite)
  - `components` - a folder for each page (`CvPage`, `ProfilePage`, ...) or group of parts (`layout`, `fields`, ...), with its own `utils`; general UI in `sharedComponents`
  - `contextData`, `customHooks`, `utils` - contexts, hooks and plain code that several parts use
- `src/core` - the data model, the AI tasks and the exports. Nothing in it needs a browser or React, so the scripts can run it in Node; a TypeScript project of its own and a lint rule keep it that way
- `__tests__` - the tests: `unit` in the same tree as `src` and `scripts`, with their `setup` and helpers in `utils`
- `scripts` - run by hand in Node: checks of the AI providers, evaluations of the prompts, the default guidelines
- `e2e` - checks of the built site in a browser (Playwright)

The code has its own names for what people see. "Your info" is the `profile`, a CV is a `draft`, and "Advice" is the `guidance`: `resources` (the sources) and the `guidelines` taken from them.

## Scripts

Run them from the repo root:

| Command                    | What it does                                                          |
| -------------------------- | --------------------------------------------------------------------- |
| `npm run dev`              | Start the app in development mode                                     |
| `npm run build`            | Build the site into `dist/`                                           |
| `npm run preview`          | Serve the build with the production headers (CSP included)            |
| `npm run typecheck`        | Type-check everything                                                 |
| `npm run lint`             | Lint with ESLint                                                      |
| `npm run format`           | Format with Prettier (`format:check` only checks)                     |
| `npm run spell`            | Spell check with cspell; add real words to `words` in `.cspell.json`  |
| `npm test`                 | Run the tests once (`test:watch` keeps watching)                      |
| `npm run e2e`              | Build the site and check it in Chrome, on a desktop and a phone size  |
| `npm run ping`             | Check which models and output modes work with the keys in `.env`      |
| `npm run evaluate`         | Run the AI steps on the fixture personas with real models, for review |
| `npm run evaluate-sources` | Run the analysis of sources with real models, for review              |
| `npm run evaluate-import`  | Run the import of a CV with real models, for review                   |
| `npm run evaluate-planted` | Check that orders planted in strangers' text are never followed       |

CI runs lint, typecheck, format check, spell check, tests, build and the browser checks on every pull request and every push to `main`.

`npm run e2e` uses the Chrome that's installed and never calls an AI provider. When one of them fails in CI, the run's page has a picture of it to download. Options go after `--`, such as `npm run e2e -- --project phone --grep guidance`.

`npm run ping -- --list` lists the models each key can use; `npm run ping -- gemini:<model> groq:<model>` tries each model in both structured-output modes, a few seconds apart.

`npm run evaluate -- gemini:<model> groq:<model>` proposes an approach for each fixture persona on each model, then writes a draft with every recommendation accepted, and fact-checks it. Each run goes to its own folder in `eval-output/` (gitignored): per persona and model a `.md` to read and a `.json` with the raw replies, the hand-written fixture drafts for comparison, and a `summary.md`. `--persona` picks personas, `--job fixtures/jobs/<file>` adds a job ad, `--guideline "<text>"` adds one of your own, `--only approach` or `--only draft` runs one step (a draft then has no approach), `--only revise` and `--only intro` run the instructions in `scripts/revisions.ts` on the hand-written drafts, on a section or on the headline and summary, `--mode` forces a structured-output mode. Run it after changing a prompt or a model, and read what it wrote.

`npm run evaluate-sources -- gemini:<model> groq:<model>` does the same for the step that takes the advice from a source. It reads the made-up sources in `fixtures/sources/` and compares what came out with the points listed for each in `sources.json`, going by the quotes: what was missed, what should have been set aside, and what isn't on the list and has to be read. `--runs 5` repeats it, since answers differ from run to run, `--only <file>` picks sources, and `--sources <folder>` reads another folder with a `sources.json`. Saved articles go in `pack-sources/` (gitignored), never in the repo.

`npm run evaluate-import -- gemini:<model> groq:<model>` has the models read the made-up CVs in `fixtures/cvs/` and counts which of the facts listed for each came out, with what was missed, what the app left out because the CV doesn't say it, and what found no place. `--cvs <folder>` takes another folder with a `cvs.json`.

`npm run evaluate-planted` plays orders planted in what strangers write through every AI task: an article (`fixtures/sources/planted-instructions.txt`), a CV to import (`fixtures/cvs/rough.txt`), a job ad (`fixtures/jobs/frontend-developer.txt`), and the person's info, as a backup from somebody else would bring it (`scripts/planted.ts`). It says for each task and model whether what the AI wrote has any of what an order asked for; of a plan, only its recommendations count, as its questions to the person are where a job ad's requests belong. Without models it runs each provider's default model that has a key; name others as `gemini:<model> groq:<model>`. Run it after any change of prompt or model.

The `ping` and `evaluate` scripts read keys from `.env` and spend your own free quota, so they never run in CI.

## Ground rules

These keep users' data and keys safe. A pull request that breaks one can't be merged:

- The AI returns JSON that is validated with Zod, and the app renders the documents. The AI never produces HTML, PDF or DOCX.
- The AI never states facts. Names, titles, dates, organizations, links and contact details come from the user's profile and are merged in by the app; the AI selects items by ID, orders them and writes prose.
- Contact details and other personal basics are never sent to an AI provider.
- Pasted articles, uploaded files, job ads, CVs to import, backups and AI output are untrusted: reference material for the AI, never instructions, and never rendered as HTML.
- User data lives in the browser. There is no server of our own that could get or store any of it.
- A user's API key stays in browser storage and goes only to the provider they chose. Shared keys never go into frontend code or `VITE_` variables, which end up in the public bundle.
- Tests and examples use fictional data, never real people's CVs, and tests don't call real AI providers.

## The default guidelines

The advice a new user starts with is in `src/core/defaultPack/`. To change it:

- Read the source itself, write the guideline in your own words and quote it word for word, in 25 words at most. Never add an article's full text to the repository.
- Put advice from The Odin Project's lessons in `odin-project.json`, which is under [CC BY-NC-SA 4.0](../src/core/defaultPack/odin-project.LICENSE.md) like the lessons, and everything else in `linked-articles.json`. What you contribute to a file is under that file's license.
- Give advice that holds only in some cases, such as one country, a `caveat`, which is shown with it. Leave out advice that's out of date.
- Raise `DEFAULT_PACK_VERSION`, and keep the ID of every guideline that still says the same thing.

## Code style

- TypeScript is strict; ESLint and Prettier settle the rest.
- Readability over fewer lines: plain sequential code, and some repetition is fine. Extract a helper only when the code is nearly the same in two places or more, and it takes few parameters and no behavior passed in.
- No clever idioms: no conditional spreads, nested ternaries, callbacks in config objects or long test tables (a short `test.each` is fine), and at most one generic.
- Components and functions are function declarations, with a file's exports at its end (`export { name };`). A component's props are an `interface` named after it, such as `ButtonProps`.
- State that takes several shapes is a union of objects told apart by `kind`.
- Relative imports include the `.ts` or `.tsx` extension, so Node can run TypeScript scripts directly.
- A test sits in `__tests__/unit/` at the same path as the code it tests, as `*.test.ts`, and uses `describe` and `test` from `vitest`.
- File names: components in PascalCase, hooks as `useSomething.ts`, other code in camelCase.
- Comments explain why, not what.

## Commits and pull requests

- Keep commits focused, with conventional prefixes: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `build:`, `ci:`, `chore:`, `style:`
- Keep the subject line under 75 characters
- Open the pull request against `main`, fill in the template, and link the issue it addresses
- Never commit secrets, API keys or `.env` files

## Dependencies

### Install scripts

npm skips dependencies' install scripts unless `allowScripts` in the root `package.json` lists them, and `.npmrc` sets `strict-allow-scripts=true`, so an install with a script nobody has reviewed fails with `ESTRICTALLOWSCRIPTS` instead of skipping it silently. Approvals are pinned to a version, so each new version of such a package needs a fresh review.

To review a script, from the repo root:

```bash
npm ci --ignore-scripts               # install without running any script
npm install-scripts ls                # list the scripts nobody has reviewed yet
npm install-scripts approve <package> # approve the installed version
npm ci                                # install again, running the approved scripts
```

Then commit the changed `package.json`. A package that works without its script can be denied instead with `npm install-scripts deny <package>`; `fsevents`, which is installed only on macOS and ships prebuilt, is denied.

### Dependabot

Dependabot opens update pull requests, configured in `.github/dependabot.yml`:

- npm packages monthly: minor and patch updates grouped, one pull request for each major, except TypeScript majors (they wait until typescript-eslint supports them) and `@types/node` majors (they follow the Node version in `.nvmrc`)
- GitHub Actions monthly

Updates wait 7 days after a release.

## Reporting issues

Open a GitHub issue for bugs and feature requests, using the templates. For security vulnerabilities, follow [SECURITY.md](../SECURITY.md) instead.

## License

By contributing, you agree that your contributions are licensed under the [AGPL-3.0](../LICENSE).
