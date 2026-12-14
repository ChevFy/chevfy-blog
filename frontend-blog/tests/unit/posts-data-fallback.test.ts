import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  mapPostDetail,
  mapPostListItem,
  mapPostInputToWriteBody,
} from "@/lib/api/mappers";
import {
  safeGetPublishedPostBySlug,
  safeListPublishedPostSlugs,
  safeListPublishedPosts,
  safeListPublishedTags,
} from "@/lib/api/posts-data";

describe("build-time empty fallback in posts-data", () => {
  const originalDbUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    delete process.env.DATABASE_URL;
  });

  afterEach(() => {
    if (originalDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDbUrl;
    }
    vi.restoreAllMocks();
  });

  it("returns empty values without throwing when DATABASE_URL is unset", async () => {
    await expect(safeListPublishedPosts({ limit: 6, offset: 0 })).resolves.toEqual({
      items: [],
      total: 0,
      limit: 6,
      offset: 0,
    });
    await expect(safeGetPublishedPostBySlug("any-slug")).resolves.toBeNull();
    await expect(safeListPublishedTags()).resolves.toEqual([]);
    await expect(safeListPublishedPostSlugs()).resolves.toEqual([]);
  });
});

describe("API_CONTRACT §10 field mappers", () => {
  it("maps PostListItem snake_case to camelCase Post with Tag[]", () => {
    const mapped = mapPostListItem({
      id: "id-1",
      title: "Title",
      slug: "title",
      excerpt: "Excerpt",
      cover_image: "https://images.example.com/1.webp",
      published_at: "2026-11-28T00:00:00.000Z",
      reading_time: 5,
      tags: [{ id: "t1", name: "Next.js", slug: "nextjs" }],
    });

    expect(mapped).toEqual({
      id: "id-1",
      title: "Title",
      slug: "title",
      excerpt: "Excerpt",
      coverImage: "https://images.example.com/1.webp",
      publishedAt: "2026-11-28T00:00:00.000Z",
      readingTime: 5,
      tags: [{ id: "t1", name: "Next.js", slug: "nextjs" }],
    });
  });

  it("maps PostDetail snake_case to camelCase PublicPostDetail", () => {
    const mapped = mapPostDetail({
      id: "id-1",
      title: "Title",
      slug: "title",
      excerpt: "Excerpt",
      content_html: "<p>Hello</p>",
      cover_image: null,
      og_image: "https://images.example.com/og.png",
      meta_description: "Meta",
      published_at: "2026-11-28T00:00:00.000Z",
      updated_at: "2026-11-29T00:00:00.000Z",
      reading_time: 3,
      tags: [{ id: "t1", name: "React", slug: "react" }],
    });

    expect(mapped).toEqual({
      id: "id-1",
      title: "Title",
      slug: "title",
      excerpt: "Excerpt",
      content: "<p>Hello</p>",
      coverImage: null,
      ogImage: "https://images.example.com/og.png",
      metaDescription: "Meta",
      publishedAt: "2026-11-28T00:00:00.000Z",
      updatedAt: "2026-11-29T00:00:00.000Z",
      readingTime: 3,
      tags: [{ id: "t1", name: "React", slug: "react" }],
    });
  });

  it("maps PostInput camelCase to snake_case PostWriteBody with null og/meta defaults", () => {
    const body = mapPostInputToWriteBody({
      title: "New Post",
      slug: "",
      excerpt: "Short",
      markdown: "# Hello",
      tags: ["React", "CSS"],
      coverImage: "",
      status: "draft",
    });

    expect(body).toEqual({
      title: "New Post",
      slug: null,
      excerpt: "Short",
      content_markdown: "# Hello",
      cover_image: null,
      og_image: null,
      meta_description: null,
      status: "draft",
      tags: ["React", "CSS"],
    });
  });
});
