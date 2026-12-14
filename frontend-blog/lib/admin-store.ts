"use client";

import { useSyncExternalStore } from "react";
import {
  mapAdminPostDetail,
  mapAdminPostListItem,
  mapPostInputToWriteBody,
  type AdminPost,
  type PostInput,
  type PostStatus,
  type Tag,
} from "@/lib/api/mappers";
import type {
  AdminPostDetail,
  AdminPostListItem,
  ErrorEnvelope,
  Paginated,
  UploadResponse,
  ValidationErrorEnvelope,
  ValidationFieldError,
} from "@/lib/api/types";
import { slugify } from "@/lib/slug";

export { slugify };
export type { AdminPost, PostInput, PostStatus, Tag, UploadResponse };

export class ApiError extends Error {
  status: number;
  detail: string;
  fieldErrors?: ValidationFieldError[];

  constructor(
    status: number,
    detail: string,
    fieldErrors?: ValidationFieldError[],
  ) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
  }
}

async function parseApiError(res: Response): Promise<ApiError> {
  const fallback = res.statusText || `HTTP ${res.status}`;
  try {
    const body = (await res.json()) as Partial<
      ErrorEnvelope & ValidationErrorEnvelope
    >;
    const detail = typeof body.detail === "string" ? body.detail : fallback;
    const fieldErrors = Array.isArray(body.errors) ? body.errors : undefined;
    return new ApiError(res.status, detail, fieldErrors);
  } catch {
    return new ApiError(res.status, fallback);
  }
}

// ── External store (fetch-backed, zero localStorage) ──────────────────────

export interface AdminPostsStatus {
  loading: boolean;
  error: string | null;
  loaded: boolean;
}

const EMPTY_POSTS: AdminPost[] = [];
const SERVER_STATUS: AdminPostsStatus = {
  loading: false,
  error: null,
  loaded: false,
};

let postsState: AdminPost[] = EMPTY_POSTS;
let statusState: AdminPostsStatus = {
  loading: false,
  error: null,
  loaded: false,
};
let inFlightFetch: Promise<AdminPost[]> | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => cb());
}

function setPosts(next: AdminPost[]) {
  postsState = next;
  notify();
}

function setStatus(next: AdminPostsStatus) {
  statusState = next;
  notify();
}

async function fetchPostsFromApi(): Promise<AdminPost[]> {
  if (inFlightFetch) {
    return inFlightFetch;
  }

  setStatus({
    loading: true,
    error: null,
    loaded: statusState.loaded,
  });

  inFlightFetch = (async () => {
    try {
      const res = await fetch("/api/admin/posts?limit=100&offset=0", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) {
        throw await parseApiError(res);
      }
      const payload = (await res.json()) as Paginated<AdminPostListItem>;
      const mapped = payload.items.map(mapAdminPostListItem);
      postsState = mapped;
      statusState = { loading: false, error: null, loaded: true };
      notify();
      return mapped;
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : err instanceof Error
            ? err.message
            : "Failed to load posts";
      statusState = { loading: false, error: message, loaded: true };
      notify();
      return postsState;
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!statusState.loaded && !inFlightFetch && typeof window !== "undefined") {
    void fetchPostsFromApi();
  }
  return () => {
    listeners.delete(cb);
  };
}

function getPostsSnapshot(): AdminPost[] {
  return postsState;
}

function getServerPostsSnapshot(): AdminPost[] {
  return EMPTY_POSTS;
}

function getStatusSnapshot(): AdminPostsStatus {
  return statusState;
}

function getServerStatusSnapshot(): AdminPostsStatus {
  return SERVER_STATUS;
}

// ── Public hooks / queries / mutations ────────────────────────────────────

export function useAdminPosts(): AdminPost[] {
  return useSyncExternalStore(
    subscribe,
    getPostsSnapshot,
    getServerPostsSnapshot,
  );
}

export function useAdminPostsStatus(): AdminPostsStatus {
  return useSyncExternalStore(
    subscribe,
    getStatusSnapshot,
    getServerStatusSnapshot,
  );
}

export async function refreshAdminPosts(): Promise<AdminPost[]> {
  return fetchPostsFromApi();
}

export async function getPost(
  id: string,
  signal?: AbortSignal,
): Promise<AdminPost | null> {
  const res = await fetch(`/api/admin/posts/${encodeURIComponent(id)}`, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw await parseApiError(res);
  }

  const dto = (await res.json()) as AdminPostDetail;
  return mapAdminPostDetail(dto);
}

export async function createPost(input: PostInput): Promise<AdminPost> {
  const res = await fetch("/api/admin/posts", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(mapPostInputToWriteBody(input)),
  });

  if (!res.ok) {
    throw await parseApiError(res);
  }

  const dto = (await res.json()) as AdminPostDetail;
  const created = mapAdminPostDetail(dto);
  setPosts([created, ...postsState.filter((p) => p.id !== created.id)]);
  return created;
}

export async function updatePost(
  id: string,
  input: PostInput,
): Promise<AdminPost> {
  const res = await fetch(`/api/admin/posts/${encodeURIComponent(id)}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(mapPostInputToWriteBody(input)),
  });

  if (!res.ok) {
    throw await parseApiError(res);
  }

  const dto = (await res.json()) as AdminPostDetail;
  const updated = mapAdminPostDetail(dto);
  const exists = postsState.some((p) => p.id === updated.id);
  setPosts(
    exists
      ? postsState.map((p) => (p.id === updated.id ? updated : p))
      : [updated, ...postsState],
  );
  return updated;
}

export async function deletePost(id: string): Promise<void> {
  const res = await fetch(`/api/admin/posts/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });

  if (!res.ok) {
    throw await parseApiError(res);
  }

  setPosts(postsState.filter((p) => p.id !== id));
}

export async function togglePublish(
  id: string,
  currentStatus?: PostStatus,
): Promise<AdminPost> {
  const effectiveStatus =
    currentStatus ?? postsState.find((p) => p.id === id)?.status;
  const action = effectiveStatus === "published" ? "unpublish" : "publish";

  const res = await fetch(
    `/api/admin/posts/${encodeURIComponent(id)}/${action}`,
    {
      method: "POST",
      credentials: "same-origin",
    },
  );

  if (!res.ok) {
    throw await parseApiError(res);
  }

  const dto = (await res.json()) as AdminPostDetail;
  const updated = mapAdminPostDetail(dto);
  const exists = postsState.some((p) => p.id === updated.id);
  setPosts(
    exists
      ? postsState.map((p) => (p.id === updated.id ? updated : p))
      : [updated, ...postsState],
  );
  return updated;
}

export async function uploadCoverImage(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch("/api/admin/upload", {
    method: "POST",
    credentials: "same-origin",
    body: formData,
  });

  if (!res.ok) {
    throw await parseApiError(res);
  }

  return (await res.json()) as UploadResponse;
}
