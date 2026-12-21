// a PDF states its number of pages at the root of its page tree, which the renderer
// writes uncompressed. Undefined when it isn't there
export async function pdfPageCount(pdf: Blob): Promise<number | undefined> {
  const count = /\/Type \/Pages\b[^>]*?\/Count (\d+)/.exec(await pdf.text());
  return count?.[1] === undefined ? undefined : Number(count[1]);
}
