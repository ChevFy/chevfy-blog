"use client";

import { useState } from "react";
import { PostCard, type Post } from "@/components/PostCard";

interface BlogListProps {
  posts: Post[];
  allTags: string[];
}

export function BlogList({ posts, allTags }: BlogListProps) {
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const filtered = activeTag
    ? posts.filter((p) => p.tags.includes(activeTag))
    : posts;

  return (
    <>
      {/* Tag filter bar */}
      <div className="flex flex-wrap gap-2 mb-10">
        <button
          onClick={() => setActiveTag(null)}
          className={`text-xs font-medium rounded-full px-3.5 py-1.5 border transition-all duration-200 ${
            activeTag === null
              ? "bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] border-transparent"
              : "text-[#2E2926]/60 dark:text-[#F5F3F2]/60 border-[#2E2926]/15 dark:border-[#F5F3F2]/15 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 hover:text-[#2E2926] dark:hover:text-[#F5F3F2]"
          }`}
        >
          ทั้งหมด
        </button>

        {allTags.map((tag) => (
          <button
            key={tag}
            onClick={() => setActiveTag(tag === activeTag ? null : tag)}
            className={`text-xs font-medium rounded-full px-3.5 py-1.5 border transition-all duration-200 ${
              activeTag === tag
                ? "bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] border-transparent"
                : "text-[#2E2926]/60 dark:text-[#F5F3F2]/60 border-[#2E2926]/15 dark:border-[#F5F3F2]/15 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 hover:text-[#2E2926] dark:hover:text-[#F5F3F2]"
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Post count */}
      <p className="text-xs text-[#2E2926]/40 dark:text-[#F5F3F2]/40 mb-6">
        {filtered.length === posts.length
          ? `${posts.length} บทความ`
          : `${filtered.length} บทความ ในแท็ก "${activeTag}"`}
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
            ไม่มีบทความในแท็กนี้
          </p>
          <button
            onClick={() => setActiveTag(null)}
            className="mt-3 text-xs text-[#2E2926]/60 dark:text-[#F5F3F2]/60 underline underline-offset-2"
          >
            ดูทั้งหมด
          </button>
        </div>
      )}
    </>
  );
}
