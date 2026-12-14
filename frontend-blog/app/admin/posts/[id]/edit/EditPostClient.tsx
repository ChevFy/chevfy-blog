"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { PostEditor } from "@/components/admin/PostEditor";
import { useAdminPosts } from "@/lib/admin-store";

export function EditPostClient() {
  const params = useParams<{ id: string }>();
  const posts = useAdminPosts();
  const post = posts.find((p) => p.id === params.id);

  if (!post) {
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

  return <PostEditor post={post} />;
}
