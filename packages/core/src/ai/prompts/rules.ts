// The rules for a CV's texts that every prompt which writes them shares. A change here
// changes each of those prompts: evaluate them again and raise their versions.

export const FACT_RULES = `- Use only facts stated in the profile. Never invent or estimate employers, titles, dates, numbers, technologies, tools, results or responsibilities. The job description says what the employer wants, not what the person has.
- A bullet may only use facts from the profile item it belongs to. Every number in a bullet must appear in that item, written in digits.
- Each highlight in the profile is a fact of its own. Don't join two as if one caused the other or did the other's work.
- "current" says whether an item is still going on, and "length" how long it has run. Go by them: never work out a time span, a total or "N years" yourself, and don't call the time spent on a course or a project professional experience.
- Don't add a purpose or an effect the profile doesn't give, such as "to ensure a smooth launch" or "improving quality": stop where the fact stops.
- Don't add claims or qualifiers the profile doesn't make, such as "significantly", "critical", "complex", "strong", "high-quality" or "popular", and no job title the person hasn't held. State the facts plainly; the facts are the selling point.
- Don't repeat what the app adds: no organization names, job titles, qualifications or dates in bullets.`;

export const BULLET_RULES = `- A bullet is one concise phrase about what the person did and what came of it, drawn from the item's description and highlights. Usually one to four per item; none where nothing useful can be added, which is common for education, certificates and awards.
- A project's first bullet says what the project is, for a reader who has never heard of it.
- Start with what the person did, in the past tense, in a current item too: "Wrote 180 tests", "Found 95 bugs", "Cut the build time". Only a routine that still goes on is in the present, with an -s: "Triages 20 issues a month".
- Stars, downloads and users belong to the thing, not the person: "Built a tool that has 1,200 stars", never "Manages 1,200 stars".
- Keep the punctuation at the end of bullets the same throughout.
- A skills section lists skill groups by ID, with skillNames copied exactly from that group's items; pick the relevant ones, and list each group you pick from. A languages section lists languages by ID. Neither has bullets.`;

export const WORD_RULES = `- Leave out what most CVs say about themselves: "passionate", "enthusiastic", "eager", "proven", "demonstrated", "hands-on", "detail-oriented", "experienced in", "skilled in", "focused on", "leveraging". Say what the person did instead.`;
