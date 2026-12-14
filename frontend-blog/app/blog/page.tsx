import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BlogList } from "./BlogList";
import { mapPostListItem } from "@/lib/api/mappers";
import {
  safeListPublishedPosts,
  safeListPublishedTags,
} from "@/lib/api/posts-data";

export const revalidate = 3600;

export const metadata = {
  title: "บทความ — chevfy",
  description: "บันทึกสิ่งที่เรียนรู้เกี่ยวกับ programming, web dev, และเทคโนโลยีที่ใช้งานจริง",
};

export default async function BlogPage() {
  const [{ items, total }, allTags] = await Promise.all([
    safeListPublishedPosts({ limit: 100, offset: 0 }),
    safeListPublishedTags(),
  ]);
  const posts = items.map(mapPostListItem);

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300">
      <Navbar />

      <main className="flex-1">
        {/* ── Header ───────────────────────────────────────────────── */}
        <section className="px-6 pt-16 pb-10 max-w-5xl mx-auto">
          <span className="inline-flex items-center rounded-full border border-[#2E2926]/20 dark:border-[#F5F3F2]/20 text-[11px] font-medium text-[#2E2926]/70 dark:text-[#F5F3F2]/70 px-3 py-1 tracking-wide mb-5">
            {total} บทความ
          </span>
          <h1 className="text-[clamp(2rem,5vw,3.5rem)] font-black leading-[1.1] tracking-tight text-[#2E2926] dark:text-[#F5F3F2]">
            บทความทั้งหมด
          </h1>
          <p className="mt-3 text-base text-[#2E2926]/60 dark:text-[#F5F3F2]/60 max-w-md leading-relaxed">
            เขียนเพื่อตัวเอง บันทึกสิ่งที่เรียนรู้ และสิ่งที่ไม่อยากลืม
          </p>
        </section>

        {/* ── Blog list with tag filter (client component) ─────────── */}
        <section className="bg-white dark:bg-[#211E1B] transition-colors duration-300 px-6 py-12">
          <div className="max-w-5xl mx-auto">
            <Suspense>
              <BlogList posts={posts} allTags={allTags} />
            </Suspense>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
