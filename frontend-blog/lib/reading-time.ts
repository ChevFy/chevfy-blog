/**
 * Strip Markdown and HTML markup to plain visible text, then compute
 * reading_time = max(1, ceil(plainTextLength / 1000)).
 *
 * Thai has no word spaces, so we count visible characters rather than words.
 */
export function stripMarkup(contentMarkdown: string): string {
  return contentMarkdown
    // Remove HTML comments
    .replace(/<!--[\s\S]*?-->/g, " ")
    // Remove script/style blocks entirely
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    // Strip fenced code block delimiters while keeping code text
    .replace(/```[^\n]*\n?/g, " ")
    // Markdown images: ![alt](url) -> alt
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    // Markdown links: [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    // Remove HTML tags
    .replace(/<[^>]+>/g, " ")
    // Remove horizontal rules
    .replace(/^\s*([-*_])\1{2,}\s*$/gm, " ")
    // Remove ATX heading markers, blockquotes, and list markers
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+\.\s+)/gm, "")
    // Remove inline markdown punctuation (` ** __ * _ ~~)
    .replace(/[`*_~]+/g, "")
    // Decode common HTML entities to single characters
    .replace(/&nbsp;/gi, " ")
    .replace(/&(?:lt|gt|amp|quot|#39|#x27);/gi, " ")
    // Collapse whitespace
    .replace(/\s+/g, " ")
    .trim();
}

export function readingTime(contentMarkdown: string): number {
  const plainTextLength = stripMarkup(contentMarkdown).length;
  return Math.max(1, Math.ceil(plainTextLength / 1000));
}
