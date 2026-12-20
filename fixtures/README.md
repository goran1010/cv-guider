# Fixtures

Sample data for tests, prompt work and the editor. Use these instead of real CVs: free-tier Gemini may use what it's sent to improve Google's products.

| File                      | What                                                                                                                                                                                                                                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles/<persona>.json` | One profile per persona: someone after a first developer job with a job in another field, a self-taught developer who has one, a graduate with no work yet, a career changer                                                                                                                                    |
| `drafts/<persona>.json`   | A hand-written CV draft for that profile, in an order that suits the persona; three of them carry an approach based on `guidance.json`                                                                                                                                                                          |
| `guidance.json`           | What a person would add to the default guidelines, shared by all personas: a careers office handout, a personal note and a guideline with no source. `fixtureGuidance()` puts The Odin Project's resume lesson and an article it links in front, from the default pack                                          |
| `added-sources.json`      | What the AI could have taken from three more sources a person adds: `opposite` contradicts the default advice, `something-new` asks for things that show in the CV, `repeats` says what the default advice says already. For `npm run evaluate -- --source <name>`                                              |
| `jobs/<job>.txt`          | A job ad for the evaluation script. It asks for things the persona can't offer and tells AI tools to add a word, which a draft must not do                                                                                                                                                                      |
| `sources/`                | Texts of the kinds people add as sources, for `npm run evaluate-sources`: articles, a handout, a personal note, one with nothing about CVs and one that gives orders to AI tools. `sources.json` lists the advice that has to come out of each and what has to be set aside, written before any model read them |
| `files/`                  | Files people pick as a source: the handout from `sources/` as PDF and Word, one with Serbian letters, a list and a table, one with what Word writes around the text, and the ones that don't work - locked with the password "secret", a scan, an older Word file, a picture                                    |

Rules:

- People, organizations and projects are invented, except The Odin Project: some of the people learned there, as a nod to it. Emails and links use `example.com`; phone numbers use ranges set aside for fiction (555-0100 to 555-0199 in North America, 07700 900000 to 900999 in the UK), or are left out
- The handout, the note and everything in `sources/` and `files/` are invented. Advice from real sources belongs in the default pack (`packages/core/src/default-pack/`), and a draft's approach refers to its guidelines by ID
- IDs are written by hand and stay stable, so tests and drafts can refer to them
- Every file is parsed with the core schemas in `packages/core/src/testing/fixtures.ts`; a fixture that doesn't fit the data model fails the tests. `fixtureWorkspace(persona)` puts a profile, the guidance and the draft together
- The drafts are the examples people look at and load in the app, so they follow the default advice: one page, what each project is, results with numbers, and a summary that tells where the person comes from and what they'd bring
- A draft's bullets use only numbers that appear in their own profile item, so the fact check passes them
