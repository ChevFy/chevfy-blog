"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { PostEditor } from "@/components/admin/PostEditor";
import { ApiError, getPost, type AdminPost } from "@/lib/admin-store";

type LoadState =
  | { status: "loading"; id: string }
  | { status: "ready"; id: string; post: AdminPost }
  | { status: "not_found"; id: string }
  | { status: "error"; id: string; message: string };

export function EditPostClient() {
  const params = useParams<{ id: string }>();
  const postId = params.id;

  const [loadState, setLoadState] = useState<LoadState>({
    status: "loading",
    id: postId,
  });

  useEffect(() => {
    const controller = new AbortController();

    getPost(postId, controller.signal)
      .then((post) => {
        if (controller.signal.aborted) return;
        if (post) {
          setLoadState({ status: "ready", id: postId, post });
        } else {
          setLoadState({ status: "not_found", id: postId });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof ApiError
            ? err.detail
            : err instanceof Error
              ? err.message
              : "โหลดบทความไม่สำเร็จ";
        setLoadState({ status: "error", id: postId, message });
      });

    return () => controller.abort();
  }, [postId]);

  const effectiveState: LoadState =
    loadState.id === postId ? loadState : { status: "loading", id: postId };

  if (effectiveState.status === "loading") {
    return (
      <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816]">
        <AdminHeader />
        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60">
            กำลังโหลดบทความ...
          </p>
        </main>
      </div>
    );
  }

  if (effectiveState.status === "error") {
    return (
      <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816]">
        <AdminHeader />
        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-sm text-red-500">{effectiveState.message}</p>
          <Link
            href="/admin"
            className="mt-3 text-xs text-[#2E2926] dark:text-[#F5F3F2] underline underline-offset-2"
          >
            กลับแผงควบคุม
          </Link>
        </main>
      </div>
    );
  }

  if (effectiveState.status === "not_found") {
    return (
      <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816]">
        <AdminHeader />
        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60">
            ไม่พบบทความนี้
          </p>
          <Link
            href="/admin"
            className="mt-3 text-xs text-[#2E2926] dark:text-[#F5F3F2] underline underline-offset-2"
          >
            กลับแผงควบคุม
          </Link>
        </main>
      </div>
    );
  }

  return <PostEditor key={effectiveState.post.id} post={effectiveState.post} />;
}
