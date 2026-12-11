/**
 * Lightweight HTML → plain text converter for React Native.
 * Preserves paragraph breaks, list items, and line breaks.
 */
export function sanitizeHtml(html: string | undefined | null): string {
  if (!html) return "";

  let result = html;

  // Normalize whitespace within tags
  result = result.replace(/\s+/g, " ");

  // Convert block-level elements to newlines
  result = result.replace(/<br\s*\/?>/gi, "\n");
  result = result.replace(/<\/p>/gi, "\n\n");
  result = result.replace(/<\/div>/gi, "\n");
  result = result.replace(/<\/h[1-6]>/gi, "\n\n");

  // Convert list items to bullet points
  result = result.replace(/<li[^>]*>/gi, "\n• ");
  result = result.replace(/<\/li>/gi, "");

  // Remove all remaining HTML tags
  result = result.replace(/<[^>]*>/g, "");

  // Decode common HTML entities
  result = result
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&rsquo;/g, "\u2019")
    .replace(/&lsquo;/g, "\u2018")
    .replace(/&rdquo;/g, "\u201D")
    .replace(/&ldquo;/g, "\u201C")
    .replace(/&mdash;/g, "\u2014")
    .replace(/&ndash;/g, "\u2013")
    .replace(/&hellip;/g, "\u2026")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

  // Clean up whitespace
  result = result
    .replace(/ +/g, " ") // collapse multiple spaces
    .replace(/\n /g, "\n") // trim space after newline
    .replace(/ \n/g, "\n") // trim space before newline
    .replace(/\n{3,}/g, "\n\n") // max 2 consecutive newlines
    .trim();

  return result;
}
