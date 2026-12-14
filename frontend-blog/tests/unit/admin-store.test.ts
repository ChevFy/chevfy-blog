import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { AdminPostDetail, AdminPostListItem, Paginated } from "@/lib/api/types";
import type { PostInput } from "@/lib/admin-store";

async function freshStore() {
  vi.resetModules();
  return import("@/lib/admin-store");
}

function makeInput(over: Partial<PostInput> = {}): PostInput {
  return {
    title: "บทความทดสอบ",
    slug: "",
    excerpt: "สรุป",
    markdown: "## หัวข้อ\n\nเนื้อหา",
    tags: ["Next.js", "TypeScript"],
    coverImage: "https://images.example.com/cover.webp",
    status: "draft",
    ...over,
  };
}

function makeDetailDto(over: Partial<AdminPostDetail> = {}): AdminPostDetail {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    title: "บทความทดสอบ",
    slug: "บทความทดสอบ",
    excerpt: "สรุป",
    content_markdown: "## หัวข้อ\n\nเนื้อหา",
    content_html: "<h2>หัวข้อ</h2><p>เนื้อหา</p>",
    cover_image: "https://images.example.com/cover.webp",
    og_image: null,
    meta_description: null,
    status: "draft",
    published_at: null,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    reading_time: 1,
    tags: [
      { id: "t1", name: "Next.js", slug: "nextjs" },
      { id: "t2", name: "TypeScript", slug: "typescript" },
    ],
    ...over,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("slugify", () => {
  it("lowercases and replaces spaces with dashes", async () => {
    const { slugify } = await freshStore();
    expect(slugify("Hello World Post")).toBe("hello-world-post");
  });

  it("strips punctuation but keeps Thai characters and combining marks", async () => {
    const { slugify } = await freshStore();
    expect(slugify("สวัสดี, world!")).toBe("สวัสดี-world");
  });

  it("collapses repeated dashes and trims edge dashes", async () => {
    const { slugify } = await freshStore();
    expect(slugify("  a   b  ")).toBe("a-b");
  });
});

describe("refreshAdminPosts", () => {
  it("fetches GET /api/admin/posts and maps snake_case items + Tag[]", async () => {
    const store = await freshStore();
    const listItem: AdminPostListItem = {
      id: "11111111-1111-4111-8111-111111111111",
      title: "โพสต์แรก",
      slug: "first-post",
      excerpt: "คำโปรย",
      status: "published",
      cover_image: null,
      published_at: "2026-11-28T00:00:00.000Z",
      updated_at: "2026-11-29T00:00:00.000Z",
      created_at: "2026-11-28T00:00:00.000Z",
      tags: [{ id: "t1", name: "Next.js", slug: "nextjs" }],
    };
    const payload: Paginated<AdminPostListItem> = {
      items: [listItem],
      total: 1,
      limit: 100,
      offset: 0,
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(payload));

    const posts = await store.refreshAdminPosts();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/posts?limit=100&offset=0",
      expect.objectContaining({ credentials: "same-origin" }),
    );
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({
      id: listItem.id,
      coverImage: null,
      publishedAt: "2026-11-28T00:00:00.000Z",
      createdAt: "2026-11-28T00:00:00.000Z",
      updatedAt: "2026-11-29T00:00:00.000Z",
      tags: [{ id: "t1", name: "Next.js", slug: "nextjs" }],
    });
  });
});

describe("createPost", () => {
  it("sends snake_case PostWriteBody (without content_html) and maps AdminPostDetail", async () => {
    const store = await freshStore();
    const dto = makeDetailDto({ title: "ใหม่", status: "published", published_at: "2026-12-01T00:00:00.000Z" });
    fetchMock.mockResolvedValueOnce(jsonResponse(dto, 201));

    const created = await store.createPost(
      makeInput({ title: "ใหม่", status: "published" }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/admin/posts");
    expect(init.method).toBe("POST");

    const sent = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(sent).toEqual({
      title: "ใหม่",
      slug: null,
      excerpt: "สรุป",
      content_markdown: "## หัวข้อ\n\nเนื้อหา",
      cover_image: "https://images.example.com/cover.webp",
      og_image: null,
      meta_description: null,
      status: "published",
      tags: ["Next.js", "TypeScript"],
    });
    expect(sent).not.toHaveProperty("content_html");

    expect(created.id).toBe(dto.id);
    expect(created.markdown).toBe(dto.content_markdown);
    expect(created.content).toBe(dto.content_html);
    expect(created.tags).toEqual(dto.tags);
  });

  it("throws ApiError with status 409 on slug conflict", async () => {
    const store = await freshStore();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ detail: "slug already exists" }, 409),
    );

    await expect(store.createPost(makeInput())).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      detail: "slug already exists",
    });
  });
});

