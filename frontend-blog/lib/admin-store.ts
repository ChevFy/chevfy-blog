"use client";

import { useSyncExternalStore } from "react";
import type { Post } from "@/components/PostCard";
import { MOCK_POSTS, POST_DETAILS } from "@/lib/mock-posts";
import { markdownToHtml } from "@/lib/markdown";

/**
 * Frontend-only post store backed by localStorage.
 *
 * Stand-in for the planned FastAPI admin endpoints (see PLAN.md). When the
 * backend is ready, swap each mutation for a fetch() to `/admin/posts` and
 * drop the localStorage layer — the component API (useAdminPosts, createPost,
 * updatePost, deletePost, togglePublish) can stay the same.
 */

export type PostStatus = "draft" | "published";

export interface AdminPost extends Post {
  markdown: string; // source of truth, authored in the editor
  content: string; // HTML derived from markdown; rendered on public pages
  status: PostStatus;
  updatedAt: string; // ISO date
}

const STORAGE_KEY = "chevfy_admin_posts";

function seed(): AdminPost[] {
  return MOCK_POSTS.map((p) => {
    const html = POST_DETAILS[p.slug]?.content ?? "";
    return {
      ...p,
      // Seed posts were hand-written as HTML. Keep it as the markdown source
      // too — marked passes raw HTML through, so re-saving stays lossless.
      markdown: html,
      content: html,
      status: "published" as const,
      updatedAt: p.publishedAt,
    };
  });
}

// Initial snapshot is the seed on both server and client, so the first client
// render matches SSR. localStorage is read lazily on first subscribe (after
// mount) which then re-renders with the persisted data — no hydration mismatch.
let posts: AdminPost[] = seed();
let hydrated = false;
const listeners = new Set<() => void>();

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      posts = JSON.parse(raw) as AdminPost[];
    } catch {
      /* corrupt storage — keep seed */
    }
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
  }
}

function persist(next: AdminPost[]) {
  posts = next;
  hydrated = true;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  listeners.forEach((cb) => cb());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!hydrated) {
    hydrate();
    cb(); // push the hydrated snapshot into the subscriber
  }
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot() {
  return posts;
}

// ── Public hooks / mutations ──────────────────────────────────────────────

export function useAdminPosts(): AdminPost[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function getPost(id: string): AdminPost | undefined {
  hydrate();
  return posts.find((p) => p.id === id);
}

export function slugify(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    // keep letters, combining marks (Thai vowels/tones), numbers, dash
    .replace(/[^\p{L}\p{M}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export interface PostInput {
  title: string;
  slug: string;
  excerpt: string;
  markdown: string; // raw markdown from the editor; store derives HTML
  tags: string[];
  coverImage: string | null;
  status: PostStatus;
}

export function createPost(input: PostInput): string {
  hydrate();
  const now = new Date().toISOString().slice(0, 10);
  const id = (crypto.randomUUID?.() ?? String(Date.now()));
  const post: AdminPost = {
    id,
    title: input.title,
    slug: input.slug || slugify(input.title),
    excerpt: input.excerpt,
    markdown: input.markdown,
    content: markdownToHtml(input.markdown),
    tags: input.tags,
    coverImage: input.coverImage,
    status: input.status,
    publishedAt: input.status === "published" ? now : "",
    updatedAt: now,
  };
  persist([post, ...posts]);
  return id;
}

export function updatePost(id: string, input: PostInput) {
  hydrate();
  const now = new Date().toISOString().slice(0, 10);
  persist(
    posts.map((p) =>
      p.id === id
        ? {
            ...p,
            title: input.title,
            slug: input.slug || slugify(input.title),
            excerpt: input.excerpt,
            markdown: input.markdown,
            content: markdownToHtml(input.markdown),
            tags: input.tags,
            coverImage: input.coverImage,
            status: input.status,
            publishedAt:
              input.status === "published"
                ? p.publishedAt || now
                : "",
            updatedAt: now,
          }
        : p,
    ),
  );
}

export function deletePost(id: string) {
  hydrate();
  persist(posts.filter((p) => p.id !== id));
}

export function togglePublish(id: string) {
  hydrate();
  const now = new Date().toISOString().slice(0, 10);
  persist(
    posts.map((p) =>
      p.id === id
        ? {
            ...p,
            status: p.status === "published" ? "draft" : "published",
            publishedAt: p.status === "published" ? "" : p.publishedAt || now,
            updatedAt: now,
          }
        : p,
    ),
  );
}
