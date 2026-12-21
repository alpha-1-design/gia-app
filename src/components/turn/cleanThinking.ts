/** Strips reasoning tags that leak through streaming/parsers. */
export function cleanThinking(text: string | undefined | null): string {
  if (!text) return '';
  return text
    .replace(/<\/?thinking>/gi, '')
    .replace(/<\/?response>/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}
