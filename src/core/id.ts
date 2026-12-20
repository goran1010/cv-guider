import * as z from "zod";

export const PROFILE_ITEM_PREFIXES = [
  "work",
  "proj",
  "edu",
  "cert",
  "award",
  "vol",
  "lang",
  "skill",
] as const;

export const ID_PREFIXES = [
  ...PROFILE_ITEM_PREFIXES,
  "res",
  "gl",
  "rec",
  "draft",
] as const;

export type IdPrefix = (typeof ID_PREFIXES)[number];
export type ProfileItemPrefix = (typeof PROFILE_ITEM_PREFIXES)[number];

const SUFFIX_LENGTH = 8;
const SUFFIX_SPACE = 36n ** BigInt(SUFFIX_LENGTH);

export function newId(prefix: IdPrefix): string {
  const [high = 0, low = 0] = crypto.getRandomValues(new Uint32Array(2));
  // 64 random bits modulo 36^8: the bias is under one in six million, irrelevant for IDs
  const value = ((BigInt(high) << 32n) | BigInt(low)) % SUFFIX_SPACE;
  return `${prefix}_${value.toString(36).padStart(SUFFIX_LENGTH, "0")}`;
}

export function idSchema(...prefixes: [IdPrefix, ...IdPrefix[]]) {
  const pattern = new RegExp(
    `^(?:${prefixes.join("|")})_[0-9a-z]{${String(SUFFIX_LENGTH)}}$`,
  );
  const expected = prefixes.map((prefix) => `${prefix}_`).join(" or ");
  // a refinement rather than .regex(), for the same reason as textSchema
  return z.string().refine((value) => pattern.test(value), {
    error: `Expected an ID starting with ${expected}`,
  });
}

const ANY_ID = new RegExp(
  `\\b(?:${ID_PREFIXES.join("|")})_[0-9a-z]{${String(SUFFIX_LENGTH)}}\\b`,
  "g",
);

export function idsIn(text: string): string[] {
  return text.match(ANY_ID) ?? [];
}

export function replaceIds(
  text: string,
  names: ReadonlyMap<string, string>,
): string {
  return text.replaceAll(ANY_ID, (id) => names.get(id) ?? id);
}

export const profileItemIdSchema = idSchema(...PROFILE_ITEM_PREFIXES);

export function uniqueIdList<Item extends z.ZodType<{ id: string }>>(
  item: Item,
) {
  return z.array(item).check((ctx) => {
    const seen = new Set<string>();
    ctx.value.forEach(({ id }, index) => {
      if (seen.has(id)) {
        ctx.issues.push({
          code: "custom",
          message: `Duplicate ID ${id}`,
          path: [index, "id"],
          input: id,
        });
      }
      seen.add(id);
    });
  });
}
