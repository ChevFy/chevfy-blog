import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const postStatusEnum = pgEnum("post_status", ["draft", "published"]);

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    content_markdown: text("content_markdown").notNull().default(""),
    content_html: text("content_html").notNull().default(""),
    excerpt: text("excerpt").notNull().default(""),
    cover_image: text("cover_image"),
    og_image: text("og_image"),
    meta_description: text("meta_description"),
    status: postStatusEnum("status").notNull().default("draft"),
    published_at: timestamp("published_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updated_at: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("uq_posts_slug").on(table.slug),
    check("ck_posts_title_nonempty", sql`length(btrim(${table.title})) > 0`),
    check("ck_posts_slug_nonempty", sql`length(btrim(${table.slug})) > 0`),
    check(
      "ck_posts_status_published_at",
      sql`(${table.status} = 'draft' AND ${table.published_at} IS NULL) OR (${table.status} = 'published' AND ${table.published_at} IS NOT NULL)`,
    ),
    index("idx_posts_status_published_created").on(
      table.status,
      table.published_at.desc(),
      table.created_at.desc(),
    ),
    index("idx_posts_updated_created").on(
      table.updated_at.desc(),
      table.created_at.desc(),
    ),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
  },
  (table) => [
    unique("uq_tags_name").on(table.name),
    unique("uq_tags_slug").on(table.slug),
    check("ck_tags_name_nonempty", sql`length(btrim(${table.name})) > 0`),
    check("ck_tags_slug_nonempty", sql`length(btrim(${table.slug})) > 0`),
  ],
);

export const postTags = pgTable(
  "post_tags",
  {
    post_id: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tag_id: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ name: "pk_post_tags", columns: [table.post_id, table.tag_id] }),
    index("idx_post_tags_tag_post").on(table.tag_id, table.post_id),
  ],
);

export type PostRow = typeof posts.$inferSelect;
export type NewPostRow = typeof posts.$inferInsert;
export type TagRow = typeof tags.$inferSelect;
export type NewTagRow = typeof tags.$inferInsert;
export type PostTagRow = typeof postTags.$inferSelect;
