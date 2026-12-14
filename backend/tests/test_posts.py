"""Tests for admin post CRUD, lifecycle, tags, public isolation, and DB constraints."""

import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Post, post_tags
from app.schemas.common import PostStatus


async def test_db_check_constraint_enforces_status_published_at_invariant(
    db_session: AsyncSession,
) -> None:
    """ck_posts_status_published_at enforces published_at nullability for draft vs published."""
    bad_published = Post(
        title="Bad Published",
        slug="bad-published",
        status=PostStatus.PUBLISHED,
        published_at=None,
    )
    db_session.add(bad_published)
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()

    bad_draft = Post(
        title="Bad Draft",
        slug="bad-draft",
        status=PostStatus.DRAFT,
        published_at=datetime.now(UTC),
    )
    db_session.add(bad_draft)
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()


async def test_create_draft_post_auto_generates_thai_slug_renders_markdown_and_persists_tags(
    auth_client: AsyncClient,
) -> None:
    """POST /admin/posts (draft) returns 201 with Thai-safe slug, rendered HTML, and tags."""
    resp = await auth_client.post(
        "/admin/posts",
        json={
            "title": "สวัสดี Next.js 15!",
            "excerpt": "สรุปสั้นๆ",
            "content_markdown": "## หัวข้อ\n\nเนื้อหา **หนา** และ ~~ขีดฆ่า~~",
            "tags": ["Next.js", "ภาษาไทย", "  ", "next.js"],
            "status": "draft",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["title"] == "สวัสดี Next.js 15!"
    assert data["slug"] == "สวัสดี-nextjs-15"
    assert data["status"] == "draft"
    assert data["published_at"] is None
    assert data["content_markdown"] == "## หัวข้อ\n\nเนื้อหา **หนา** และ ~~ขีดฆ่า~~"
    assert "<h2>หัวข้อ</h2>" in data["content_html"]
    assert "<strong>หนา</strong>" in data["content_html"]
    assert "<s>ขีดฆ่า</s>" in data["content_html"]
    assert data["reading_time"] >= 1

    tag_slugs = {t["slug"] for t in data["tags"]}
    assert tag_slugs == {"nextjs", "ภาษาไทย"}


async def test_create_published_post_sets_utc_published_at_and_raw_html_passthrough(
    auth_client: AsyncClient,
) -> None:
    """POST /admin/posts (published) sets non-null UTC published_at and preserves raw HTML."""
    raw_html = '<div class="note"><p>Raw <em>HTML</em> preserved</p></div>'
    resp = await auth_client.post(
        "/admin/posts",
        json={
            "title": "บทความเผยแพร่",
            "content_markdown": raw_html,
            "status": "published",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["status"] == "published"
    assert data["published_at"] is not None
    assert '<div class="note">' in data["content_html"]
    assert "<p>Raw <em>HTML</em> preserved</p>" in data["content_html"]


async def test_client_supplied_content_html_is_rejected(auth_client: AsyncClient) -> None:
    """Client-supplied content_html is rejected with 422 (never accepted from client)."""
    resp = await auth_client.post(
        "/admin/posts",
        json={
            "title": "No HTML Injection",
            "content_markdown": "hello",
            "content_html": "<script>alert(1)</script>",
        },
    )
    assert resp.status_code == 422


async def test_duplicate_slug_on_create_and_update_returns_409(auth_client: AsyncClient) -> None:
    """POST and PUT return 409 Conflict when colliding with another post's slug."""
    first = await auth_client.post(
        "/admin/posts",
        json={"title": "First Post", "slug": "shared-slug", "status": "draft"},
    )
    assert first.status_code == 201

    dup_create = await auth_client.post(
        "/admin/posts",
        json={"title": "Another Post", "slug": "shared-slug", "status": "draft"},
    )
    assert dup_create.status_code == 409
    assert dup_create.json() == {"detail": "A post with this slug already exists"}

    second = await auth_client.post(
        "/admin/posts",
        json={"title": "Second Post", "slug": "second-slug", "status": "draft"},
    )
    assert second.status_code == 201
    second_id = second.json()["id"]

    dup_update = await auth_client.put(
        f"/admin/posts/{second_id}",
        json={"title": "Second Post", "slug": "shared-slug", "status": "draft"},
    )
    assert dup_update.status_code == 409
    assert dup_update.json() == {"detail": "A post with this slug already exists"}

    # Updating a post keeping its own slug must succeed (no self-conflict)
    self_update = await auth_client.put(
        f"/admin/posts/{second_id}",
        json={"title": "Second Post Updated", "slug": "second-slug", "status": "draft"},
    )
    assert self_update.status_code == 200
    assert self_update.json()["title"] == "Second Post Updated"


async def test_create_post_catches_integrity_error_race_on_slug(
    db_session: AsyncSession,
) -> None:
    """IntegrityError on uq_posts_slug on commit is translated to DuplicateSlugError."""
    from unittest.mock import patch

    from app.schemas.post import AdminPostWriteBody
    from app.services.posts import DuplicateSlugError, create_post

    first = await create_post(
        db_session,
        AdminPostWriteBody(title="Race Post", slug="race-slug", status=PostStatus.DRAFT),
    )
    assert first.slug == "race-slug"

    # Simulate a concurrent race where the pre-insert SELECT misses the row,
    # forcing PostgreSQL's uq_posts_slug constraint to fire on commit.
    original_execute = db_session.execute
    skipped_precheck = False

    async def _miss_precheck(stmt: object, *args: object, **kwargs: object) -> object:
        nonlocal skipped_precheck
        if not skipped_precheck and "posts.id" in str(stmt):
            skipped_precheck = True

            class _EmptyResult:
                def scalar_one_or_none(self) -> None:
                    return None

            return _EmptyResult()
        return await original_execute(stmt, *args, **kwargs)  # type: ignore[arg-type]

    with (
        patch.object(db_session, "execute", side_effect=_miss_precheck),
        pytest.raises(DuplicateSlugError),
    ):
        await create_post(
            db_session,
            AdminPostWriteBody(title="Race Post 2", slug="race-slug", status=PostStatus.DRAFT),
        )


async def test_admin_get_single_and_list_posts_with_status_filter_and_ordering(
    auth_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    """GET /admin/posts lists drafts + published by updated_at DESC and filters by status."""
    r1 = await auth_client.post(
        "/admin/posts",
        json={"title": "Draft One", "slug": "draft-one", "status": "draft"},
    )
    r2 = await auth_client.post(
        "/admin/posts",
        json={"title": "Published One", "slug": "published-one", "status": "published"},
    )
    assert r1.status_code == 201 and r2.status_code == 201
    id1 = uuid.UUID(r1.json()["id"])
    id2 = uuid.UUID(r2.json()["id"])

    # Set distinct updated_at timestamps to deterministically test ordering
    p1 = await db_session.get(Post, id1)
    p2 = await db_session.get(Post, id2)
    assert p1 is not None and p2 is not None
    base_time = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
    p1.updated_at = base_time + timedelta(hours=2)
    p2.updated_at = base_time + timedelta(hours=1)
    await db_session.commit()

    # Admin list all
    list_all = await auth_client.get("/admin/posts?limit=10&offset=0")
    assert list_all.status_code == 200
    body = list_all.json()
    assert body["total"] == 2
    assert body["limit"] == 10
    assert body["offset"] == 0
    assert [item["slug"] for item in body["items"]] == ["draft-one", "published-one"]

    # Filter status=draft
    list_drafts = await auth_client.get("/admin/posts?status=draft")
    assert list_drafts.status_code == 200
    assert list_drafts.json()["total"] == 1
    assert list_drafts.json()["items"][0]["slug"] == "draft-one"

    # Filter status=published
    list_pub = await auth_client.get("/admin/posts?status=published")
    assert list_pub.status_code == 200
    assert list_pub.json()["total"] == 1
    assert list_pub.json()["items"][0]["slug"] == "published-one"

    # GET /admin/posts/{id} works for draft and published, 404 for unknown
    get_draft = await auth_client.get(f"/admin/posts/{id1}")
    assert get_draft.status_code == 200
    assert "content_markdown" in get_draft.json()
    assert "content_html" in get_draft.json()

    get_missing = await auth_client.get(f"/admin/posts/{uuid.uuid4()}")
    assert get_missing.status_code == 404


async def test_put_publish_unpublish_transitions_and_tag_sync(auth_client: AsyncClient) -> None:
    """PUT, /publish, and /unpublish enforce all published_at transitions and tag syncing."""
    created = await auth_client.post(
        "/admin/posts",
        json={
            "title": "Lifecycle Post",
            "content_markdown": "v1",
            "tags": ["Python", "FastAPI"],
            "status": "draft",
        },
    )
    assert created.status_code == 201
    post_id = created.json()["id"]
    assert created.json()["published_at"] is None

    # draft -> published via /publish
    pub1 = await auth_client.post(f"/admin/posts/{post_id}/publish")
    assert pub1.status_code == 200
    assert pub1.json()["status"] == "published"
    original_pub_at = pub1.json()["published_at"]
    assert original_pub_at is not None

    # /publish when already published is idempotent and preserves published_at
    pub2 = await auth_client.post(f"/admin/posts/{post_id}/publish")
    assert pub2.status_code == 200
    assert pub2.json()["published_at"] == original_pub_at

    # PUT published -> published preserves published_at, re-renders HTML, replaces tags
    upd_pub = await auth_client.put(
        f"/admin/posts/{post_id}",
        json={
            "title": "Lifecycle Post v2",
            "slug": "lifecycle-post",
            "content_markdown": "## Updated **v2**",
            "tags": ["FastAPI", "PostgreSQL"],
            "status": "published",
        },
    )
    assert upd_pub.status_code == 200
    assert upd_pub.json()["published_at"] == original_pub_at
    assert "<h2>Updated <strong>v2</strong></h2>" in upd_pub.json()["content_html"]
    assert {t["slug"] for t in upd_pub.json()["tags"]} == {"fastapi", "postgresql"}

    # PUT published -> draft clears published_at
    upd_draft = await auth_client.put(
        f"/admin/posts/{post_id}",
        json={
            "title": "Lifecycle Post v2",
            "slug": "lifecycle-post",
            "content_markdown": "## Updated **v2**",
            "tags": ["FastAPI"],
            "status": "draft",
        },
    )
    assert upd_draft.status_code == 200
    assert upd_draft.json()["status"] == "draft"
    assert upd_draft.json()["published_at"] is None

    # /unpublish when already draft is idempotent
    unpub_again = await auth_client.post(f"/admin/posts/{post_id}/unpublish")
    assert unpub_again.status_code == 200
    assert unpub_again.json()["status"] == "draft"
    assert unpub_again.json()["published_at"] is None

    # Publish then unpublish via /unpublish clears published_at
    await auth_client.post(f"/admin/posts/{post_id}/publish")
    unpub = await auth_client.post(f"/admin/posts/{post_id}/unpublish")
    assert unpub.status_code == 200
    assert unpub.json()["status"] == "draft"
    assert unpub.json()["published_at"] is None

    # 404 on unknown UUIDs
    missing_id = uuid.uuid4()
    assert (await auth_client.post(f"/admin/posts/{missing_id}/publish")).status_code == 404
    assert (await auth_client.post(f"/admin/posts/{missing_id}/unpublish")).status_code == 404
    assert (
        await auth_client.put(
            f"/admin/posts/{missing_id}",
            json={"title": "Ghost", "status": "draft"},
        )
    ).status_code == 404


async def test_delete_post_removes_post_and_post_tags(
    auth_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    """DELETE /admin/posts/{id} returns 204, removes post and post_tags, then GET returns 404."""
    created = await auth_client.post(
        "/admin/posts",
        json={"title": "To Delete", "tags": ["TempTag"], "status": "published"},
    )
    post_id = uuid.UUID(created.json()["id"])

    del_resp = await auth_client.delete(f"/admin/posts/{post_id}")
    assert del_resp.status_code == 204
    assert del_resp.content == b""

    assert (await auth_client.get(f"/admin/posts/{post_id}")).status_code == 404
    assert (await auth_client.delete(f"/admin/posts/{post_id}")).status_code == 404

    remaining_links = (
        await db_session.execute(select(post_tags).where(post_tags.c.post_id == post_id))
    ).all()
    assert remaining_links == []


async def test_public_endpoints_isolate_drafts_support_thai_slugs_and_accurate_tag_counts(
    auth_client: AsyncClient,
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    """Public post and tag endpoints exclude drafts, support Thai slugs, and count accurately."""
    # Create 2 published posts and 1 draft post
    p_old = await auth_client.post(
        "/admin/posts",
        json={
            "title": "บทความเก่า",
            "slug": "สวัสดี-เก่า",
            "content_markdown": "## เก่า\n\nเนื้อหา",
            "tags": ["Next.js", "ภาษาไทย"],
            "status": "published",
        },
    )
    p_new = await auth_client.post(
        "/admin/posts",
        json={
            "title": "บทความใหม่",
            "slug": "สวัสดี-ใหม่",
            "content_markdown": "## ใหม่\n\n" + ("ก" * 1500),
            "tags": ["next.js"],  # case-variant must reuse existing "Next.js" tag!
            "status": "published",
        },
    )
    p_draft = await auth_client.post(
        "/admin/posts",
        json={
            "title": "แบบร่างลับ",
            "slug": "secret-draft",
            "content_markdown": "secret",
            "tags": ["Next.js", "DraftOnlyTag"],
            "status": "draft",
        },
    )
    assert p_old.status_code == 201 and p_new.status_code == 201 and p_draft.status_code == 201

    # Explicitly order published_at
    old_row = await db_session.get(Post, uuid.UUID(p_old.json()["id"]))
    new_row = await db_session.get(Post, uuid.UUID(p_new.json()["id"]))
    assert old_row is not None and new_row is not None
    old_row.published_at = datetime(2026, 11, 1, 0, 0, 0, tzinfo=UTC)
    new_row.published_at = datetime(2026, 12, 1, 0, 0, 0, tzinfo=UTC)
    await db_session.commit()

    # GET /posts: published only, ordered by published_at DESC, supports limit/offset
    pub_list = await client.get("/posts?limit=1&offset=0")
    assert pub_list.status_code == 200
    body = pub_list.json()
    assert body["total"] == 2
    assert body["limit"] == 1
    assert body["offset"] == 0
    assert len(body["items"]) == 1
    assert body["items"][0]["slug"] == "สวัสดี-ใหม่"
    assert body["items"][0]["reading_time"] == 2
    assert "content_markdown" not in body["items"][0]
    assert "content_html" not in body["items"][0]

    pub_page2 = await client.get("/posts?limit=1&offset=1")
    assert pub_page2.status_code == 200
    assert [i["slug"] for i in pub_page2.json()["items"]] == ["สวัสดี-เก่า"]

    # GET /posts/{slug}: Thai UTF-8 slug works, no content_markdown leaked
    encoded_thai = quote("สวัสดี-ใหม่")
    detail_resp = await client.get(f"/posts/{encoded_thai}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert detail["slug"] == "สวัสดี-ใหม่"
    assert "<h2>ใหม่</h2>" in detail["content_html"]
    assert detail["reading_time"] == 2
    assert "content_markdown" not in detail

    # Draft and unknown slugs return 404 on public route
    assert (await client.get("/posts/secret-draft")).status_code == 404
    assert (await client.get("/posts/does-not-exist")).status_code == 404

    # GET /tags: only tags with >= 1 published post, ordered by name ASC, accurate counts
    tags_resp = await client.get("/tags")
    assert tags_resp.status_code == 200
    tags_items = tags_resp.json()["items"]
    assert [(t["name"], t["slug"], t["post_count"]) for t in tags_items] == [
        ("Next.js", "nextjs", 2),
        ("ภาษาไทย", "ภาษาไทย", 1),
    ]

    # GET /tags/{slug}/posts: published only, ordered published_at DESC, 404 for unknown tag
    tag_posts = await client.get("/tags/nextjs/posts?limit=20&offset=0")
    assert tag_posts.status_code == 200
    tp_body = tag_posts.json()
    assert tp_body["tag"]["slug"] == "nextjs"
    assert tp_body["total"] == 2
    assert [i["slug"] for i in tp_body["items"]] == ["สวัสดี-ใหม่", "สวัสดี-เก่า"]

    # Thai tag slug works too
    thai_tag_posts = await client.get(f"/tags/{quote('ภาษาไทย')}/posts")
    assert thai_tag_posts.status_code == 200
    assert thai_tag_posts.json()["total"] == 1
    assert thai_tag_posts.json()["items"][0]["slug"] == "สวัสดี-เก่า"

    # Unknown tag slug returns 404
    assert (await client.get("/tags/nonexistent-tag/posts")).status_code == 404
