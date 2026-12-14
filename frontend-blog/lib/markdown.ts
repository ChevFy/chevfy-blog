import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

marked.setOptions({ gfm: true, breaks: true });

/**
 * Server-side sanitize allowlist for stored post HTML.
 *
 * The admin authors Markdown (and may embed raw HTML, which `marked` passes
 * through). That HTML is derived server-side and served verbatim into
 * `dangerouslySetInnerHTML` on public pages — so it MUST be sanitized here to
 * prevent stored XSS (`<script>`, `onerror=`, `javascript:` URLs, etc.).
 *
 * The allowlist covers exactly the prose tags the `prose-blog` styles target
 * plus fenced-code output (`pre`/`code` with a language class), so the
 * HTML-authored seed posts still round-trip losslessly.
 */
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "h1", "h2", "h3", "h4", "h5", "h6",
    "p", "a", "ul", "ol", "li", "blockquote",
    "strong", "em", "del", "s", "code", "pre", "br", "hr",
    "img", "figure", "figcaption",
    "table", "thead", "tbody", "tfoot", "tr", "th", "td",
    "span", "div",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "title", "width", "height"],
    code: ["class"],
    pre: ["class"],
    span: ["class"],
    div: ["class"],
    th: ["colspan", "rowspan", "align"],
    td: ["colspan", "rowspan", "align"],
  },
  // Only safe URL schemes; drops javascript:/data: on href and non-image src.
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https", "data"] },
  // Force external links safe.
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
  },
};

/**
 * Convert Markdown to the sanitized HTML string stored in a post's `content`.
 * Public post pages render that HTML with the `prose-blog` styles — the render
 * path never changes, only the authoring input. Sanitization runs server-side
 * at write time so no untrusted markup is ever persisted or served.
 */
export function markdownToHtml(md: string): string {
  const raw = marked.parse(md, { async: false });
  return sanitizeHtml(raw, SANITIZE_OPTIONS);
}
