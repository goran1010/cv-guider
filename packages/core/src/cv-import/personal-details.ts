import {
  findContactDetails,
  withoutContactDetails,
} from "../contact-details.ts";
import type { ProfileBasics } from "../schemas/profile.ts";
import {
  linkLabel,
  linksIn,
  withoutBrokenLinks,
  type FoundLink,
} from "./links-in.ts";

export interface CvToImport {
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
  const [found] = label.exec(line) ?? [];
  const value = found === undefined ? undefined : line.slice(found.length);
  return value !== undefined && /^\s*(?::|[\p{Lu}\d+]|$)/u.test(value)
    ? value.replace(/^[\s:]+/, "")
    : undefined;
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
const plain = (text: string) =>
  text.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();

const inNameCase = (name: string) =>
  name === name.toUpperCase()
    ? name
        .toLowerCase()
        .replaceAll(/(?<![\p{L}\p{M}])\p{L}/gu, (letter) =>
          letter.toUpperCase(),
        )
    : name;

// The name is the one thing with no form of its own. An email or a link tends to have
// it; without that, it's what stands at the top.
function findName(
  lines: readonly string[],
  addresses: readonly string[],
): string | undefined {
  const labeled = lines
    .map((line) => valueOf(NAME_LABEL, line))
    .find((value) => value !== undefined && value !== "");
  if (labeled !== undefined) return labeled;

  const isName = (part: string) => NAME.test(part) && !NOT_A_NAME.test(part);
  const candidates = lines.flatMap((line) =>
    line.split(SEPARATOR).filter(isName),
  );
  const known = plain(addresses.join(" "));
  const matches = (name: string) =>
    plain(name)
      .split(/[^\p{L}]+/u)
      .filter((word) => word.length > 2 && known.includes(word)).length;
  const best = candidates.reduce<{ name: string; score: number }>(
    (found, name) => {
      const score = matches(name);
      return score > found.score ? { name, score } : found;
    },
    { name: "", score: 0 },
  );
  if (best.score > 0) return best.name;
  return lines
    .filter((line) => line !== "")
    .slice(0, 3)
    .flatMap((line) => line.split(SEPARATOR)[0] ?? [])
    .find(isName);
}

const escaped = (text: string) =>
  text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

function findLocation(parts: readonly string[]): string | undefined {
  const place = parts
    .map((part) => part.replace(CONTACT_LABEL, "").trim())
    .filter((part) => /^\p{Lu}[\p{L}\p{M}. '()-]+$/u.test(part));
  return place.length === 0 ? undefined : place.slice(0, 3).join(", ");
}

// Takes out what says who the person is, for the app to put into the basics itself. It
// goes by how things look, so the person checks the basics and sees the text before
// it's sent. A name they gave is looked for as it is.
export function takeOutPersonalDetails(
  cv: string,
  givenName?: string,
): CvToImport {
  const lines = withoutBrokenLinks(cv.replaceAll(/\r\n?/g, "\n"))
    .split("\n")
    .map((line) => line.trim());
  const whole = lines.join("\n");
  const { emails, phoneNumbers } = findContactDetails(whole);

  const hasContact = lines.map((line) =>
    [...emails, ...phoneNumbers].some((detail) => line.includes(detail)),
  );
  // a header or a sidebar: an email or a phone number on the line or within two of it
  const isNearContact = lines.map((_, index) =>
    hasContact.slice(Math.max(0, index - 2), index + 3).includes(true),
  );
  const linksOn = lines.map((line, index) =>
    linksIn(line, { bare: isNearContact[index] === true }),
  );
  const ownLinks = linksOn.filter((_, index) => isNearContact[index]).flat();
  const links = linksOn
    .filter((_, index) => !isNearContact[index])
    .flat()
    .filter(
      ({ url }, index, all) =>
        all.findIndex((link) => link.url === url) === index,
    );

  const found = findName(lines, [
    ...emails,
    ...ownLinks.map(({ url }) => url),
    ...links.map(({ url }) => url),
  ]);
  const name = givenName?.trim() === "" ? undefined : (givenName ?? found);
  const namePattern =
    name === undefined
      ? undefined
      : new RegExp(
          String.raw`(?<![\p{L}\d])${escaped(name.trim()).replaceAll(/\s+/g, String.raw`\s+`)}(?![\p{L}\d])`,
          "giu",
        );

  const heldBack: string[] = [];
  const places: string[] = [];
  let expectsValue = false;
  const sent = lines.map((line, index) => {
    if (line === "") return line;
    const followsLabel = expectsValue;
    expectsValue = false;
    const personal = valueOf(PERSONAL_LABEL, line);
    if (personal !== undefined) {
      heldBack.push(line);
      expectsValue = personal === "";
      return "";
    }
    if (followsLabel && line.length < 80) {
      heldBack.push(line);
      return "";
    }
    if (valueOf(NAME_LABEL, line) !== undefined) return "";

    const own = isNearContact[index] === true;
    const withoutLinks = (linksOn[index] ?? [])
      .toSorted((a, b) => b.written.length - a.written.length)
      .reduce((text, { written, url }) => {
        const number = links.findIndex((link) => link.url === url) + 1;
        return text.replaceAll(
          written,
          own || number === 0 ? "[link]" : `[link ${String(number)}]`,
        );
      }, line);
    const text = withoutContactDetails(
      namePattern === undefined
        ? withoutLinks
        : withoutLinks.replaceAll(namePattern, "[name]"),
    );
    if (text === "[name]") return "";
    if (!own) return text;

    if (CITY_AND_CODE.test(text)) {
      places.push(text);
      return "";
    }
    if (text === line) return text;
    const rest = text
      .replaceAll(/\[(?:name|email|phone number|link)\]/g, ",")
      .split(SEPARATOR)
      .map((part) => part.replace(CONTACT_LABEL, "").trim())
      .filter((part) => part !== "");
    // a line with more on it than where the person lives is for the AI to read
    if (rest.join(" ").length > 40) return text;
    const location = findLocation(rest);
    if (location !== undefined) places.push(location);
    return rest.length === 0 || location !== undefined ? "" : text;
  });

  const [email] = emails;
  const [phone] = phoneNumbers;
  const [location] = places;
  return {
    basics: {
      name: name === undefined ? "" : inNameCase(name.trim()),
      ...(email === undefined ? {} : { email }),
      ...(phone === undefined ? {} : { phone }),
      ...(location === undefined ? {} : { location }),
      links: ownLinks
        .filter(
          ({ url }, index) =>
            ownLinks.findIndex((link) => link.url === url) === index,
        )
        .map(({ url }) => ({ label: linkLabel(url), url })),
    },
    text: sent
      .join("\n")
      .replaceAll(/\n{3,}/g, "\n\n")
      .trim(),
    links,
    heldBack,
  };
}
