"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, Eye, EyeOff, FileText } from "lucide-react";
import { AdminHeader } from "@/components/admin/AdminHeader";
import {
  useAdminPosts,
  useAdminPostsStatus,
  refreshAdminPosts,
  deletePost,
  togglePublish,
  ApiError,
  type AdminPost,
} from "@/lib/admin-store";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("th-TH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function StatusPill({ status }: { status: AdminPost["status"] }) {
  const published = status === "published";
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium rounded-full px-2.5 py-0.5 border ${
        published
          ? "text-green-700 dark:text-green-400 border-green-600/25 bg-green-500/10"
          : "text-[#2E2926]/55 dark:text-[#F5F3F2]/55 border-[#2E2926]/15 dark:border-[#F5F3F2]/15"
      }`}
    >
      {published ? "เผยแพร่แล้ว" : "ฉบับร่าง"}
    </span>
  );
}

export function Dashboard() {
  const posts = useAdminPosts();
  const { loading, error, loaded } = useAdminPostsStatus();
  const [pendingDelete, setPendingDelete] = useState<AdminPost | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const publishedCount = posts.filter((p) => p.status === "published").length;
  const draftCount = posts.length - publishedCount;

  async function onTogglePublish(post: AdminPost) {
    if (busyId) return;
    setBusyId(post.id);
    setActionError(null);
    try {
      await togglePublish(post.id, post.status);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.detail : "เปลี่ยนสถานะบทความไม่สำเร็จ",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function onConfirmDelete() {
    if (!pendingDelete || busyId) return;
    const target = pendingDelete;
    setBusyId(target.id);
    setActionError(null);
    try {
      await deletePost(target.id);
      setPendingDelete(null);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.detail : "ลบบทความไม่สำเร็จ",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300">
      <AdminHeader />

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">
        {/* Header row */}
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-[clamp(1.6rem,4vw,2.4rem)] font-black leading-tight tracking-tight text-[#2E2926] dark:text-[#F5F3F2]">
              บทความทั้งหมด
            </h1>
            <p className="mt-1 text-sm text-[#2E2926]/55 dark:text-[#F5F3F2]/55">
              {posts.length} บทความ · {publishedCount} เผยแพร่ · {draftCount} ฉบับร่าง
            </p>
          </div>

          <Link
            href="/admin/posts/new"
            className="inline-flex items-center gap-1.5 h-10 rounded-full bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] text-sm font-medium px-4 hover:opacity-90 active:translate-y-px transition-all duration-300 flex-shrink-0"
          >
            <Plus size={15} />
            เขียนบทความใหม่
          </Link>
        </div>

        {(error || actionError) && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-xs text-red-600 dark:text-red-400"
          >
            <span>{actionError ?? error}</span>
            {error && (
              <button
                type="button"
                onClick={() => void refreshAdminPosts()}
                className="underline underline-offset-2 flex-shrink-0"
              >
                ลองใหม่
              </button>
            )}
          </div>
        )}

        {/* List */}
        {!loaded && loading ? (
          <div className="py-24 text-center rounded-2xl border border-dashed border-[#2E2926]/15 dark:border-[#F5F3F2]/15">
            <p className="text-sm text-[#2E2926]/55 dark:text-[#F5F3F2]/55">
              กำลังโหลดบทความ...
            </p>
          </div>
        ) : posts.length === 0 ? (
          <div className="py-24 text-center rounded-2xl border border-dashed border-[#2E2926]/15 dark:border-[#F5F3F2]/15">
            <FileText size={28} className="mx-auto text-[#2E2926]/30 dark:text-[#F5F3F2]/30" />
            <p className="mt-3 text-sm text-[#2E2926]/55 dark:text-[#F5F3F2]/55">
              ยังไม่มีบทความ
            </p>
            <Link
              href="/admin/posts/new"
              className="mt-3 inline-block text-xs text-[#2E2926] dark:text-[#F5F3F2] underline underline-offset-2"
            >
              เขียนบทความแรก
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {posts.map((post) => (
              <li
                key={post.id}
                className="group flex items-center gap-4 rounded-xl border border-black/6 dark:border-white/6 bg-white dark:bg-[#211E1B] px-5 py-4 hover:shadow-[0_6px_24px_rgba(46,41,38,0.08)] dark:hover:shadow-[0_6px_24px_rgba(0,0,0,0.35)] transition-all duration-300"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <StatusPill status={post.status} />
                    <h2 className="font-bold text-[15px] text-[#2E2926] dark:text-[#F5F3F2] truncate">
                      {post.title || "(ไม่มีชื่อ)"}
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-[#2E2926]/45 dark:text-[#F5F3F2]/45">
                    /{post.slug} · แก้ไขล่าสุด {formatDate(post.updatedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => void onTogglePublish(post)}
                    disabled={busyId === post.id}
                    title={post.status === "published" ? "เปลี่ยนเป็นฉบับร่าง" : "เผยแพร่"}
                    aria-label={post.status === "published" ? "เปลี่ยนเป็นฉบับร่าง" : "เผยแพร่"}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#2E2926]/50 dark:text-[#F5F3F2]/50 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] hover:bg-[#2E2926]/5 dark:hover:bg-[#F5F3F2]/5 disabled:opacity-40 transition-all"
                  >
                    {post.status === "published" ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  <Link
                    href={`/admin/posts/${post.id}/edit`}
                    title="แก้ไข"
                    aria-label="แก้ไข"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#2E2926]/50 dark:text-[#F5F3F2]/50 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] hover:bg-[#2E2926]/5 dark:hover:bg-[#F5F3F2]/5 transition-all"
                  >
                    <Pencil size={15} />
                  </Link>
                  <button
                    onClick={() => setPendingDelete(post)}
                    disabled={busyId === post.id}
                    title="ลบ"
                    aria-label="ลบ"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-red-500/70 hover:text-red-500 hover:bg-red-500/10 disabled:opacity-40 transition-all"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      {/* Delete confirm */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E2926]/40 backdrop-blur-sm px-6"
          onClick={() => !busyId && setPendingDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="ยืนยันการลบบทความ"
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#211E1B] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-base text-[#2E2926] dark:text-[#F5F3F2]">
              ลบบทความนี้?
            </h3>
            <p className="mt-1.5 text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 break-words">
              “{pendingDelete.title || "(ไม่มีชื่อ)"}” จะถูกลบถาวร ย้อนกลับไม่ได้
            </p>
            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setPendingDelete(null)}
                disabled={Boolean(busyId)}
                className="h-9 px-4 rounded-full text-sm text-[#2E2926]/70 dark:text-[#F5F3F2]/70 border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 disabled:opacity-40 transition-all"
              >
                ยกเลิก
              </button>
              <button
                onClick={() => void onConfirmDelete()}
                disabled={Boolean(busyId)}
                className="h-9 px-4 rounded-full text-sm font-medium text-white bg-red-500 hover:bg-red-600 active:translate-y-px disabled:opacity-50 transition-all"
              >
                {busyId ? "กำลังลบ..." : "ลบ"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
