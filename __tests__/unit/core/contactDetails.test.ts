import { describe, expect, test } from "vitest";
import {
  findContactDetails,
  profileFreeText,
  profileWithoutContactDetails,
  withoutContactDetails,
} from "../../../src/core/contactDetails.ts";
import { fixtureProfile } from "../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../src/core/testing/samples.ts";

describe("findContactDetails", () => {
  test.each([
    "jordan.lee+cv@example.com",
    "jordan.kovač@example.co.uk",
    "info@mail.example.org",
  ])("finds the address %s", (email) => {
    expect(findContactDetails(`Write to ${email}.`).emails).toEqual([email]);
  });

  test.each([
    "+381 64 123 4567",
    "+44 7700 900123",
    "07700 900123",
    "064/123-4567",
    "021 450 123",
    "(555) 555-0123",
    "555-555-0123",
    "1-555-555-0123",
    "+1 555.555.0123",
    "0641234567",
    "+44 (0)7700 900123",
  ])("finds the phone number %s", (number) => {
    expect(
      findContactDetails(`Call me on ${number}, or write.`).phoneNumbers,
    ).toEqual([number]);
  });

  test.each([
    "I worked there 2019-2023, and before that 2015 - 2019.",
    "From 01.2020 - 02.2021 and 03/2021 - 04/2022.",
    "Published 2024-01-15, updated 01.02.2024.",
    "It had 1,200,000 users and 10 000 000 downloads.",
    "ISBN 978-0-13-235088-4",
    "We saved $12,500.00 in 2023 and 45% in 2024.",
    "Version 10.15.7 and 192.168.100.200",
    "Score 4.5/5 from 12345678 votes",
    "Use 10-12 pt, with 0.5 in margins",
    "@jordan on GitHub",
  ])("leaves other numbers alone: %s", (text) => {
    expect(findContactDetails(text)).toEqual({ emails: [], phoneNumbers: [] });
  });

  test("tells apart numbers that stand side by side", () => {
    expect(
      findContactDetails("07700 900123 / 07700 900124 (555) 555-0123, 2019")
        .phoneNumbers,
    ).toEqual(["07700 900123", "07700 900124", "(555) 555-0123"]);
  });

  test("gives each one once", () => {
    expect(
      findContactDetails(
        "a@example.com\n07700 900123\na@example.com\n07700 900123",
      ),
    ).toEqual({ emails: ["a@example.com"], phoneNumbers: ["07700 900123"] });
  });

  test("is quick on a long text of digits and letters", () => {
    const start = performance.now();
    findContactDetails(
      `${"1 ".repeat(40_000)}x\n${"a.".repeat(40_000)}\n${"1".repeat(40_000)}x`,
    );

    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("withoutContactDetails", () => {
  test("puts a word in their place and keeps the rest", () => {
    expect(
      withoutContactDetails(
        "Call 07700 900123 or write to a@example.com. Open since 2019.",
      ),
    ).toBe("Call [phone number] or write to [email]. Open since 2019.");
    expect(withoutContactDetails("One page is enough.")).toBe(
      "One page is enough.",
    );
  });
});

describe("profileFreeText and profileWithoutContactDetails", () => {
  test("find them in the free text of Your info and take them out there", () => {
    const profile = fixtureProfile("career-changer");
    profile.notes = "Recruiters can reach me at a@example.com.";
    itemAt(profile.work).highlights.push("Answered calls on 07700 900123");

    const cleaned = profileWithoutContactDetails(profile);

    expect(findContactDetails(profileFreeText(profile).join("\n"))).toEqual({
      emails: ["a@example.com"],
      phoneNumbers: ["07700 900123"],
    });
    expect(cleaned.notes).toBe("Recruiters can reach me at [email].");
    expect(itemAt(cleaned.work).highlights.at(-1)).toBe(
      "Answered calls on [phone number]",
    );
    expect(cleaned.basics).toBe(profile.basics);
  });

  test("leave a missing note or description missing", () => {
    const profile = fixtureProfile("graduate");
    const education = itemAt(profile.education);
    const award = itemAt(profile.awards);
    Reflect.deleteProperty(education, "notes");
    Reflect.deleteProperty(award, "description");

    const cleaned = profileWithoutContactDetails(profile);

    expect(itemAt(cleaned.education)).not.toHaveProperty("notes");
    expect(itemAt(cleaned.awards)).not.toHaveProperty("description");
  });
});
