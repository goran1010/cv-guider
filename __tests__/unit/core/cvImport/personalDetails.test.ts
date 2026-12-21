import { describe, expect, test } from "vitest";
import { takeOutPersonalDetails } from "../../../../src/core/cvImport/personalDetails.ts";

function cv(...lines: string[]): string {
  return lines.join("\n");
}

function millisecondsFor(text: string): number {
  const start = performance.now();
  takeOutPersonalDetails(text);
  return performance.now() - start;
}

describe("takeOutPersonalDetails", () => {
  test("puts a header into the basics and sends the rest", () => {
    expect(
      takeOutPersonalDetails(
        cv(
          "ADA WESTBROOK",
          "Junior Developer",
          "Leeds, UK | ada.westbrook@example.com | 07700 900143 | github.com/ada",
          "",
          "Projects",
          "Notes github.com/ada/notes",
        ),
      ),
    ).toEqual({
      basics: {
        name: "Ada Westbrook",
        email: "ada.westbrook@example.com",
        phone: "07700 900143",
        location: "Leeds, UK",
        links: [{ label: "GitHub", url: "https://github.com/ada" }],
      },
      text: "Junior Developer\n\nProjects\nNotes [link 1]",
      links: [
        {
          written: "github.com/ada/notes",
          url: "https://github.com/ada/notes",
        },
      ],
      heldBack: [],
    });
  });

  test("finds the name by the email when something else stands first", () => {
    const { basics, text } = takeOutPersonalDetails(
      cv(
        "CONTACT",
        "ana.jovic@example.com",
        "Portland, OR",
        "SKILLS",
        "Visual Basic",
        "Ana Jović",
        "Web Developer",
        "Thanks from a teacher: Ana Jović explains things well.",
      ),
    );

    expect(basics.name).toBe("Ana Jović");
    expect(basics.location).toBe("Portland, OR");
    expect(text).toBe(
      "CONTACT\n\nSKILLS\nVisual Basic\n\nWeb Developer\nThanks from a teacher: [name] explains things well.",
    );
  });

  test("takes the name from the top when no address has it", () => {
    expect(
      takeOutPersonalDetails(
        "Curriculum Vitae\nAda van Westbrook, Web Developer",
      ).basics.name,
    ).toBe("Ada van Westbrook");
  });

  test("leaves the name empty when there's none to be seen", () => {
    expect(
      takeOutPersonalDetails("Web Developer\nBuilt things for shops").basics
        .name,
    ).toBe("");
  });

  test("takes no employer further down for the name", () => {
    const { basics, text } = takeOutPersonalDetails(
      "Web Developer\nCook, Harbour Grill\n2015\nHarbour Grill",
    );

    expect(basics.name).toBe("");
    expect(text).toContain("Cook, Harbour Grill");
  });

  test("looks for the name that the person gave", () => {
    const { basics, text } = takeOutPersonalDetails(
      "Web Developer\nlovelace\nWork at Lovelace Labs",
      "Lovelace",
    );

    expect(basics.name).toBe("Lovelace");
    expect(text).toBe("Web Developer\n\nWork at [name] Labs");
  });

  test("holds back a street address, a date of birth and the like", () => {
    const { heldBack, text } = takeOutPersonalDetails(
      cv(
        "Address: 14 Example Street",
        "Date of birth 12/05/1996",
        "Nationality",
        "Belgian",
        "Address customer complaints within a day",
        "Gender studies at evening school",
      ),
    );

    expect(heldBack).toEqual([
      "Address: 14 Example Street",
      "Date of birth 12/05/1996",
      "Nationality",
      "Belgian",
    ]);
    expect(text).toBe(
      "Address customer complaints within a day\nGender studies at evening school",
    );
  });

  test("takes out every email and phone number, also somebody else's", () => {
    const { basics, text } = takeOutPersonalDetails(
      cv(
        "ada@example.com",
        "",
        "Work",
        "Till at a shop",
        "References",
        "My manager there is happy to talk about my work: sam@example.com or +44 7700 900321",
      ),
    );

    expect(basics.email).toBe("ada@example.com");
    expect(text).toBe(
      "Work\nTill at a shop\nReferences\nMy manager there is happy to talk about my work: [email] or [phone number]",
    );
  });

  test("keeps a contact line that says more than where the person lives", () => {
    expect(
      takeOutPersonalDetails(
        "Career changer from pharmacy looking for a first developer job, ada@example.com",
      ).text,
    ).toBe(
      "Career changer from pharmacy looking for a first developer job, [email]",
    );
  });

  test("stays quick on a long run of the same characters", () => {
    expect(millisecondsFor("a".repeat(60_000))).toBeLessThan(1_500);
    expect(millisecondsFor("a.".repeat(30_000))).toBeLessThan(1_500);
    expect(millisecondsFor("a-".repeat(30_000))).toBeLessThan(1_500);
    expect(millisecondsFor("A ".repeat(30_000))).toBeLessThan(1_500);
    expect(millisecondsFor("1 ".repeat(30_000))).toBeLessThan(1_500);
    expect(millisecondsFor(`a${" ".repeat(60_000)}b`)).toBeLessThan(1_500);
    expect(millisecondsFor("ab\n".repeat(20_000))).toBeLessThan(1_500);
  });
});
