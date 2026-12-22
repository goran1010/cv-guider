function blockContent(message: string, tag: string): unknown {
  const match = new RegExp(`<${tag}>\\n(.*)\\n</${tag}>`).exec(message);
  if (match?.[1] === undefined) throw new Error(`No ${tag} block`);
  return JSON.parse(match[1]);
}

export { blockContent };
