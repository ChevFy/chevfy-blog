import type {
  AdminPostDetail,
  AdminPostListItem,
  PostDetail as ApiPostDetail,
  PostListItem,
  PostStatus,
  PostWriteBody,
  Tag,
} from "@/lib/api/types";

export type { PostStatus, Tag };

/** Frontend public post card model (camelCase, mapped from PostListItem). */
export interface Post {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string | null;
  publishedAt: string;
  readingTime?: number;
  tags: Tag[];
}

/** Frontend public post detail model (camelCase, mapped from API PostDetail). */
export interface PublicPostDetail extends Post {
  content: string;
  ogImage: string | null;
  metaDescription: string | null;
  updatedAt: string;
  readingTime: number;
}

/** Frontend admin post model (camelCase, mapped from AdminPostListItem / AdminPostDetail). */
export interface AdminPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  markdown: string;
  content: string;
  coverImage: string | null;
  ogImage: string | null;
  metaDescription: string | null;
  status: PostStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  readingTime?: number;
  tags: Tag[];
}

/** Frontend editor write input (camelCase, mapped to snake_case PostWriteBody). */
export interface PostInput {
  title: string;
  slug: string;
  excerpt: string;
  markdown: string;
  tags: string[];
  coverImage: string | null;
  ogImage?: string | null;
  metaDescription?: string | null;
  status: PostStatus;
}

export function mapPostListItem(dto: PostListItem): Post {
  return {
    id: dto.id,
    title: dto.title,
    slug: dto.slug,
    excerpt: dto.excerpt,
    coverImage: dto.cover_image,
    publishedAt: dto.published_at,
    readingTime: dto.reading_time,
    tags: dto.tags,
  };
}

export function mapPostDetail(dto: ApiPostDetail): PublicPostDetail {
  return {
    id: dto.id,
    title: dto.title,
    slug: dto.slug,
    excerpt: dto.excerpt,
    content: dto.content_html,
    coverImage: dto.cover_image,
    ogImage: dto.og_image,
    metaDescription: dto.meta_description,
    publishedAt: dto.published_at,
    updatedAt: dto.updated_at,
    readingTime: dto.reading_time,
    tags: dto.tags,
  };
}

export function mapAdminPostListItem(dto: AdminPostListItem): AdminPost {
  return {
    id: dto.id,
    title: dto.title,
    slug: dto.slug,
    excerpt: dto.excerpt,
    markdown: "",
    content: "",
    coverImage: dto.cover_image,
    ogImage: null,
    metaDescription: null,
    status: dto.status,
    publishedAt: dto.published_at,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
    tags: dto.tags,
  };
}

export function mapAdminPostDetail(dto: AdminPostDetail): AdminPost {
  return {
    id: dto.id,
    title: dto.title,
    slug: dto.slug,
    excerpt: dto.excerpt,
    markdown: dto.content_markdown,
    content: dto.content_html,
    coverImage: dto.cover_image,
    ogImage: dto.og_image,
    metaDescription: dto.meta_description,
    status: dto.status,
    publishedAt: dto.published_at,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
    readingTime: dto.reading_time,
    tags: dto.tags,
  };
}

export function mapPostInputToWriteBody(input: PostInput): PostWriteBody {
  const trimmedSlug = input.slug.trim();
  const trimmedCover = input.coverImage?.trim() || null;
  const trimmedOg = input.ogImage?.trim() || null;
  const trimmedMeta = input.metaDescription?.trim() || null;

  return {
    title: input.title,
    slug: trimmedSlug || null,
    excerpt: input.excerpt,
    content_markdown: input.markdown,
    cover_image: trimmedCover,
    og_image: trimmedOg,
    meta_description: trimmedMeta,
    status: input.status,
    tags: input.tags,
  };
}
