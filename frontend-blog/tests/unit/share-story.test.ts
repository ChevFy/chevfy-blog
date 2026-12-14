import { describe, it, expect, vi } from "vitest";
import {
  selectCardVariant,
  storyFilename,
  canShareFile,
  isShareAbort,
  runShareOrDownload,
  type ShareDeps,
} from "@/lib/share-story";

function fakeFile(): File {
  return new File([new Uint8Array([1, 2, 3])], "x.png", { type: "image/png" });
}

describe("selectCardVariant — no-cover → Variant B fallback", () => {
  it("returns A when a cover data URL is present", () => {
    expect(selectCardVariant("data:image/png;base64,AAAA")).toBe("A");
  });

  it("returns B when the cover is null (missing or failed fetch)", () => {
    expect(selectCardVariant(null)).toBe("B");
  });

  it("returns B when the cover is undefined", () => {
    expect(selectCardVariant(undefined)).toBe("B");
  });

  it("returns B for an empty string (empty coverImage)", () => {
    expect(selectCardVariant("")).toBe("B");
  });
});

describe("storyFilename", () => {
  it("builds chevfy-<slug>-story.png", () => {
    expect(storyFilename("getting-started-nextjs-15")).toBe(
      "chevfy-getting-started-nextjs-15-story.png",
    );
  });
});

describe("canShareFile", () => {
  it("true when navigator.canShare returns true (mobile/share-capable)", () => {
    const nav = { canShare: vi.fn(() => true) } as unknown as Navigator;
    expect(canShareFile(nav, fakeFile())).toBe(true);
    expect(nav.canShare).toHaveBeenCalledWith({ files: [expect.any(File)] });
  });

  it("false when navigator.canShare returns false (desktop/no file-share)", () => {
    const nav = { canShare: vi.fn(() => false) } as unknown as Navigator;
    expect(canShareFile(nav, fakeFile())).toBe(false);
  });

  it("false when navigator has no canShare", () => {
    expect(canShareFile({} as Navigator, fakeFile())).toBe(false);
  });

  it("false when navigator is undefined", () => {
    expect(canShareFile(undefined, fakeFile())).toBe(false);
  });
});

describe("isShareAbort", () => {
  it("true for a DOMException AbortError", () => {
    expect(isShareAbort(new DOMException("cancelled", "AbortError"))).toBe(true);
  });

  it("false for a generic error", () => {
    expect(isShareAbort(new Error("boom"))).toBe(false);
  });

  it("false for a non-abort DOMException", () => {
    expect(isShareAbort(new DOMException("nope", "NotAllowedError"))).toBe(false);
  });
});

describe("runShareOrDownload — platform branch", () => {
  const file = fakeFile();
  const slug = "getting-started-nextjs-15";

  it("mobile/share-capable: calls navigator.share with the file, no download", async () => {
    const share = vi.fn(async () => {});
    const download = vi.fn();
    const deps: ShareDeps = {
      navigator: { canShare: vi.fn(() => true) } as unknown as Navigator,
      share,
      download,
    };

    const outcome = await runShareOrDownload(file, "เริ่มต้น Next.js", slug, deps);

    expect(outcome).toEqual({ kind: "shared" });
    expect(share).toHaveBeenCalledWith(file, "เริ่มต้น Next.js");
    expect(download).not.toHaveBeenCalled();
  });

  it("desktop/no file-share: triggers a download with chevfy-<slug>-story.png, no share", async () => {
    const share = vi.fn(async () => {});
    const download = vi.fn();
    const deps: ShareDeps = {
      navigator: { canShare: vi.fn(() => false) } as unknown as Navigator,
      share,
      download,
    };

    const outcome = await runShareOrDownload(file, "เริ่มต้น Next.js", slug, deps);

    expect(outcome).toEqual({ kind: "downloaded" });
    expect(download).toHaveBeenCalledWith(file, "chevfy-getting-started-nextjs-15-story.png");
    expect(share).not.toHaveBeenCalled();
  });

  it("AbortError from navigator.share is swallowed (aborted, NOT error), no download", async () => {
    const share = vi.fn(async () => {
      throw new DOMException("user cancelled", "AbortError");
    });
    const download = vi.fn();
    const deps: ShareDeps = {
      navigator: { canShare: vi.fn(() => true) } as unknown as Navigator,
      share,
      download,
    };

    const outcome = await runShareOrDownload(file, "t", slug, deps);

    expect(outcome).toEqual({ kind: "aborted" });
    expect(download).not.toHaveBeenCalled();
  });

  it("a real share failure maps to error", async () => {
    const share = vi.fn(async () => {
      throw new Error("share backend exploded");
    });
    const deps: ShareDeps = {
      navigator: { canShare: vi.fn(() => true) } as unknown as Navigator,
      share,
      download: vi.fn(),
    };

    const outcome = await runShareOrDownload(file, "t", slug, deps);
    expect(outcome).toEqual({ kind: "error" });
  });

  it("a download failure maps to error", async () => {
    const deps: ShareDeps = {
      navigator: { canShare: vi.fn(() => false) } as unknown as Navigator,
      share: vi.fn(async () => {}),
      download: vi.fn(() => {
        throw new Error("no disk");
      }),
    };

    const outcome = await runShareOrDownload(file, "t", slug, deps);
    expect(outcome).toEqual({ kind: "error" });
  });
});
