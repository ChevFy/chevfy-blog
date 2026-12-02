import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PostCard, type Post } from "@/components/PostCard";
import { AnimateIn } from "@/components/AnimateIn";
import Link from "next/link";

// Mock posts — replace with GET /posts from FastAPI when backend is ready
const MOCK_POSTS: Post[] = [
  {
    id: "1",
    title: "เริ่มต้นกับ Next.js 15 App Router อย่างถูกต้อง",
    excerpt: "สรุปสิ่งที่เปลี่ยนแปลงใน Next.js 15 และวิธีใช้ App Router ให้ได้ประโยชน์สูงสุด ตั้งแต่ layout จนถึง Server Actions",
    slug: "getting-started-nextjs-15",
    publishedAt: "2026-11-28",
    tags: ["Next.js", "React", "Web Dev"],
    coverImage: null,
  },
  {
    id: "2",
    title: "ทำความเข้าใจ TypeScript Generics ให้ได้ครั้งเดียว",
    excerpt: "Generics คืออะไร ใช้งานอย่างไร และทำไมถึงสำคัญใน TypeScript — อธิบายตั้งแต่ต้นจนใช้งานจริงได้",
    slug: "typescript-generics-explained",
    publishedAt: "2026-11-20",
    tags: ["TypeScript", "Programming"],
    coverImage: null,
  },
  {
    id: "3",
    title: "Design System กับ Tailwind CSS v4",
    excerpt: "วิธีสร้าง design system ที่ consistent ด้วย Tailwind CSS v4 และ CSS custom properties โดยไม่ต้องพึ่ง component library",
    slug: "design-system-tailwind-css",
    publishedAt: "2026-11-15",
    tags: ["CSS", "Design", "Tailwind"],
    coverImage: null,
  },
  {
    id: "4",
    title: "FastAPI + PostgreSQL: บทเรียนจาก Homelab",
    excerpt: "ประสบการณ์ตั้ง backend ด้วย FastAPI + PostgreSQL บน Docker ที่บ้าน พร้อม Cloudflare Tunnel expose ออก internet",
    slug: "fastapi-postgresql-homelab",
    publishedAt: "2026-11-08",
    tags: ["Python", "FastAPI", "Docker"],
    coverImage: null,
  },
  {
    id: "5",
    title: "Cloudflare R2 vs S3: ประหยัดได้แค่ไหน?",
    excerpt: "เปรียบเทียบ Cloudflare R2 กับ AWS S3 ในแง่ราคา performance และการ setup สำหรับ image storage ของบล็อก",
    slug: "cloudflare-r2-vs-s3",
    publishedAt: "2026-11-01",
    tags: ["Cloud", "Cloudflare"],
    coverImage: null,
  },
  {
    id: "6",
    title: "Git Workflow สำหรับ Solo Developer",
    excerpt: "วิธี manage git branch, commit message style และ PR ตอนทำงานคนเดียว ให้ log อ่านง่ายและ rollback ได้ตลอด",
    slug: "git-workflow-solo-developer",
    publishedAt: "2026-10-25",
    tags: ["Git", "DevOps"],
    coverImage: null,
  },
];

export default function HomePage() {
  const latestPosts = MOCK_POSTS.slice(0, 6);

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
              เขียนไว้
              <br />
              เพื่อไม่ให้ลืม
            </h1>

            {/* Subheading */}
            <p className="mt-5 text-base text-[#2E2926]/60 dark:text-[#F5F3F2]/60 max-w-md leading-relaxed">
              บันทึกสิ่งที่เรียนรู้เกี่ยวกับ programming, web dev, และเทคโนโลยีที่ใช้งานจริง — เขียนให้ตัวเองอ่าน ใครอ่านได้ก็ดี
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
                {MOCK_POSTS.length} บทความ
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {latestPosts.map((post, i) => (
                <AnimateIn key={post.id} delay={i * 80}>
                  <PostCard post={post} index={i} />
                </AnimateIn>
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA Strip ─────────────────────────────────────────── */}
        <section className="bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300 px-6 py-20">
          <div className="max-w-5xl mx-auto text-center">
            <AnimateIn>
              <p className="text-xs font-semibold tracking-widest uppercase text-[#2E2926]/40 dark:text-[#F5F3F2]/40 mb-4">
                ค้นหาตามหัวข้อ
              </p>
              <h2 className="text-[clamp(1.5rem,3.5vw,2.5rem)] font-bold text-[#2E2926] dark:text-[#F5F3F2] leading-snug mb-3">
                หาสิ่งที่สนใจจากแท็ก
              </h2>
              <p className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 mb-8 max-w-sm mx-auto leading-relaxed">
                กรองบทความตามภาษา เครื่องมือ หรือหัวข้อที่สนใจได้เลย
              </p>
              <Link
                href="/tags"
                className="inline-flex items-center rounded-full border border-[#2E2926]/20 dark:border-[#F5F3F2]/20 text-sm font-medium text-[#2E2926] dark:text-[#F5F3F2] px-5 py-2.5 hover:bg-[#2E2926] dark:hover:bg-[#F5F3F2] hover:text-white dark:hover:text-[#2E2926] hover:border-transparent transition-all duration-300"
              >
                ดูแท็กทั้งหมด
              </Link>
            </AnimateIn>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