describe("getPost", () => {
  it("returns mapped AdminPostDetail on 200 and null on 404", async () => {
    const store = await freshStore();
    const dto = makeDetailDto();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(dto))
      .mockResolvedValueOnce(jsonResponse({ detail: "Post not found" }, 404));

    const found = await store.getPost(dto.id);
    expect(found?.markdown).toBe(dto.content_markdown);
    expect(found?.content).toBe(dto.content_html);

    const missing = await store.getPost("00000000-0000-4000-8000-000000000000");
    expect(missing).toBeNull();
  });
});

describe("updatePost", () => {
  it("sends PUT /api/admin/posts/{id} and maps updated record", async () => {
    const store = await freshStore();
    const dto = makeDetailDto({ title: "แก้แล้ว" });
    fetchMock.mockResolvedValueOnce(jsonResponse(dto));

    const updated = await store.updatePost(
      dto.id,
      makeInput({ title: "แก้แล้ว" }),
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/admin/posts/${dto.id}`);
    expect(init.method).toBe("PUT");
    expect(updated.title).toBe("แก้แล้ว");
  });
});

describe("deletePost", () => {
  it("sends DELETE /api/admin/posts/{id} and handles 204 No Content", async () => {
    const store = await freshStore();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(
      store.deletePost("11111111-1111-4111-8111-111111111111"),
    ).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/admin/posts/11111111-1111-4111-8111-111111111111");
    expect(init.method).toBe("DELETE");
  });
});

describe("togglePublish", () => {
  it("calls /publish when draft and /unpublish when published", async () => {
    const store = await freshStore();
    const publishedDto = makeDetailDto({
      status: "published",
      published_at: "2026-12-01T00:00:00.000Z",
    });
    const draftDto = makeDetailDto({ status: "draft", published_at: null });

    fetchMock
      .mockResolvedValueOnce(jsonResponse(publishedDto))
      .mockResolvedValueOnce(jsonResponse(draftDto));

    const res1 = await store.togglePublish(publishedDto.id, "draft");
    expect(fetchMock.mock.calls[0][0]).toBe(
      `/api/admin/posts/${publishedDto.id}/publish`,
    );
    expect(res1.status).toBe("published");

    const res2 = await store.togglePublish(publishedDto.id, "published");
    expect(fetchMock.mock.calls[1][0]).toBe(
      `/api/admin/posts/${publishedDto.id}/unpublish`,
    );
    expect(res2.status).toBe("draft");
  });
});

describe("uploadCoverImage", () => {
  it("uploads multipart file field to POST /api/admin/upload and returns UploadResponse", async () => {
    const store = await freshStore();
    const uploadRes = {
      url: "https://images.example.com/images/2026/12/abc.png",
      filename: "images/2026/12/abc.png",
      content_type: "image/png",
      size: 123,
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(uploadRes, 201));

    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "cover.png", {
      type: "image/png",
    });
    const res = await store.uploadCoverImage(file);

    expect(res).toEqual(uploadRes);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/admin/upload");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("file")).toBe(file);
  });

  it.each([
    [413, { detail: "File exceeds maximum allowed size" }],
    [415, { detail: "Unsupported image type" }],
    [
      422,
      {
        detail: "Validation failed",
        errors: [{ field: "file", message: "file must not be empty" }],
      },
    ],
  ])("throws ApiError with status %i", async (status, body) => {
    const store = await freshStore();
    fetchMock.mockResolvedValueOnce(jsonResponse(body, status));

    const file = new File([], "empty.png", { type: "image/png" });
    await expect(store.uploadCoverImage(file)).rejects.toMatchObject({
      name: "ApiError",
      status,
    });
  });
});
