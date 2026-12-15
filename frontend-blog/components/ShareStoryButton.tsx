"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { Share2, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { ibmPlexThaiLooped } from "@/lib/fonts";
import type { Tag } from "@/lib/api/types";
import { runShareOrDownload, selectCardVariant, storyFilename } from "@/lib/share-story";

// ── Props ───────────────────────────────────────────────────────────────────
interface ShareStoryButtonProps {
  title: string;
  excerpt: string;
  coverImage: string | null;
  tags: Tag[];
  slug: string;
}

type ButtonState = "idle" | "working" | "error";
type ToastKind = "success" | "error";

interface ToastState {
  kind: ToastKind;
  message: string;
}

// ── reduced-motion (useSyncExternalStore — no setState in effect) ─────────────
function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function reducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function useReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, reducedMotionSnapshot, () => false);
}

// ── Card geometry (hard-coded hex + px; §1) ──────────────────────────────────
const SAND = "#F5F3F2";
const DARK = "#2E2926";
const THAI_FONT = `${ibmPlexThaiLooped.style.fontFamily}, sans-serif`;

interface StoryCardProps {
  title: string;
  excerpt: string;
  tagName: string | null;
  /** data URL when a cover was inlined; null → Variant B. */
  coverDataUrl: string | null;
}

/** 1080×1920 brand card. px units + hard-coded hex only; serializes cleanly. */
function StoryCard({ title, excerpt, tagName, coverDataUrl }: StoryCardProps) {
  const hasCover = Boolean(coverDataUrl);

  // Vertical placement differs between variants (§1.2 vs §1.6).
  const tagTop = hasCover ? 1140 : 620;
  // Title shifts up when no tag chip (§1.4).
  const titleTop = hasCover ? (tagName ? 1232 : 1180) : tagName ? 712 : 620;

  const chip = tagName ? (
    <div
      style={{
        position: "absolute",
        top: tagTop,
        left: 96,
        display: "inline-flex",
        alignItems: "center",
        padding: "14px 32px",
        borderRadius: 9999,
        border: hasCover
          ? "1.5px solid rgba(245,243,242,0.45)"
          : "1.5px solid rgba(46,41,38,0.25)",
        background: hasCover ? "rgba(245,243,242,0.08)" : "rgba(46,41,38,0.05)",
        fontFamily: THAI_FONT,
        fontSize: 28,
        fontWeight: 500,
        letterSpacing: 0,
        color: hasCover ? SAND : DARK,
        lineHeight: 1,
      }}
    >
      {tagName}
    </div>
  ) : null;

  const titleColor = hasCover ? SAND : DARK;
  const footerPrimary = hasCover ? SAND : DARK;
  const footerDivider = hasCover ? "rgba(245,243,242,0.3)" : "rgba(46,41,38,0.25)";
  const footerSecondary = hasCover ? "rgba(245,243,242,0.7)" : "rgba(46,41,38,0.6)";

  return (
    <div
      aria-hidden="true"
      style={{
        position: "relative",
        width: 1080,
        height: 1920,
        overflow: "hidden",
        background: hasCover ? DARK : SAND,
      }}
    >
      {/* Layer 1 — cover image (Variant A only) */}
      {coverDataUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverDataUrl}
          alt=""
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            width: 1080,
            height: 1114,
            objectFit: "cover",
            objectPosition: "center",
          }}
        />
      )}

      {/* Layer 2 — scrim gradient (Variant A only; §1.2) */}
      {hasCover && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to top, #2E2926 0%, #2E2926 42%, rgba(46,41,38,0.92) 55%, rgba(46,41,38,0.55) 66%, rgba(46,41,38,0.0) 78%)",
          }}
        />
      )}

      {/* Layer 3 — content */}
      {chip}

      <div
        style={{
          position: "absolute",
          top: titleTop,
          left: 96,
          width: 888,
          display: "flex",
          flexDirection: "column",
          gap: 28,
        }}
      >
        <div
          style={{
            fontFamily: THAI_FONT,
            fontSize: 68,
            fontWeight: 700,
            lineHeight: 1.28,
            letterSpacing: 0,
            color: titleColor,
            wordBreak: "normal",
            overflowWrap: "normal",
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 3,
            overflow: "hidden",
          }}
        >
          {title}
        </div>
        {excerpt ? (
          <div
            style={{
              fontFamily: THAI_FONT,
              fontSize: 34,
              fontWeight: 400,
              lineHeight: 1.4,
              letterSpacing: 0,
              color: hasCover ? "rgba(245,243,242,0.85)" : "rgba(46,41,38,0.72)",
              wordBreak: "normal",
              overflowWrap: "normal",
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 2,
              overflow: "hidden",
            }}
          >
            {excerpt}
          </div>
        ) : null}
      </div>

      {/* Footer wordmark (§1.5) */}
      <div
        style={{
          position: "absolute",
          bottom: 250,
          left: 96,
          display: "flex",
          alignItems: "center",
          gap: 20,
          fontFamily: THAI_FONT,
        }}
      >
        <span
          style={{
            fontSize: 40,
            fontWeight: 700,
            color: footerPrimary,
            letterSpacing: "0.5px",
            lineHeight: 1,
          }}
        >
          ChevFy
        </span>
        <span
          style={{
            width: 1,
            height: 28,
            background: footerDivider,
          }}
        />
        <span
          style={{
            fontSize: 30,
            fontWeight: 400,
            color: footerSecondary,
            lineHeight: 1,
          }}
        >
          blog.chevfy.com
        </span>
      </div>
    </div>
  );
}

