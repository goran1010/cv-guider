export function counted(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? "" : "s"}`;
}

export function theCounted(count: number, noun: string): string {
  return count === 1 ? `the ${noun}` : `the ${counted(count, noun)}`;
}
