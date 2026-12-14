import { describe, it, expect, beforeEach, vi } from "vitest";
import { MOCK_POSTS } from "@/lib/mock-posts";
import type { PostInput } from "@/lib/admin-store";

// Fresh module (and cleared storage) per test — the store keeps module-level
// state, so we reset it to isolate each case.
async function freshStore() {
  window.localStorage.clear();
  vi.resetModules();
  return import("@/lib/admin-store");
}

function input(over: Partial<PostInput> = {}): PostInput {
  return {
    title: "บทความทดสอบ",
    slug: "",
    excerpt: "สรุป",
    markdown: "## หัวข้อ\n\nเนื้อหา",
    tags: ["Test"],
    coverImage: null,
    status: "draft",
    ...over,
  };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("slugify", () => {
  it("lowercases and replaces spaces with dashes", async () => {
    const { slugify } = await freshStore();
    expect(slugify("Hello World Post")).toBe("hello-world-post");
  });

  it("strips punctuation but keeps Thai characters", async () => {
    const { slugify } = await freshStore();
    expect(slugify("สวัสดี, world!")).toBe("สวัสดี-world");
  });

  it("collapses repeated dashes and trims edge dashes", async () => {
    const { slugify } = await freshStore();
    expect(slugify("  a   b  ")).toBe("a-b");
  });
});

describe("seed", () => {
  it("starts with the mock posts", async () => {
    const { getPost } = await freshStore();
    // mock post id "1" exists in the seed
    expect(getPost("1")?.slug).toBe(MOCK_POSTS[0].slug);
  });
});

describe("createPost", () => {
  it("adds a post and returns its id", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ title: "ใหม่" }));
    const created = store.getPost(id);
    expect(created).toBeDefined();
    expect(created?.title).toBe("ใหม่");
  });

  it("auto-generates a slug from the title when none is given", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ title: "Auto Slug Here", slug: "" }));
    expect(store.getPost(id)?.slug).toBe("auto-slug-here");
  });

  it("derives HTML content from the markdown source", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ markdown: "**หนา**" }));
    const post = store.getPost(id);
    expect(post?.markdown).toBe("**หนา**");
    expect(post?.content).toContain("<strong>หนา</strong>");
  });

  it("sets publishedAt when created as published", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ status: "published" }));
    expect(store.getPost(id)?.publishedAt).not.toBe("");
  });

  it("leaves publishedAt empty when created as draft", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ status: "draft" }));
    expect(store.getPost(id)?.publishedAt).toBe("");
  });

  it("persists to localStorage", async () => {
    const store = await freshStore();
    store.createPost(input({ title: "ค้างไว้" }));
    const raw = window.localStorage.getItem("chevfy_admin_posts");
    expect(raw).toContain("ค้างไว้");
  });
});

describe("updatePost", () => {
  it("updates fields and re-derives HTML", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ markdown: "a" }));
    store.updatePost(id, input({ title: "แก้แล้ว", markdown: "## b" }));
    const post = store.getPost(id);
    expect(post?.title).toBe("แก้แล้ว");
    expect(post?.content).toContain("<h2");
  });

  it("clears publishedAt when moved back to draft", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ status: "published" }));
    store.updatePost(id, input({ status: "draft" }));
    expect(store.getPost(id)?.publishedAt).toBe("");
  });
});

describe("deletePost", () => {
  it("removes the post", async () => {
    const store = await freshStore();
    const id = store.createPost(input());
    store.deletePost(id);
    expect(store.getPost(id)).toBeUndefined();
  });
});

describe("togglePublish", () => {
  it("flips a draft to published and sets publishedAt", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ status: "draft" }));
    store.togglePublish(id);
    const post = store.getPost(id);
    expect(post?.status).toBe("published");
    expect(post?.publishedAt).not.toBe("");
  });

  it("flips a published post back to draft", async () => {
    const store = await freshStore();
    const id = store.createPost(input({ status: "published" }));
    store.togglePublish(id);
    expect(store.getPost(id)?.status).toBe("draft");
  });
});