// ── Cover → data URL (§5.3). null on any failure → caller falls back to B. ────
async function coverToDataUrl(url: string): Promise<string | null> {
  try {
    // Cache-bust the request. Cloudflare's edge caches the R2 object and does
    // not vary on Origin, so a cached copy populated by a non-CORS request lacks
    // Access-Control-Allow-Origin — blocking this cross-origin fetch. A unique
    // query param forces a cache MISS, which returns the CORS header.
    const bust = `${url}${url.includes("?") ? "&" : "?"}cors=${Date.now()}`;
    const res = await fetch(bust, { mode: "cors", cache: "no-store" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// ── Fonts-ready gate (§5.2) ───────────────────────────────────────────────────
async function waitForFonts() {
  if (typeof document === "undefined" || !("fonts" in document)) return;
  try {
    await document.fonts.ready;
    await document.fonts.load(`700 68px ${ibmPlexThaiLooped.style.fontFamily}`);
  } catch {
    // Font load is best-effort; capture proceeds either way.
  }
}

// ── Render the off-screen card into a real node, then capture (§5.1) ──────────
async function captureCard(props: StoryCardProps): Promise<Blob> {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.position = "fixed";
  host.style.left = "-99999px";
  host.style.top = "0";
  host.style.width = "1080px";
  host.style.height = "1920px";
  host.style.pointerEvents = "none";
  document.body.appendChild(host);

  const root = createRoot(host);

  try {
    await new Promise<void>((resolve) => {
      root.render(<StoryCard {...props} />);
      // Allow React to commit + the (already-inlined data-URL) image to paint.
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

    await waitForFonts();

    const { toBlob } = await import("html-to-image");
    const node = host.firstElementChild as HTMLElement;
    const blob = await toBlob(node, {
      width: 1080,
      height: 1920,
      pixelRatio: 1,
      cacheBust: true,
    });
    if (!blob) throw new Error("toBlob returned null");
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}

// ── Component ─────────────────────────────────────────────────────────────────
export function ShareStoryButton({ title, excerpt, coverImage, tags, slug }: ShareStoryButtonProps) {
  const [state, setState] = useState<ButtonState>("idle");
  const [toast, setToast] = useState<ToastState | null>(null);
  const reduceMotion = useReducedMotion();
  const errorIconTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tagName = tags[0]?.name ?? null;

  function showToast(next: ToastState) {
    setToast(next);
  }

  function flashErrorIcon() {
    setState("error");
    if (errorIconTimer.current) clearTimeout(errorIconTimer.current);
    errorIconTimer.current = setTimeout(() => setState("idle"), 1500);
  }

  async function onShare() {
    if (state === "working") return;
    setState("working");
    setToast(null);

    try {
      const coverDataUrl = coverImage ? await coverToDataUrl(coverImage) : null;
      // Variant A requires a successfully inlined cover; otherwise Variant B (§1.6).
      const useCover = selectCardVariant(coverDataUrl) === "A" ? coverDataUrl : null;
      const blob = await captureCard({ title, excerpt, tagName, coverDataUrl: useCover });

      const file = new File([blob], storyFilename(slug), { type: "image/png" });

      const outcome = await runShareOrDownload(file, title, slug, {
        navigator: typeof navigator !== "undefined" ? navigator : undefined,
        share: (f, t) => navigator.share({ files: [f], title: t }),
        download: (f, filename) => {
          const objectUrl = URL.createObjectURL(f);
          const a = document.createElement("a");
          a.href = objectUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(objectUrl);
        },
      });

      if (outcome.kind === "error") {
        flashErrorIcon();
        showToast({ kind: "error", message: "สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง" });
        return;
      }

      setState("idle");
      if (outcome.kind === "downloaded") {
        showToast({
          kind: "success",
          message: "บันทึกรูปแล้ว — อัปโหลดขึ้น Story ได้เลย",
        });
      }
      // "shared" and "aborted" → idle, no toast (OS sheet is the feedback, §5.5).
    } catch {
      flashErrorIcon();
      showToast({
        kind: "error",
        message: "สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง",
      });
    }
  }

  const working = state === "working";

  let icon;
  let label;
  if (working) {
    icon = (
      <Loader2 size={16} strokeWidth={1.75} className={reduceMotion ? "" : "animate-spin"} />
    );
    label = "กำลังสร้าง…";
  } else if (state === "error") {
    icon = <AlertCircle size={16} strokeWidth={1.75} />;
    label = "แชร์เป็น Story";
  } else {
    icon = <Share2 size={16} strokeWidth={1.75} />;
    label = "แชร์เป็น Story";
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void onShare()}
        disabled={working}
        aria-label="แชร์บทความนี้เป็น Story"
        aria-busy={working}
        className={[
          "relative inline-flex items-center justify-center gap-1.5",
          "min-h-[44px] px-3.5 py-1.5 rounded-full text-xs font-medium",
          "border border-[#2E2926]/15 dark:border-[#F5F3F2]/15",
          "text-[#2E2926]/70 dark:text-[#F5F3F2]/70",
          "transition-colors duration-200",
          "hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40",
          "hover:text-[#2E2926] dark:hover:text-[#F5F3F2]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E2926] dark:focus-visible:outline-[#F5F3F2]",
          "active:scale-[0.97] transition-transform motion-reduce:active:scale-100",
          "motion-reduce:transition-none",
          working ? "opacity-80 pointer-events-none" : "cursor-pointer",
        ].join(" ")}
      >
        {icon}
        <span>{label}</span>
      </button>

      {toast && (
        <ShareToast
          toast={toast}
          reduceMotion={reduceMotion}
          onDismiss={() => setToast(null)}
        />
      )}
    </>
  );
}

// ── Toast (§3) ────────────────────────────────────────────────────────────────
function ShareToast({
  toast,
  reduceMotion,
  onDismiss,
}: {
  toast: ToastState;
  reduceMotion: boolean;
  onDismiss: () => void;
}) {
  // Auto-dismiss + Esc, wired via a callback ref (no setState-in-effect).
  const setNode = (node: HTMLDivElement | null) => {
    if (!node) return;
    const timer = setTimeout(() => onDismiss(), 4000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    // Clean up when the node is detached (toast replaced/removed).
    const observer = new MutationObserver(() => {
      if (!node.isConnected) {
        clearTimeout(timer);
        window.removeEventListener("keydown", onKey);
        observer.disconnect();
      }
    });
    if (node.parentElement) {
      observer.observe(node.parentElement, { childList: true });
    }
  };

  const success = toast.kind === "success";

  return (
    <div
      ref={setNode}
      role={success ? undefined : "alert"}
      aria-live={success ? "polite" : undefined}
      onClick={onDismiss}
      style={{
        animation: reduceMotion
          ? "shareToastFade 250ms cubic-bezier(0.16,1,0.3,1)"
          : "shareToastIn 400ms cubic-bezier(0.16,1,0.3,1)",
      }}
      className={[
        "fixed bottom-6 left-1/2 -translate-x-1/2 z-50",
        "inline-flex items-center gap-2 cursor-pointer select-none",
        "rounded-full px-5 py-2.5 text-sm shadow-lg",
        success
          ? "bg-[#2E2926] text-[#F5F3F2] dark:bg-[#F5F3F2] dark:text-[#2E2926]"
          : "bg-[#9B2C2C] text-[#F5F3F2]",
      ].join(" ")}
    >
      {success ? (
        <CheckCircle2 size={16} strokeWidth={1.75} />
      ) : (
        <AlertCircle size={16} strokeWidth={1.75} />
      )}
      <span>{toast.message}</span>
    </div>
  );
}
