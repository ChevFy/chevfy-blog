CREATE TYPE "public"."post_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TABLE "post_tags" (
	"post_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "pk_post_tags" PRIMARY KEY("post_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"content_markdown" text DEFAULT '' NOT NULL,
	"content_html" text DEFAULT '' NOT NULL,
	"excerpt" text DEFAULT '' NOT NULL,
	"cover_image" text,
	"og_image" text,
	"meta_description" text,
	"status" "post_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_posts_slug" UNIQUE("slug"),
	CONSTRAINT "ck_posts_title_nonempty" CHECK (length(btrim("posts"."title")) > 0),
	CONSTRAINT "ck_posts_slug_nonempty" CHECK (length(btrim("posts"."slug")) > 0),
	CONSTRAINT "ck_posts_status_published_at" CHECK (("posts"."status" = 'draft' AND "posts"."published_at" IS NULL) OR ("posts"."status" = 'published' AND "posts"."published_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	CONSTRAINT "uq_tags_name" UNIQUE("name"),
	CONSTRAINT "uq_tags_slug" UNIQUE("slug"),
	CONSTRAINT "ck_tags_name_nonempty" CHECK (length(btrim("tags"."name")) > 0),
	CONSTRAINT "ck_tags_slug_nonempty" CHECK (length(btrim("tags"."slug")) > 0)
);
--> statement-breakpoint
ALTER TABLE "post_tags" ADD CONSTRAINT "post_tags_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_tags" ADD CONSTRAINT "post_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_post_tags_tag_post" ON "post_tags" USING btree ("tag_id","post_id");--> statement-breakpoint
CREATE INDEX "idx_posts_status_published_created" ON "posts" USING btree ("status","published_at" DESC NULLS LAST,"created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_posts_updated_created" ON "posts" USING btree ("updated_at" DESC NULLS LAST,"created_at" DESC NULLS LAST);