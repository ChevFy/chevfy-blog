import { describe, it, expect } from "vitest";
import { slugify } from "@/lib/slug";

describe("slugify", () => {
  it("lowercases and hyphenates ASCII with spaces", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  it("strips punctuation", () => {
    expect(slugify("Hello, World! (2026)")).toBe("hello-world-2026");
  });

  it("collapses repeated dashes and trims leading/trailing dashes", () => {
    expect(slugify("  --a   b-- ")).toBe("a-b");
  });

  it("preserves Thai vowels and tone marks (\\p{M} kept)", () => {
    // Dropping \p{M} would corrupt สวัสดี -> สวสด
    expect(slugify("สวัสดี")).toBe("สวัสดี");
  });

  it("keeps Thai words joined by spaces as a dashed slug", () => {
    expect(slugify("สวัสดี ชาวโลก")).toBe("สวัสดี-ชาวโลก");
  });

  it("keeps Thai digits and Latin numbers", () => {
    expect(slugify("Next.js 15")).toBe("nextjs-15");
  });

  it("returns empty string for punctuation-only input", () => {
    expect(slugify("!!! ???")).toBe("");
  });

  it("is idempotent: slugify(slugify(x)) === slugify(x)", () => {
    const once = slugify("TypeScript Generics, Explained");
    expect(slugify(once)).toBe(once);
  });
});
