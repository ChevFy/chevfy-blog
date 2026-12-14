/**
 * Pure decision logic for the "Share as Story" feature, extracted from
 * `components/ShareStoryButton.tsx` so the platform/share branch, card-variant
 * selection, and filename rules are unit-testable in isolation. No behavior
 * change vs. the inlined version — the component wires these to real
 * implementations (html-to-image capture, navigator.share, <a download>).
 */

/** Which card template to render. Variant B is the no-cover fallback (§1.6). */
export type CardVariant = "A" | "B";

/**
 * Card variant decision (§1.2 / §1.6). Variant A requires a successfully
 * inlined cover data URL; a null/empty cover (missing, or a failed fetch that
 * returned null) falls back to Variant B.
 */
export function selectCardVariant(coverDataUrl: string | null | undefined): CardVariant {
  return coverDataUrl ? "A" : "B";
}

/** Download filename for the generated PNG (§5.5). */
export function storyFilename(slug: string): string {
  return `chevfy-${slug}-story.png`;
}

/**
 * Whether the platform can share this file via the OS share sheet (§5.5).
 * Mobile / share-capable → true; desktop / no file-share → false.
 */
export function canShareFile(nav: Navigator | undefined, file: File): boolean {
  return Boolean(nav && typeof nav.canShare === "function" && nav.canShare({ files: [file] }));
}

/** Is this error a user-cancelled share? Those are NOT real errors (§5.5). */
export function isShareAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

/** Outcome of the share/download attempt; drives the component's post-state. */
export type ShareOutcome =
  | { kind: "shared" } // mobile share sheet resolved — no toast
  | { kind: "downloaded" } // desktop download — show success toast
  | { kind: "aborted" } // user cancelled the share sheet — silent, no error
  | { kind: "error" }; // real failure — error state + error toast

export interface ShareDeps {
  navigator: Navigator | undefined;
  /** Perform the OS share. Should reject with an AbortError if the user cancels. */
  share: (file: File, title: string) => Promise<void>;
  /** Trigger a browser download of the file. */
  download: (file: File, filename: string) => void;
}

/**
 * Platform branch (§5.5), extracted and dependency-injected. Given a captured
 * file, either shares it (mobile) or downloads it (desktop); swallows a
 * user-cancelled share as `aborted`, and reports any other throw as `error`.
 */
export async function runShareOrDownload(
  file: File,
  title: string,
  slug: string,
  deps: ShareDeps,
): Promise<ShareOutcome> {
  if (canShareFile(deps.navigator, file)) {
    try {
      await deps.share(file, title);
      return { kind: "shared" };
    } catch (err) {
      if (isShareAbort(err)) return { kind: "aborted" };
      return { kind: "error" };
    }
  }

  try {
    deps.download(file, storyFilename(slug));
    return { kind: "downloaded" };
  } catch {
    return { kind: "error" };
  }
}
