import { describe, it, expect } from "vitest";
import {
  validatePostWriteBody,
  MAX_TITLE_LEN,
  MAX_EXCERPT_LEN,
  MAX_MARKDOWN_LEN,
  MAX_META_DESC_LEN,
  MAX_URL_LEN,
  MAX_TAG_NAME_LEN,
} from "@/lib/api/validation";

function fieldErrors(body: Record<string, unknown>) {
  const r = validatePostWriteBody(body);
  if (r.ok) throw new Error("expected validation to fail");
  return r.errors.map((e) => e.field);
}

describe("validatePostWriteBody — happy path & normalization", () => {
  it("accepts a minimal valid body and derives slug from title", () => {
    const r = validatePostWriteBody({ title: "Hello World" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.slug).toBe("hello-world");
      expect(r.data.excerpt).toBe("");
      expect(r.data.content_markdown).toBe("");
      expect(r.data.status).toBeUndefined();
    }
  });

  it("blank/empty optional strings normalize: excerpt/markdown -> '', urls/meta -> null", () => {
    const r = validatePostWriteBody({
      title: "T",
      excerpt: "   ",
      content_markdown: "",
      cover_image: "",
      og_image: "",
      meta_description: "",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.excerpt).toBe("");
      expect(r.data.content_markdown).toBe("");
      expect(r.data.cover_image).toBeNull();
      expect(r.data.og_image).toBeNull();
      expect(r.data.meta_description).toBeNull();
    }
  });

  it("ignores a client-sent content_html field (never accepted)", () => {
    const r = validatePostWriteBody({
      title: "T",
      content_html: "<script>alert(1)</script>",
    } as Record<string, unknown>);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.data as unknown as Record<string, unknown>).content_html).toBeUndefined();
    }
  });

  it("dedupes tags by slug, drops empties, and keeps first display form", () => {
    const r = validatePostWriteBody({
      title: "T",
      // "Next.js" and "  Next.js  " both slugify to "nextjs" -> one entry;
      // "" dropped; "React" distinct. ("next-js" keeps its dash -> distinct slug.)
      tags: ["Next.js", "  Next.js  ", "", "React"],
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const slugs = r.data.tags.map((t) => t.slug);
      expect(slugs).toEqual(["nextjs", "react"]);
      expect(r.data.tags[0].name).toBe("Next.js");
    }
  });

  it("accepts a valid absolute https cover_image URL", () => {
    const r = validatePostWriteBody({
      title: "T",
      cover_image: "https://example.com/a.png",
    });
    expect(r.ok).toBe(true);
  });
});

describe("validatePostWriteBody — rejections (422 fields)", () => {
  it("missing title", () => {
    expect(fieldErrors({})).toContain("title");
  });

  it("blank title", () => {
    expect(fieldErrors({ title: "   " })).toContain("title");
  });

  it("over-length title", () => {
    expect(fieldErrors({ title: "x".repeat(MAX_TITLE_LEN + 1) })).toContain(
      "title",
    );
  });

  it("over-length excerpt", () => {
    expect(
      fieldErrors({ title: "T", excerpt: "x".repeat(MAX_EXCERPT_LEN + 1) }),
    ).toContain("excerpt");
  });

  it("over-length content_markdown", () => {
    expect(
      fieldErrors({
        title: "T",
        content_markdown: "x".repeat(MAX_MARKDOWN_LEN + 1),
      }),
    ).toContain("content_markdown");
  });

  it("over-length meta_description", () => {
    expect(
      fieldErrors({
        title: "T",
        meta_description: "x".repeat(MAX_META_DESC_LEN + 1),
      }),
    ).toContain("meta_description");
  });

  it("invalid (non-http) cover_image URL", () => {
    expect(
      fieldErrors({ title: "T", cover_image: "javascript:alert(1)" }),
    ).toContain("cover_image");
  });

  it("over-length cover_image URL", () => {
    const longUrl = "https://e.com/" + "a".repeat(MAX_URL_LEN);
    expect(fieldErrors({ title: "T", cover_image: longUrl })).toContain(
      "cover_image",
    );
  });

  it("invalid slug with illegal chars (does not slugify-match itself)", () => {
    expect(fieldErrors({ title: "T", slug: "Has Spaces" })).toContain("slug");
  });

  it("more than 20 tags", () => {
    const tags = Array.from({ length: 21 }, (_, i) => `tag${i}`);
    expect(fieldErrors({ title: "T", tags })).toContain("tags");
  });

  it("an over-length tag name flags tags[i]", () => {
    expect(
      fieldErrors({ title: "T", tags: ["x".repeat(MAX_TAG_NAME_LEN + 1)] }),
    ).toContain("tags[0]");
  });

  it("invalid status value", () => {
    expect(fieldErrors({ title: "T", status: "archived" })).toContain("status");
  });
});
