"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, Upload, X } from "lucide-react";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { markdownToHtml } from "@/lib/markdown";
import {
  ApiError,
  createPost,
  updatePost,
  uploadCoverImage,
  slugify,
  type AdminPost,
  type PostInput,
  type PostStatus,
} from "@/lib/admin-store";

const AVAILABLE_TAGS = [
  "Next.js",
  "React",
  "Web Dev",
  "TypeScript",
  "Programming",
  "CSS",
  "Design",
  "Tailwind",
  "Python",
  "FastAPI",
  "Docker",
  "Cloud",
  "Cloudflare",
  "Git",
  "DevOps",
] as const;

interface PostEditorProps {
  /** Existing post for edit mode; omit for a new post. */
  post?: AdminPost;
}

function formatUploadError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 413) {
      return "ไฟล์มีขนาดใหญ่เกินกำหนด (สูงสุด 5 MB)";
    }
    if (err.status === 415) {
      return "ไม่รองรับไฟล์ประเภทนี้ รองรับเฉพาะ JPEG, PNG, GIF และ WebP";
    }
    if (err.status === 422) {
      const firstField = err.fieldErrors?.[0]?.message;
      return firstField
        ? `ข้อมูลไฟล์ไม่ถูกต้อง: ${firstField}`
        : "กรุณาเลือกไฟล์รูปภาพที่ถูกต้อง (ไฟล์ต้องไม่ว่างเปล่า)";
    }
    if (err.status === 401 || err.status === 403) {
      return "ไม่มีสิทธิ์อัปโหลดรูปภาพ กรุณาเข้าสู่ระบบใหม่";
    }
    return err.detail || "อัปโหลดรูปภาพไม่สำเร็จ";
  }
  return "อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
}

function formatSaveError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409) {
      return "Slug นี้ถูกใช้งานแล้ว กรุณาเปลี่ยนเป็นชื่ออื่น";
    }
    if (err.status === 422 && err.fieldErrors && err.fieldErrors.length > 0) {
      return err.fieldErrors
        .map((e) => `${e.field}: ${e.message}`)
        .join(" · ");
    }
    if (err.status === 401 || err.status === 403) {
      return "เซสชันหมดอายุหรือไม่มีสิทธิ์บันทึก กรุณาเข้าสู่ระบบใหม่";
    }
    return err.detail || "บันทึกบทความไม่สำเร็จ";
  }
  return "บันทึกบทความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
}

