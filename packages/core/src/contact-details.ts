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

export interface ContactDetails {
  emails: string[];
  phoneNumbers: string[];
}

// Email addresses and phone numbers in a text about to be sent to the AI, to point out
// to the person. It goes by how they look, so it can miss some.
export function findContactDetails(text: string): ContactDetails {
  const found = (pattern: RegExp) => [
    ...new Set(Array.from(text.matchAll(pattern), ([match]) => match)),
  ];
  return {
    emails: found(EMAIL),
    phoneNumbers: found(NUMBER).filter(isPhoneNumber),
  };
}

// What stands in their place keeps the sentence around them readable.
export function withoutContactDetails(text: string): string {
  return text
    .replaceAll(EMAIL, "[email]")
    .replaceAll(NUMBER, (match) =>
      isPhoneNumber(match) ? "[phone number]" : match,
    );
}
