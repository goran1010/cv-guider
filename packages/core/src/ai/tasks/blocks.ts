// "<" is escaped so that text in the data can't close a block early
export function dataBlock(tag: string, value: unknown): string {
  return `<${tag}>\n${JSON.stringify(value).replaceAll("<", "\\u003c")}\n</${tag}>`;
}
