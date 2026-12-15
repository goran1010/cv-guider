# Fixtures

Fictional sample data for tests, prompt work and the editor. Use these instead of real CVs: free-tier Gemini may use what it's sent to improve Google's products.

| File                      | What                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `profiles/<persona>.json` | One profile per persona: a self-taught developer, a graduate with no work yet, a career changer |

Rules:

- Everything is invented: people, organizations and projects. Emails and links use `example.com`; phone numbers use ranges set aside for fiction (555-0100 to 555-0199 in North America, 07700 900000 to 900999 in the UK), or are left out
- Quotes attributed to a real source must be copied from it word for word
- IDs are written by hand and stay stable, so tests and drafts can refer to them
- Every file is parsed with the core schemas in `packages/core/src/testing/fixtures.ts`; a fixture that doesn't fit the data model fails the tests