export function PostEditor({ post }: PostEditorProps) {
  const router = useRouter();
  const isEdit = Boolean(post);

  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugDirty, setSlugDirty] = useState(Boolean(post?.slug));
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [tags, setTags] = useState<string[]>(() =>
    post ? post.tags.map((t) => t.name) : [],
  );
  const [coverImage, setCoverImage] = useState(post?.coverImage ?? "");
  const [markdown, setMarkdown] = useState(post?.markdown ?? post?.content ?? "");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const status: PostStatus = post?.status ?? "draft";

  function onTitleChange(value: string) {
    setTitle(value);
    if (!slugDirty) setSlug(slugify(value));
  }

  function onAddTag(tag: string) {
    if (!tag || tags.includes(tag)) return;
    setTags((prev) => [...prev, tag]);
  }

  function onRemoveTag(tag: string) {
    setTags((prev) => prev.filter((t) => t !== tag));
  }

  async function onCoverFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || uploading) return;

    setUploading(true);
    setUploadError(null);
    try {
      const uploaded = await uploadCoverImage(file);
      setCoverImage(uploaded.url);
    } catch (err) {
      setUploadError(formatUploadError(err));
    } finally {
      setUploading(false);
    }
  }

  function build(nextStatus: PostStatus): PostInput {
    return {
      title: title.trim(),
      slug: (slug || slugify(title)).trim(),
      excerpt: excerpt.trim(),
      markdown,
      tags,
      coverImage: coverImage.trim() || null,
      status: nextStatus,
    };
  }

  async function save(nextStatus: PostStatus) {
    if (!title.trim() || saving || uploading) return;
    setSaving(true);
    setSaveError(null);
    try {
      const input = build(nextStatus);
      if (isEdit && post) {
        await updatePost(post.id, input);
      } else {
        await createPost(input);
      }
      router.push("/admin");
    } catch (err) {
      setSaveError(formatSaveError(err));
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 bg-white dark:bg-[#211E1B] px-3.5 py-2.5 text-sm text-[#2E2926] dark:text-[#F5F3F2] outline-none focus:border-[#2E2926]/50 dark:focus:border-[#F5F3F2]/50 transition-colors";
  const labelClass =
    "text-xs font-medium text-[#2E2926]/70 dark:text-[#F5F3F2]/70";

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300">
      <AdminHeader />

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs text-[#2E2926]/55 dark:text-[#F5F3F2]/55 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] mb-6 transition-colors"
        >
          <ArrowLeft size={13} />
          กลับแผงควบคุม
        </Link>

        <h1 className="text-[clamp(1.5rem,4vw,2.2rem)] font-black leading-tight tracking-tight text-[#2E2926] dark:text-[#F5F3F2] mb-8">
          {isEdit ? "แก้ไขบทความ" : "เขียนบทความใหม่"}
        </h1>

        <div className="flex flex-col gap-5">
          {/* Title */}
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>ชื่อบทความ</span>
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="เช่น เริ่มต้นกับ Next.js 16"
              className={inputClass}
            />
          </label>

          {/* Slug */}
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Slug (URL)</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#2E2926]/40 dark:text-[#F5F3F2]/40 flex-shrink-0">
                /blog/
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugDirty(true);
                }}
                placeholder="getting-started-nextjs-16"
                className={inputClass}
              />
            </div>
          </label>

          {/* Excerpt */}
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>คำโปรย (excerpt)</span>
            <textarea
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={2}
              placeholder="สรุปสั้นๆ ว่าบทความนี้เกี่ยวกับอะไร"
              className={`${inputClass} resize-y`}
            />
          </label>

          {/* Tags */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="post-tags" className={labelClass}>
              แท็ก
            </label>
            <select
              id="post-tags"
              value=""
              onChange={(e) => onAddTag(e.target.value)}
              className={inputClass}
            >
              <option value="">เลือกแท็ก...</option>
              {AVAILABLE_TAGS.map((tag) => (
                <option key={tag} value={tag} disabled={tags.includes(tag)}>
                  {tag}
                </option>
              ))}
            </select>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 bg-white dark:bg-[#211E1B] px-2.5 py-1 text-xs font-medium text-[#2E2926] dark:text-[#F5F3F2]"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => onRemoveTag(tag)}
                      aria-label={`ลบแท็ก ${tag}`}
                      className="text-[#2E2926]/45 dark:text-[#F5F3F2]/45 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Cover image */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className={labelClass}>รูปปก</span>
              {coverImage.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setCoverImage("");
                    setUploadError(null);
                  }}
                  disabled={uploading}
                  className="text-xs text-[#2E2926]/55 dark:text-[#F5F3F2]/55 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  ลบรูป
                </button>
              )}
            </div>
            <label
              className={`flex items-center justify-center gap-2 w-full rounded-lg border border-dashed border-[#2E2926]/20 dark:border-[#F5F3F2]/20 bg-white dark:bg-[#211E1B] px-3.5 py-4 text-sm text-[#2E2926]/70 dark:text-[#F5F3F2]/70 hover:border-[#2E2926]/50 dark:hover:border-[#F5F3F2]/50 focus-within:border-[#2E2926]/50 dark:focus-within:border-[#F5F3F2]/50 transition-colors ${
                uploading ? "opacity-50 pointer-events-none" : "cursor-pointer"
              }`}
            >
              <Upload size={15} className="text-[#2E2926]/50 dark:text-[#F5F3F2]/50" />
              <span>
                {uploading
                  ? "กำลังอัปโหลด..."
                  : coverImage.trim()
                    ? "เปลี่ยนรูปปก"
                    : "อัปโหลดรูปปก"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                disabled={uploading}
                onChange={(e) => void onCoverFileChange(e)}
                className="sr-only"
              />
            </label>
            {uploadError && (
              <p role="alert" className="text-xs text-red-500">
                {uploadError}
              </p>
            )}
            {coverImage.trim() && (
              <div className="relative mt-2 h-40 w-full rounded-lg overflow-hidden border border-black/6 dark:border-white/6">
                <Image
                  src={coverImage.trim()}
                  alt="ตัวอย่างรูปปก"
                  fill
                  sizes="(max-width: 768px) 100vw, 768px"
                  className="object-cover"
                  unoptimized
                />
              </div>
            )}
          </div>

          {/* Content — Markdown with live preview */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className={labelClass}>เนื้อหา (Markdown)</span>
              <div className="inline-flex rounded-lg border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 p-0.5 text-xs">
                {(["write", "preview"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`px-3 py-1 rounded-md font-medium transition-all ${
                      tab === t
                        ? "bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926]"
                        : "text-[#2E2926]/55 dark:text-[#F5F3F2]/55 hover:text-[#2E2926] dark:hover:text-[#F5F3F2]"
                    }`}
                  >
                    {t === "write" ? "เขียน" : "พรีวิว"}
                  </button>
                ))}
              </div>
            </div>

            {tab === "write" ? (
              <textarea
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                rows={18}
                placeholder={"## หัวข้อ\n\nย่อหน้า **ตัวหนา** กับ `code`\n\n```ts\nconst x = 1;\n```"}
                className={`${inputClass} resize-y font-mono text-[13px] leading-relaxed`}
              />
            ) : markdown.trim() ? (
              <div
                className="prose-blog min-h-[18rem] rounded-lg border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 bg-white dark:bg-[#211E1B] px-4 py-3"
                dangerouslySetInnerHTML={{ __html: markdownToHtml(markdown) }}
              />
            ) : (
              <div className="min-h-[18rem] rounded-lg border border-dashed border-[#2E2926]/15 dark:border-[#F5F3F2]/15 flex items-center justify-center text-sm text-[#2E2926]/40 dark:text-[#F5F3F2]/40">
                ยังไม่มีเนื้อหา
              </div>
            )}

            <span className="text-[11px] text-[#2E2926]/40 dark:text-[#F5F3F2]/40">
              เขียนเป็น Markdown — แปลงเป็น HTML อัตโนมัติตอนบันทึก (รองรับ HTML ดิบด้วย)
            </span>
          </div>
        </div>

        {saveError && (
          <p role="alert" className="mt-5 text-xs text-red-500">
            {saveError}
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 mt-8 pt-6 border-t border-[#2E2926]/8 dark:border-[#F5F3F2]/8">
          <span className="text-xs text-[#2E2926]/45 dark:text-[#F5F3F2]/45">
            สถานะปัจจุบัน: {status === "published" ? "เผยแพร่แล้ว" : "ฉบับร่าง"}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void save("draft")}
              disabled={!title.trim() || saving || uploading}
              className="h-10 px-4 rounded-full text-sm text-[#2E2926]/70 dark:text-[#F5F3F2]/70 border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 disabled:opacity-40 disabled:pointer-events-none transition-all"
            >
              {saving ? "กำลังบันทึก..." : "บันทึกฉบับร่าง"}
            </button>
            <button
              onClick={() => void save("published")}
              disabled={!title.trim() || saving || uploading}
              className="h-10 px-5 rounded-full text-sm font-medium text-white dark:text-[#2E2926] bg-[#2E2926] dark:bg-[#F5F3F2] hover:opacity-90 active:translate-y-px disabled:opacity-40 disabled:pointer-events-none transition-all"
            >
              {saving ? "กำลังบันทึก..." : "เผยแพร่"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
