/**
 * Deploy-gated seed script: inserts the 9 MOCK_POSTS (plus the 2 full
 * POST_DETAILS bodies; placeholder markdown derived from excerpt for the rest)
 * and their tags into Supabase Postgres.
 *
 * Run once after `npm run db:migrate`, behind an explicit confirmation flag:
 *   DIRECT_URL=... npx tsx scripts/seed.ts --confirm
 * or:
 *   DATABASE_URL=... SEED_CONFIRM=true npx tsx scripts/seed.ts
 */

import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/lib/db/schema";
import { postTags, posts, tags } from "@/lib/db/schema";
import { markdownToHtml } from "@/lib/markdown";
import { MOCK_POSTS, POST_DETAILS } from "@/lib/mock-posts";
import { slugify } from "@/lib/slug";

function isConfirmed(): boolean {
  return (
    process.argv.includes("--confirm") ||
    process.env.SEED_CONFIRM === "true" ||
    process.env.SEED_CONFIRM === "1"
  );
}

async function main() {
  if (!isConfirmed()) {
    console.error(
      "Refusing to run seed without explicit confirmation.\n" +
        "Pass --confirm or set SEED_CONFIRM=true after running db:migrate.",
    );
    process.exit(1);
  }

  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DIRECT_URL or DATABASE_URL must be configured to run seed.");
    process.exit(1);
  }

  const client = postgres(connectionString, {
    prepare: false,
    max: 1,
    connect_timeout: 10,
  });

  const db = drizzle(client, { schema });

  try {
    let insertedPosts = 0;
    let skippedPosts = 0;

    await db.transaction(async (tx) => {
      for (const mockPost of MOCK_POSTS) {
        const detail = POST_DETAILS[mockPost.slug];
        const contentMarkdown = detail
          ? detail.content
          : `## ${mockPost.title}\n\n${mockPost.excerpt}`;
        const contentHtml = markdownToHtml(contentMarkdown);
        const publishedAt = new Date(`${mockPost.publishedAt}T00:00:00.000Z`);

        const [existing] = await tx
          .select({ id: posts.id })
          .from(posts)
          .where(eq(posts.slug, mockPost.slug))
          .limit(1);

        let postId: string;
        if (existing) {
          postId = existing.id;
          skippedPosts += 1;
        } else {
          const [inserted] = await tx
            .insert(posts)
            .values({
              title: mockPost.title,
              slug: mockPost.slug,
              excerpt: mockPost.excerpt,
              content_markdown: contentMarkdown,
              content_html: contentHtml,
              cover_image: mockPost.coverImage,
              og_image: null,
              meta_description: mockPost.excerpt.slice(0, 300),
              status: "published",
              published_at: publishedAt,
              created_at: publishedAt,
              updated_at: publishedAt,
            })
            .returning({ id: posts.id });

          postId = inserted.id;
          insertedPosts += 1;
        }

        const normalizedTags = Array.from(
          new Map(
            mockPost.tags
              .map((raw) => raw.trim())
              .filter((name) => name.length > 0)
              .map((name) => [slugify(name), { name, slug: slugify(name) }]),
          ).values(),
        ).filter((t) => t.slug.length > 0);

        if (normalizedTags.length > 0) {
          await tx
            .insert(tags)
            .values(normalizedTags)
            .onConflictDoNothing();

          const tagRows = await tx
            .select({ id: tags.id })
            .from(tags)
            .where(
              inArray(
                tags.slug,
                normalizedTags.map((t) => t.slug),
              ),
            );

          if (tagRows.length > 0) {
            await tx
              .insert(postTags)
              .values(
                tagRows.map((tag) => ({
                  post_id: postId,
                  tag_id: tag.id,
                })),
              )
              .onConflictDoNothing();
          }
        }
      }
    });

    console.log(
      `Seed complete: inserted ${insertedPosts} posts, skipped ${skippedPosts} existing posts.`,
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
