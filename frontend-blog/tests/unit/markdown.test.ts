import { describe, it, expect } from "vitest";
import { markdownToHtml } from "@/lib/markdown";

describe("markdownToHtml", () => {
  it("converts a heading to an <h2>", () => {
    expect(markdownToHtml("## หัวข้อ")).toContain("<h2");
  });

  it("converts bold and inline code", () => {
    const html = markdownToHtml("**หนา** กับ `code`");
    expect(html).toContain("<strong>หนา</strong>");
    expect(html).toContain("<code>code</code>");
  });

  it("converts fenced code blocks to <pre><code>", () => {
    const html = markdownToHtml("```ts\nconst x = 1;\n```");
    expect(html).toContain("<pre>");
    expect(html).toContain("<code");
    expect(html).toContain("const x = 1;");
  });

  it("passes raw HTML through (seed posts are HTML)", () => {
    const html = markdownToHtml("<h2>มีอยู่แล้ว</h2>\n<p>ย่อหน้า</p>");
    expect(html).toContain("<h2>มีอยู่แล้ว</h2>");
    expect(html).toContain("<p>ย่อหน้า</p>");
  });

  it("returns an empty string for empty input", () => {
    expect(markdownToHtml("")).toBe("");
  });
});
