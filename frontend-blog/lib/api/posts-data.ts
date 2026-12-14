import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, type Database } from "@/lib/db/client";
import { postTags, posts, tags, type PostRow } from "@/lib/db/schema";
import { readingTime } from "@/lib/reading-time";
import type {
  AdminPostDetail,
  AdminPostListItem,
  Paginated,
  PostDetail,
  PostListItem,
  Tag,
  TagWithCount,
} from "@/lib/api/types";
import type { NormalizedTagInput } from "@/lib/api/validation";

type TransactionClient = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function getTagsByPostIds(
  postIds: string[],
): Promise<Map<string, Tag[]>> {
  const result = new Map<string, Tag[]>();
  if (postIds.length === 0) return result;

  const rows = await db
    .select({
      post_id: postTags.post_id,
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
    })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tag_id, tags.id))
    .where(inArray(postTags.post_id, postIds))
    .orderBy(asc(tags.name));

  for (const row of rows) {
    const list = result.get(row.post_id);
    const tag: Tag = { id: row.id, name: row.name, slug: row.slug };
    if (list) {
      list.push(tag);
    } else {
      result.set(row.post_id, [tag]);
    }
  }

  return result;
}

export async function getTagsForPost(postId: string): Promise<Tag[]> {
  const map = await getTagsByPostIds([postId]);
  return map.get(postId) ?? [];
}

/**
 * Atomically upserts tags by slug and replaces all post_tags rows for a post
 * inside the caller's sql.begin() / db.transaction() transaction.
 */
export async function syncPostTagsInTx(
  tx: TransactionClient,
  postId: string,
  normalizedTags: NormalizedTagInput[],
): Promise<Tag[]> {
  await tx.delete(postTags).where(eq(postTags.post_id, postId));

  if (normalizedTags.length === 0) {
    return [];
  }

  // Upsert tags; onConflictDoNothing handles both uq_tags_slug and uq_tags_name
  // safely under concurrent writers.
  await tx
    .insert(tags)
    .values(
      normalizedTags.map((t) => ({
        name: t.name,
        slug: t.slug,
      })),
    )
    .onConflictDoNothing();

  // Resolve strictly by slug — tags are upserted by slug, so the slug is the
  // authoritative key. Matching on name too could pull in an unrelated row
  // whose slug differs from the one we just upserted (wrong-tag attachment).
  const slugs = normalizedTags.map((t) => t.slug);

  const tagRows = await tx
    .select({
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
    })
    .from(tags)
    .where(inArray(tags.slug, slugs))
    .orderBy(asc(tags.name));

  const resolvedTags = tagRows;

  if (resolvedTags.length > 0) {
    await tx
      .insert(postTags)
      .values(
        resolvedTags.map((t) => ({
          post_id: postId,
          tag_id: t.id,
        })),
      )
      .onConflictDoNothing();
  }

  return resolvedTags;
}

export interface PublicPostListRow {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  cover_image: string | null;
  content_markdown: string;
  published_at: Date | null;
  created_at: Date;
}

export function serializePostListItem(
  row: PublicPostListRow,
  postTagList: Tag[],
): PostListItem {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    cover_image: row.cover_image,
    published_at: (row.published_at ?? row.created_at).toISOString(),
    reading_time: readingTime(row.content_markdown),
    tags: postTagList,
  };
}

export function serializePostDetail(
  row: PostRow,
  postTagList: Tag[],
): PostDetail {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    content_html: row.content_html,
    cover_image: row.cover_image,
    og_image: row.og_image,
    meta_description: row.meta_description,
    published_at: (row.published_at ?? row.created_at).toISOString(),
    updated_at: row.updated_at.toISOString(),
    reading_time: readingTime(row.content_markdown),
    tags: postTagList,
  };
}

export interface AdminPostListRow {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  status: "draft" | "published";
  cover_image: string | null;
  published_at: Date | null;
  updated_at: Date;
  created_at: Date;
}

export function serializeAdminPostListItem(
  row: AdminPostListRow,
  postTagList: Tag[],
): AdminPostListItem {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    status: row.status,
    cover_image: row.cover_image,
    published_at: row.published_at ? row.published_at.toISOString() : null,
    updated_at: row.updated_at.toISOString(),
    created_at: row.created_at.toISOString(),
    tags: postTagList,
  };
}

