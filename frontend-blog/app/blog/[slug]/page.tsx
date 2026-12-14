import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ShareStoryButton } from "@/components/ShareStoryButton";
import { mapPostDetail, mapPostListItem } from "@/lib/api/mappers";
import {
  safeGetPublishedPostBySlug,
  safeListPublishedPostSlugs,
  safeListPublishedPosts,
} from "@/lib/api/posts-data";
import type { Metadata } from "next";

export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = await safeListPublishedPostSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const rawPost = await safeGetPublishedPostBySlug(slug);
  if (!rawPost) return {};
  const post = mapPostDetail(rawPost);
  const ogImage = post.ogImage ?? post.coverImage;
  return {
    title: `${post.title} — chevfy`,
    description: post.metaDescription || post.excerpt,
    ...(ogImage ? { openGraph: { images: [ogImage] } } : {}),
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const rawPost = await safeGetPublishedPostBySlug(slug);
  if (!rawPost) notFound();
  const post = mapPostDetail(rawPost);

  // Suggest other published posts (not current)
  const { items: recentItems } = await safeListPublishedPosts({
    limit: 3,
    offset: 0,
  });
  const related = recentItems
    .map(mapPostListItem)
    .filter((p) => p.slug !== slug)
    .slice(0, 2);

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300">
      <Navbar />

      <main className="flex-1">
        {/* ── Cover image ──────────────────────────────────────────── */}
        {post.coverImage && (
          <div className="relative h-[40vh] min-h-[260px] max-h-[480px] w-full overflow-hidden">
            <Image
              src={post.coverImage}
              alt={post.title}
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#F5F3F2] dark:from-[#1A1816] via-transparent to-transparent" />
          </div>
        )}

        {/* ── Article header ───────────────────────────────────────── */}
        <article className="max-w-2xl mx-auto px-6 pb-20">
          <header className="pt-10 pb-8 border-b border-[#2E2926]/10 dark:border-[#F5F3F2]/10">
            {/* Back link */}
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-xs text-[#2E2926]/50 dark:text-[#F5F3F2]/50 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors duration-200 mb-6"
            >
              ← กลับไปบทความ
            </Link>

            {/* Tags */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {post.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/blog?tag=${encodeURIComponent(tag.slug)}`}
                  className="text-[11px] font-medium text-[#2E2926]/60 dark:text-[#F5F3F2]/60 border border-[#2E2926]/12 dark:border-[#F5F3F2]/12 rounded-full px-2.5 py-0.5 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors duration-200"
                >
                  {tag.name}
                </Link>
              ))}
            </div>

            <h1 className="text-[clamp(1.75rem,4vw,2.75rem)] font-black leading-[1.15] tracking-tight text-[#2E2926] dark:text-[#F5F3F2] mb-4">
              {post.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#2E2926]/40 dark:text-[#F5F3F2]/40">
              <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
              <span>·</span>
              <span>อ่าน {post.readingTime} นาที</span>
              <div className="ml-auto">
                <ShareStoryButton
                  title={post.title}
                  excerpt={post.excerpt}
                  coverImage={post.coverImage}
                  tags={post.tags}
                  slug={post.slug}
                />
              </div>
            </div>
          </header>

          {/* ── Body ─────────────────────────────────────────────────── */}
          <div
            className="
              mt-10 leading-[1.85] text-[#2E2926]/80 dark:text-[#F5F3F2]/75
              [&_h1]:text-[clamp(1.6rem,4vw,2.1rem)] [&_h1]:font-bold [&_h1]:text-[#2E2926] [&_h1]:dark:text-[#F5F3F2] [&_h1]:mt-11 [&_h1]:mb-4 [&_h1]:leading-tight
              [&_h2]:text-[clamp(1.2rem,2.5vw,1.45rem)] [&_h2]:font-bold [&_h2]:text-[#2E2926] [&_h2]:dark:text-[#F5F3F2] [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:leading-snug
              [&_h3]:text-[clamp(1.05rem,2vw,1.2rem)] [&_h3]:font-semibold [&_h3]:text-[#2E2926] [&_h3]:dark:text-[#F5F3F2] [&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:leading-snug
              [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-[#2E2926] [&_h4]:dark:text-[#F5F3F2] [&_h4]:mt-6 [&_h4]:mb-2
              [&_p]:mb-5
              [&_pre]:bg-[#1A1816] [&_pre]:dark:bg-[#0F0D0C] [&_pre]:rounded-xl [&_pre]:px-5 [&_pre]:py-4 [&_pre]:overflow-x-auto [&_pre]:my-5 [&_pre]:text-sm [&_pre]:leading-relaxed [&_pre]:border [&_pre]:border-white/8
              [&_pre>code]:bg-transparent [&_pre>code]:text-[#F5F3F2] [&_pre>code]:p-0 [&_pre>code]:rounded-none [&_pre>code]:font-mono
              [&_:not(pre)>code]:bg-black/8 [&_:not(pre)>code]:dark:bg-white/10 [&_:not(pre)>code]:text-[#2E2926] [&_:not(pre)>code]:dark:text-[#F5F3F2] [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:rounded [&_:not(pre)>code]:text-[0.875em] [&_:not(pre)>code]:font-mono
              [&_strong]:font-bold [&_strong]:text-[#2E2926] [&_strong]:dark:text-[#F5F3F2]
            "
            dangerouslySetInnerHTML={{ __html: post.content }}
          />
        </article>

        {/* ── Related posts ────────────────────────────────────────── */}
        {related.length > 0 && (
          <section className="bg-white dark:bg-[#211E1B] transition-colors duration-300 px-6 py-16">
            <div className="max-w-2xl mx-auto">
              <p className="text-xs font-semibold tracking-widest uppercase text-[#2E2926]/40 dark:text-[#F5F3F2]/40 mb-6">
                บทความอื่น
              </p>
              <div className="flex flex-col gap-4">
                {related.map((p) => (
                  <Link
                    key={p.id}
                    href={`/blog/${p.slug}`}
                    className="group flex items-start gap-4 rounded-xl p-4 hover:bg-[#F5F3F2] dark:hover:bg-[#2A2522] transition-colors duration-200"
                  >
                    {p.coverImage && (
                      <div className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
                        <Image
                          src={p.coverImage}
                          alt={p.title}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#2E2926] dark:text-[#F5F3F2] group-hover:opacity-80 transition-opacity duration-200 line-clamp-2 leading-snug">
                        {p.title}
                      </p>
                      <p className="text-xs text-[#2E2926]/40 dark:text-[#F5F3F2]/40 mt-1">
                        {formatDate(p.publishedAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
