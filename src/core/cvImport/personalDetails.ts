import {
  findContactDetails,
  withoutContactDetails,
} from "../contactDetails.ts";
import type { ProfileBasics } from "../schemas/profile.ts";
import {
  linkLabel,
  linksIn,
  withoutBrokenLinks,
  type FoundLink,
} from "./linksIn.ts";

interface CvToImport {
  // what the text says about who the person is, as far as the app could tell
  basics: ProfileBasics;
  // the rest, which is what the AI gets: [link 1] stands for the first of the links
  text: string;
  links: FoundLink[];
  // lines such as a date of birth, which go neither to the AI nor into the info
  heldBack: string[];
}

const SEPARATOR = /\s*[|·•;,]\s*|\s+[–—-]\s+|\s{3,}/;
const CONTACT_LABEL =
  /^(?:telephone|tel|phone number|phone|mobile|cell|e-?mail address|e-?mail|website|web|portfolio|git ?hub|linked ?in|location|contact)\b[.:]*\s*/i;
const PERSONAL_LABEL =
  /^(?:home address|postal address|address|date of birth|dob|place of birth|birthday|nationality|citizenship|marital status|passport number|passport no\.?|passport|gender|sex)(?![\p{L}\d])/iu;
const NAME_LABEL = /^(?:full name|name)(?![\p{L}\d])/iu;

// What stands after a label, also when that's nothing. Other words of a sentence aren't
// it, as in "Address customer complaints" or "Gender studies".
function valueOf(label: RegExp, line: string): string | undefined {
  const found = label.exec(line);
  if (found === null) return undefined;
  const value = line.slice(found[0].length);
  if (!/^\s*(?::|[\p{Lu}\d+]|$)/u.test(value)) return undefined;
  return value.replace(/^[\s:]+/, "");
}

const NAME_WORD = String.raw`\p{Lu}[\p{L}\p{M}'’.-]*`;
const NAME = new RegExp(
  String.raw`^${NAME_WORD}(?:\s+(?:${NAME_WORD}|van|von|de|der|den|da|di|dos|del|la|al|bin|ten)){1,4}$`,
  "u",
);
// words of headings and job titles, which are written the way names are
const NOT_A_NAME =
  /\b(?:curriculum|vitae|resume|cv|profile|summary|about|contact|personal|information|details|work|professional|employment|experience|history|career|education|training|qualifications?|technical|skills?|projects?|languages?|awards?|certificates?|certifications?|volunteer\w*|interests|hobbies|references?|objective|developer|engineer|designer|manager|assistant|technician|analyst|specialist|consultant|administrator|teacher|student|intern|junior|senior|lead|web|software|full|front|back|data)\b/i;