export function serializeAdminPostDetail(
  row: PostRow,
  postTagList: Tag[],
): AdminPostDetail {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    content_markdown: row.content_markdown,
    content_html: row.content_html,
    cover_image: row.cover_image,
    og_image: row.og_image,
    meta_description: row.meta_description,
    status: row.status,
    published_at: row.published_at ? row.published_at.toISOString() : null,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
    reading_time: readingTime(row.content_markdown),
    tags: postTagList,
  };
}

export function revalidatePostPaths(slugs: string[]): void {
  revalidatePath("/");
  revalidatePath("/blog");
  for (const slug of new Set(slugs)) {
    if (slug) {
      revalidatePath(`/blog/${slug}`);
    }
  }
}

// ── Public server-side queries (shared by API routes and Server Components) ──

const DEFAULT_PUBLIC_LIMIT = 20;

export async function listPublishedPosts(options?: {
  limit?: number;
  offset?: number;
}): Promise<Paginated<PostListItem>> {
  const limit = options?.limit ?? DEFAULT_PUBLIC_LIMIT;
  const offset = options?.offset ?? 0;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(posts)
    .where(eq(posts.status, "published"));

  const total = countRow?.count ?? 0;

  const rows =
    total === 0
      ? []
      : await db
          .select({
            id: posts.id,
            title: posts.title,
            slug: posts.slug,
            excerpt: posts.excerpt,
            cover_image: posts.cover_image,
            content_markdown: posts.content_markdown,
            published_at: posts.published_at,
            created_at: posts.created_at,
          })
          .from(posts)
          .where(eq(posts.status, "published"))
          .orderBy(desc(posts.published_at), desc(posts.created_at))
          .limit(limit)
          .offset(offset);

  const tagsByPost = await getTagsByPostIds(rows.map((r) => r.id));

  return {
    items: rows.map((row) =>
      serializePostListItem(row, tagsByPost.get(row.id) ?? []),
    ),
    total,
    limit,
    offset,
  };
}

export async function getPublishedPostBySlug(
  slug: string,
): Promise<PostDetail | null> {
  const [post] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")))
    .limit(1);

  if (!post) {
    return null;
  }

  const postTagList = await getTagsForPost(post.id);
  return serializePostDetail(post, postTagList);
}

export async function listPublishedTags(): Promise<TagWithCount[]> {
  return db
    .select({
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
      post_count: sql<number>`count(${posts.id})::int`,
    })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tag_id, tags.id))
    .innerJoin(
      posts,
      and(eq(posts.id, postTags.post_id), eq(posts.status, "published")),
    )
    .groupBy(tags.id, tags.name, tags.slug)
    .having(sql`count(${posts.id}) >= 1`)
    .orderBy(asc(tags.name));
}

export async function listPublishedPostSlugs(): Promise<string[]> {
  const rows = await db
    .select({ slug: posts.slug })
    .from(posts)
    .where(eq(posts.status, "published"))
    .orderBy(desc(posts.published_at), desc(posts.created_at));

  return rows.map((row) => row.slug);
}

// ── Build/SSG-safe wrappers (empty fallback when DB is unconfigured/unreachable) ──

function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export async function safeListPublishedPosts(options?: {
  limit?: number;
  offset?: number;
}): Promise<Paginated<PostListItem>> {
  const limit = options?.limit ?? DEFAULT_PUBLIC_LIMIT;
  const offset = options?.offset ?? 0;
  const empty: Paginated<PostListItem> = {
    items: [],
    total: 0,
    limit,
    offset,
  };

  if (!isDatabaseConfigured()) {
    return empty;
  }

  try {
    return await listPublishedPosts({ limit, offset });
  } catch (err) {
    console.warn("safeListPublishedPosts fallback to empty:", err);
    return empty;
  }
}

export async function safeGetPublishedPostBySlug(
  slug: string,
): Promise<PostDetail | null> {
  if (!isDatabaseConfigured()) {
    return null;
  }

  try {
    return await getPublishedPostBySlug(slug);
  } catch (err) {
    console.warn("safeGetPublishedPostBySlug fallback to null:", err);
    return null;
  }
}

export async function safeListPublishedTags(): Promise<TagWithCount[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    return await listPublishedTags();
  } catch (err) {
    console.warn("safeListPublishedTags fallback to empty:", err);
    return [];
  }
}

export async function safeListPublishedPostSlugs(): Promise<string[]> {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    return await listPublishedPostSlugs();
  } catch (err) {
    console.warn("safeListPublishedPostSlugs fallback to empty:", err);
    return [];
  }
}
