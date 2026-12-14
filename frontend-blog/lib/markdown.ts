import { marked } from "marked";

marked.setOptions({ gfm: true, breaks: true });

/**
 * Convert Markdown to the HTML string stored in a post's `content`.
 * Public post pages render that HTML with the `prose-blog` styles — so the
 * render path never changes, only the authoring input.
 */
export function markdownToHtml(md: string): string {
  return marked.parse(md, { async: false });
}
