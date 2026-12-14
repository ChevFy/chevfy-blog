import { describe, it, expect } from "vitest";
import { readingTime, stripMarkup } from "@/lib/reading-time";

describe("readingTime", () => {
  it("returns at least 1 for empty input", () => {
    expect(readingTime("")).toBe(1);
  });

  it("returns 1 for a short string", () => {
    expect(readingTime("สวัสดี")).toBe(1);
  });

  it("returns 1 at exactly 1000 plain chars (ceil(1000/1000))", () => {
    expect(readingTime("x".repeat(1000))).toBe(1);
  });

  it("rolls over to 2 at 1001 plain chars", () => {
    expect(readingTime("x".repeat(1001))).toBe(2);
  });

  it("returns 3 for ~2500 plain chars", () => {
    expect(readingTime("ก".repeat(2500))).toBe(3);
  });

  it("counts visible text only — markdown markup is stripped before counting", () => {
    // 1000 heading-marked 'x' chars still count as 1000 visible chars
    const md = "# " + "x".repeat(1000);
    expect(readingTime(md)).toBe(1);
  });

  it("stripMarkup removes heading markers, links, images and code fences", () => {
    const plain = stripMarkup(
      "## Title\n\n[link](https://e.com) and ![alt](img.png)\n```js\ncode\n```",
    );
    expect(plain).not.toContain("#");
    expect(plain).not.toContain("https://e.com");
    expect(plain).not.toContain("```");
    expect(plain).toContain("link");
    expect(plain).toContain("alt");
    expect(plain).toContain("code");
  });
});
