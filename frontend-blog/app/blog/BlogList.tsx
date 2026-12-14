"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { PostCard, type Post, type Tag } from "@/components/PostCard";

interface BlogListProps {
  posts: Post[];
  allTags: Tag[];
}

function BlogListContent({
  posts,
  allTags,
  initialTagSlug,
}: BlogListProps & { initialTagSlug: string | null }) {
  const [activeTagSlug, setActiveTagSlug] = useState<string | null>(
    initialTagSlug,
  );

  const filtered = activeTagSlug
    ? posts.filter((p) => p.tags.some((t) => t.slug === activeTagSlug))
    : posts;

  const activeTag = activeTagSlug
    ? allTags.find((t) => t.slug === activeTagSlug)
    : null;

  return (
    <>
      {/* Tag filter bar */}
      <div className="flex flex-wrap gap-2 mb-10">
        <button
          onClick={() => setActiveTagSlug(null)}
          className={`text-xs font-medium rounded-full px-3.5 py-1.5 border transition-all duration-200 ${
            activeTagSlug === null
              ? "bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] border-transparent"
              : "text-[#2E2926]/60 dark:text-[#F5F3F2]/60 border-[#2E2926]/15 dark:border-[#F5F3F2]/15 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 hover:text-[#2E2926] dark:hover:text-[#F5F3F2]"
          }`}
        >
          ทั้งหมด
        </button>

        {allTags.map((tag) => (
          <button
            key={tag.id}
            onClick={() =>
              setActiveTagSlug(tag.slug === activeTagSlug ? null : tag.slug)
            }
            className={`text-xs font-medium rounded-full px-3.5 py-1.5 border transition-all duration-200 ${
              activeTagSlug === tag.slug
                ? "bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] border-transparent"
                : "text-[#2E2926]/60 dark:text-[#F5F3F2]/60 border-[#2E2926]/15 dark:border-[#F5F3F2]/15 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 hover:text-[#2E2926] dark:hover:text-[#F5F3F2]"
            }`}
          >
            {tag.name}
          </button>
        ))}
      </div>

      {/* Post count */}
      <p className="text-xs text-[#2E2926]/40 dark:text-[#F5F3F2]/40 mb-6">
        {activeTagSlug === null
          ? `${posts.length} บทความ`
          : `${filtered.length} บทความ ในแท็ก "${activeTag?.name ?? activeTagSlug}"`}
      </p>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((post, i) => (
            <div
              key={post.id}
              className="anim-in"
              style={{ animationDelay: `${i * 60}ms`, opacity: 0 }}
            >
              <PostCard post={post} index={i} />
            </div>
          ))}
        </div>
      ) : (
        <div className="py-20 text-center">
          <p className="text-sm text-[#2E2926]/40 dark:text-[#F5F3F2]/40">
            {activeTagSlug ? "ไม่มีบทความในแท็กนี้" : "ยังไม่มีบทความที่เผยแพร่"}
          </p>
          {activeTagSlug && (
            <button
              onClick={() => setActiveTagSlug(null)}
              className="mt-3 text-xs text-[#2E2926]/60 dark:text-[#F5F3F2]/60 underline underline-offset-2"
            >
              ดูทั้งหมด
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function BlogList({ posts, allTags }: BlogListProps) {
  const searchParams = useSearchParams();
  const tagParam = searchParams.get("tag");

  return (
    <BlogListContent
      key={tagParam ?? "__all__"}
      posts={posts}
      allTags={allTags}
      initialTagSlug={tagParam}
    />
  );
}
