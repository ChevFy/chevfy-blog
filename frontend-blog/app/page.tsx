import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PostCard } from "@/components/PostCard";
import { AnimateIn } from "@/components/AnimateIn";
import { mapPostListItem } from "@/lib/api/mappers";
import { safeListPublishedPosts } from "@/lib/api/posts-data";
import Link from "next/link";

export const revalidate = 3600;

export default async function HomePage() {
  const { items, total } = await safeListPublishedPosts({
    limit: 6,
    offset: 0,
  });
  const latestPosts = items.map(mapPostListItem);

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300">
      <Navbar />

      <main className="flex-1">
        {/* ── Hero ──────────────────────────────────────────────── */}
        <section className="relative bg-[#F5F3F2] dark:bg-[#1A1816] overflow-hidden px-6 pt-20 pb-24 transition-colors duration-300">
          {/* Decorative shapes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-green-300/30 dark:bg-green-900/20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -right-10 w-40 h-40 rounded-full bg-yellow-300/30 dark:bg-yellow-900/20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-10 right-20 w-24 h-24 rounded-full bg-blue-200/30 dark:bg-blue-900/15"
          />

          <div className="max-w-5xl mx-auto relative">
            {/* Tag pill */}
            <span className="inline-flex items-center rounded-full border border-[#2E2926]/20 dark:border-[#F5F3F2]/20 text-[11px] font-medium text-[#2E2926]/70 dark:text-[#F5F3F2]/70 px-3 py-1 tracking-wide mb-5">
              บล็อกส่วนตัว
            </span>

            {/* Heading */}
            <h1
              className="text-[clamp(2.5rem,6vw,4.5rem)] font-black leading-[1.1] tracking-tight text-[#2E2926] dark:text-[#F5F3F2] max-w-2xl"
              style={{ animationDelay: "0ms" }}
            >
              แบ่งปัน
              <br />
              สิ่งที่เรียนรู้
            </h1>

            {/* Subheading */}
            <p className="mt-5 text-base text-[#2E2926]/60 dark:text-[#F5F3F2]/60 max-w-md leading-relaxed">
              พื้นที่เล่าเรื่องความรู้และมุมมอง ทั้ง programming, เทคโนโลยี, ไลฟ์สไตล์ และความคิดที่อยากส่งต่อ เผื่อเป็นประโยชน์กับใครสักคน
            </p>

            {/* CTA */}
            <div className="mt-8 flex items-center gap-3">
              <Link
                href="/blog"
                className="inline-flex items-center rounded-full bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] text-sm font-medium px-5 py-2.5 hover:opacity-80 transition-opacity duration-300"
              >
                ดูบทความทั้งหมด
              </Link>
              <span className="text-xs text-[#2E2926]/40 dark:text-[#F5F3F2]/40">
                {total} บทความ
              </span>
            </div>
          </div>
        </section>

        {/* ── Latest Posts ──────────────────────────────────────── */}
        <section className="bg-white dark:bg-[#211E1B] transition-colors duration-300 px-6 py-16">
          <div className="max-w-5xl mx-auto">
            {/* Section label */}
            <AnimateIn>
              <div className="flex items-center justify-between mb-10">
                <h2 className="text-xs font-semibold tracking-widest uppercase text-[#2E2926]/40 dark:text-[#F5F3F2]/40">
                  บทความล่าสุด
                </h2>
                <Link
                  href="/blog"
                  className="text-xs text-[#2E2926]/50 dark:text-[#F5F3F2]/50 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors duration-200"
                >
                  ดูทั้งหมด →
                </Link>
              </div>
            </AnimateIn>

            {/* Grid */}
            {latestPosts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {latestPosts.map((post, i) => (
                  <AnimateIn key={post.id} delay={i * 80}>
                    <PostCard post={post} index={i} />
                  </AnimateIn>
                ))}
              </div>
            ) : (
              <div className="py-16 text-center rounded-2xl border border-dashed border-[#2E2926]/12 dark:border-[#F5F3F2]/12">
                <p className="text-sm text-[#2E2926]/45 dark:text-[#F5F3F2]/45">
                  ยังไม่มีบทความที่เผยแพร่
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ── CTA Strip ─────────────────────────────────────────── */}
        <section className="bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300 px-6 py-20">
          <div className="max-w-5xl mx-auto text-center">
            <AnimateIn>
              <h2 className="text-[clamp(1.5rem,3.5vw,2.5rem)] font-bold text-[#2E2926] dark:text-[#F5F3F2] leading-snug mb-3">
                อยากอ่านเพิ่มเติม?
              </h2>
              <p className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 mb-8 max-w-sm mx-auto leading-relaxed">
                ดูบทความทั้งหมดได้เลย
              </p>
              <Link
                href="/blog"
                className="inline-flex items-center rounded-full border border-[#2E2926]/20 dark:border-[#F5F3F2]/20 text-sm font-medium text-[#2E2926] dark:text-[#F5F3F2] px-5 py-2.5 hover:bg-[#2E2926] dark:hover:bg-[#F5F3F2] hover:text-white dark:hover:text-[#2E2926] hover:border-transparent transition-all duration-300"
              >
                ดูบทความทั้งหมด →
              </Link>
            </AnimateIn>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
