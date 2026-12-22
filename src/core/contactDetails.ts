import type { Profile } from "./schemas/profile.ts";

// each starts where a word does: trying every letter of a long text would take seconds
const EMAIL =
  /(?<![\p{L}\d._%+-])[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/gu;
// a country code, something in brackets, then groups of digits with one character
// between them
const NUMBER =
  /(?<![\p{L}\d.,/-])(?:\+\d{1,3}[ \u00a0.-]?)?(?:\(\d+\)[ \u00a0.-]?)?\d+(?:[ \u00a0./-]\d+)*(?![\p{L}\d])/gu;
const NORTH_AMERICAN = /^(?:1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]\d{4}$/;

// Written with a country code, an area code in brackets or a leading zero, which sets
// it apart from most other numbers. One with none of these is left alone.
function isPhoneNumber(text: string): boolean {
  const { length } = text.replaceAll(/\D/g, "");
  return (
    length >= 9 &&
    length <= 15 &&
    (/^[+(0]/.test(text) || NORTH_AMERICAN.test(text))
  );
}

interface ContactDetails {
  emails: string[];
  phoneNumbers: string[];
}

// Email addresses and phone numbers in a text about to be sent to the AI, to point out
// to the person. It goes by how they look, so it can miss some.
function findContactDetails(text: string): ContactDetails {
  function found(pattern: RegExp): string[] {
    const matches = Array.from(text.matchAll(pattern), ([match]) => match);
    return [...new Set(matches)];
  }

  return {
    emails: found(EMAIL),
    phoneNumbers: found(NUMBER).filter(isPhoneNumber),
  };
}

// What stands in their place keeps the sentence around them readable.
function withoutContactDetails(text: string): string {
  return text
    .replaceAll(EMAIL, "[email]")
    .replaceAll(NUMBER, (match) =>
      isPhoneNumber(match) ? "[phone number]" : match,
    );
}

interface Story {
  description: string;
  highlights: string[];
}

function storyWithout<Item extends Story>(item: Item): Item {
  return {
    ...item,
    description: withoutContactDetails(item.description),
    highlights: item.highlights.map(withoutContactDetails),
  };
}

// The free text of Your info, where contact details can slip in. Names, titles and
// dates go to the AI too, but nobody types an email address into those.
function profileFreeText(profile: Profile): string[] {
  const texts = [profile.notes];
  for (const item of [
    ...profile.work,
    ...profile.projects,
    ...profile.volunteer,
  ]) {
    texts.push(item.description, ...item.highlights);
  }
  for (const { notes } of profile.education) {
    if (notes !== undefined) texts.push(notes);
  }
  for (const { description } of profile.awards) {
    if (description !== undefined) texts.push(description);
  }
  return texts;
}

// takes them out of the same texts that profileFreeText reads
function profileWithoutContactDetails(profile: Profile): Profile {
  const education = profile.education.map((item) => {
    if (item.notes === undefined) return item;
    return { ...item, notes: withoutContactDetails(item.notes) };
  });
  const awards = profile.awards.map((award) => {
    if (award.description === undefined) return award;
    return { ...award, description: withoutContactDetails(award.description) };
  });
  return {
    ...profile,
    work: profile.work.map(storyWithout),
    projects: profile.projects.map(storyWithout),
    volunteer: profile.volunteer.map(storyWithout),
    education,
    awards,
    notes: withoutContactDetails(profile.notes),
  };
}

export {
  findContactDetails,
  profileFreeText,
  profileWithoutContactDetails,
  withoutContactDetails,
};
export type { ContactDetails };
