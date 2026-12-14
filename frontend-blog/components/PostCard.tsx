import Link from "next/link";
import Image from "next/image";
import type { Post, Tag } from "@/lib/api/mappers";

export type { Post, Tag };

const COVER_COLORS = [
  "bg-[#EDE8E3] dark:bg-[#2A2522]",
  "bg-[#C8DDE8] dark:bg-[#1E2D35]",
  "bg-[#EDE3C8] dark:bg-[#352E1E]",
  "bg-[#C8E3C8] dark:bg-[#1E3522]",
  "bg-[#C8D0E3] dark:bg-[#1E2535]",
  "bg-[#E3C8D0] dark:bg-[#351E25]",
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

interface PostCardProps {
  post: Post;
  index: number;
}

export function PostCard({ post, index }: PostCardProps) {
  const coverClass = COVER_COLORS[index % COVER_COLORS.length];

  return (
    <article className="relative group flex flex-col rounded-2xl overflow-hidden border border-black/6 dark:border-white/6 bg-white dark:bg-[#211E1B] hover:shadow-[0_8px_32px_rgba(46,41,38,0.10)] dark:hover:shadow-[0_8px_32px_rgba(0,0,0,0.4)] transition-all duration-500 hover:-translate-y-0.5">
      {/* Cover */}
      <div className={`relative h-44 w-full overflow-hidden ${!post.coverImage ? coverClass : ""}`}>
        {post.coverImage ? (
          <Image
            src={post.coverImage}
            alt={post.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full" />
        )}
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-5 gap-3">
        {post.tags.length > 0 && (
          <div className="relative z-10 flex flex-wrap gap-1.5">
            {post.tags.slice(0, 3).map((tag) => (
              <Link
                key={tag.id}
                href={`/blog?tag=${encodeURIComponent(tag.slug)}`}
                className="text-[11px] font-medium text-[#2E2926]/60 dark:text-[#F5F3F2]/60 border border-[#2E2926]/12 dark:border-[#F5F3F2]/12 rounded-full px-2.5 py-0.5 hover:border-[#2E2926]/40 dark:hover:border-[#F5F3F2]/40 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors duration-200"
              >
                {tag.name}
              </Link>
            ))}
          </div>
        )}

        <h2 className="font-bold text-base leading-snug text-[#2E2926] dark:text-[#F5F3F2] group-hover:opacity-80 transition-opacity duration-300 line-clamp-2">
          <Link
            href={`/blog/${post.slug}`}
            className="after:absolute after:inset-0"
          >
            {post.title}
          </Link>
        </h2>

        <p className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 leading-relaxed line-clamp-2 flex-1">
          {post.excerpt}
        </p>

        <div className="flex items-center justify-between pt-1">
          <time
            dateTime={post.publishedAt}
            className="text-[11px] text-[#2E2926]/40 dark:text-[#F5F3F2]/40"
          >
            {formatDate(post.publishedAt)}
          </time>
          <span className="text-xs text-[#2E2926]/40 dark:text-[#F5F3F2]/40 group-hover:text-[#2E2926] dark:group-hover:text-[#F5F3F2] group-hover:translate-x-0.5 transition-all duration-300">
            อ่านต่อ →
          </span>
        </div>
      </div>
    </article>
  );
}