const CITY_AND_CODE = /^\p{Lu}[\p{L}. '-]{1,30},\s*\p{Lu}{2,3}$/u;

// letters without their marks, as they are in an email address
function plain(text: string): string {
  return text.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();
}

function inNameCase(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .toLowerCase()
    .replaceAll(/(?<![\p{L}\p{M}])\p{L}/gu, (letter) => letter.toUpperCase());
}

function isName(part: string): boolean {
  return NAME.test(part) && !NOT_A_NAME.test(part);
}

function wordsInAddresses(name: string, addresses: string): number {
  const words = plain(name).split(/[^\p{L}]+/u);
  return words.filter((word) => word.length > 2 && addresses.includes(word))
    .length;
}

// The name is the one thing with no form of its own. An email or a link tends to have
// it; without that, it's what stands at the top.
function findName(
  lines: readonly string[],
  addresses: readonly string[],
): string | undefined {
  for (const line of lines) {
    const labeled = valueOf(NAME_LABEL, line);
    if (labeled !== undefined && labeled !== "") return labeled;
  }

  const known = plain(addresses.join(" "));
  let best: string | undefined;
  let bestScore = 0;
  for (const line of lines) {
    for (const part of line.split(SEPARATOR)) {
      if (!isName(part)) continue;
      const score = wordsInAddresses(part, known);
      if (score > bestScore) {
        best = part;
        bestScore = score;
      }
    }
  }
  if (best !== undefined) return best;

  const topLines = lines.filter((line) => line !== "").slice(0, 3);
  for (const line of topLines) {
    const [first] = line.split(SEPARATOR);
    if (first !== undefined && isName(first)) return first;
  }
  return undefined;
}

function escaped(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

// the name wherever it stands as words of its own, however it's spaced
function namePatternOf(name: string): RegExp {
  const spaced = escaped(name.trim()).replaceAll(/\s+/g, String.raw`\s+`);
  return new RegExp(String.raw`(?<![\p{L}\d])${spaced}(?![\p{L}\d])`, "giu");
}

function findLocation(parts: readonly string[]): string | undefined {
  const place = parts
    .map((part) => part.replace(CONTACT_LABEL, "").trim())
    .filter((part) => /^\p{Lu}[\p{L}\p{M}. '()-]+$/u.test(part));
  if (place.length === 0) return undefined;
  return place.slice(0, 3).join(", ");
}

// the first link to each address
function oncePerAddress(links: readonly FoundLink[]): FoundLink[] {
  const once: FoundLink[] = [];
  for (const link of links) {
    if (!once.some(({ url }) => url === link.url)) once.push(link);
  }
  return once;
}

// Takes out what says who the person is, for the app to put into the basics itself. It
// goes by how things look, so the person checks the basics and sees the text before
// it's sent. A name they gave is looked for as it is.
function takeOutPersonalDetails(cv: string, givenName?: string): CvToImport {
  const lines = withoutBrokenLinks(cv.replaceAll(/\r\n?/g, "\n"))
    .split("\n")
    .map((line) => line.trim());
  const whole = lines.join("\n");
  const { emails, phoneNumbers } = findContactDetails(whole);
  const details = [...emails, ...phoneNumbers];

  const hasContact = lines.map((line) =>
    details.some((detail) => line.includes(detail)),
  );
  // a header or a sidebar: an email or a phone number on the line or within two of it
  const isNearContact = lines.map((_, index) =>
    hasContact.slice(Math.max(0, index - 2), index + 3).includes(true),
  );
  const linksOn = lines.map((line, index) =>
    linksIn(line, { bare: isNearContact[index] === true }),
  );
  const ownLinks: FoundLink[] = [];
  const otherLinks: FoundLink[] = [];
  for (const [index, found] of linksOn.entries()) {
    if (isNearContact[index] === true) {
      ownLinks.push(...found);
    } else {
      otherLinks.push(...found);
    }
  }
  const links = oncePerAddress(otherLinks);

  const addresses = [
    ...emails,
    ...ownLinks.map(({ url }) => url),
    ...links.map(({ url }) => url),
  ];
  let name = givenName ?? findName(lines, addresses);
  if (name?.trim() === "") name = undefined;
  const namePattern = name === undefined ? undefined : namePatternOf(name);

  const heldBack: string[] = [];
  const places: string[] = [];
  // a line that's taken out stays as a blank one, so the paragraphs keep their spacing
  const sent = lines.map(() => "");
  let expectsValue = false;
  for (const [index, line] of lines.entries()) {
    if (line === "") continue;
    const followsLabel = expectsValue;
    expectsValue = false;
    const personal = valueOf(PERSONAL_LABEL, line);
    if (personal !== undefined) {
      heldBack.push(line);
      expectsValue = personal === "";
      continue;
    }
    if (followsLabel && line.length < 80) {
      heldBack.push(line);
      continue;
    }
    if (valueOf(NAME_LABEL, line) !== undefined) continue;

    const own = isNearContact[index] === true;
    // the longest first, so a link written inside another isn't taken out of it
    const lineLinks = (linksOn[index] ?? []).toSorted(
      (a, b) => b.written.length - a.written.length,
    );
    let text = line;
    for (const { written, url } of lineLinks) {
      const number = links.findIndex((link) => link.url === url) + 1;
      if (own || number === 0) {
        text = text.replaceAll(written, "[link]");
      } else {
        text = text.replaceAll(written, `[link ${String(number)}]`);
      }
    }
    if (namePattern !== undefined) {
      text = text.replaceAll(namePattern, "[name]");
    }
    text = withoutContactDetails(text);

    if (text === "[name]") continue;
    if (!own) {
      sent[index] = text;
      continue;
    }
    if (CITY_AND_CODE.test(text)) {
      places.push(text);
      continue;
    }
    if (text === line) {
      sent[index] = text;
      continue;
    }
    const rest = text
      .replaceAll(/\[(?:name|email|phone number|link)\]/g, ",")
      .split(SEPARATOR)
      .map((part) => part.replace(CONTACT_LABEL, "").trim())
      .filter((part) => part !== "");
    // a line with more on it than where the person lives is for the AI to read
    if (rest.join(" ").length > 40) {
      sent[index] = text;
      continue;
    }
    const location = findLocation(rest);
    if (location !== undefined) {
      places.push(location);
    } else if (rest.length > 0) {
      sent[index] = text;
    }
  }

  const [email] = emails;
  const [phone] = phoneNumbers;
  const [location] = places;
  return {
    basics: {
      name: name === undefined ? "" : inNameCase(name.trim()),
      email,
      phone,
      location,
      links: oncePerAddress(ownLinks).map(({ url }) => ({
        label: linkLabel(url),
        url,
      })),
    },
    text: sent
      .join("\n")
      .replaceAll(/\n{3,}/g, "\n\n")
      .trim(),
    links,
    heldBack,
  };
}

export { takeOutPersonalDetails };
export type { CvToImport };
