export type Update<T> = (recipe: (value: T) => T) => void;

// optional fields drop their key when emptied, so "absent" never reads as blank text
export function emptyAsAbsent(value: string): string | undefined {
  return value === "" ? undefined : value;
}

type OptionalKey<T> = {
  [K in keyof T]-?: object extends Pick<T, K> ? K : never;
}[keyof T];

export function withOptional<T extends object, K extends OptionalKey<T>>(
  object: T,
  key: K,
  value: T[K] | undefined,
): T {
  const next = { ...object };
  if (value === undefined) {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- the key is typed
    delete next[key];
  } else {
    next[key] = value;
  }
  return next;
}

export function moveItem<T>(
  items: readonly T[],
  from: number,
  to: number,
): T[] {
  if (to < 0 || to >= items.length) return [...items];
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}
