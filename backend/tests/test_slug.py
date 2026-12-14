"""Tests for Thai-safe Unicode slug generation (SPEC Section 6 & 7)."""

import unicodedata

import pytest

from app.services.slug import slugify


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("Hello World Post", "hello-world-post"),
        ("สวัสดี", "สวัสดี"),
        ("สวัสดี, world!", "สวัสดี-world"),
        ("  a   b  ", "a-b"),
        ("!!!", ""),
        ("", ""),
        ("   ", ""),
        ("Next.js 15 App Router", "nextjs-15-app-router"),
        ("เริ่มต้นกับ Next.js 15 อย่างถูกต้อง", "เริ่มต้นกับ-nextjs-15-อย่างถูกต้อง"),
        ("ก๋วยเตี๋ยวเป็ดตุ๋น รสเด็ด!", "ก๋วยเตี๋ยวเป็ดตุ๋น-รสเด็ด"),
        ("บทความที่ ๑๒๓", "บทความที่-๑๒๓"),
        ("foo---bar   baz", "foo-bar-baz"),
        ("---leading-and-trailing---", "leading-and-trailing"),
    ],
)
def test_slugify_vectors(raw: str, expected: str) -> None:
    """Slugify matches all SPEC Section 6 vectors and preserves Thai combining marks."""
    assert slugify(raw) == expected


def test_slugify_preserves_thai_combining_marks_and_normalizes_nfc() -> None:
    """NFD-decomposed or NFC Thai vowels and tone marks survive intact in NFC form."""
    nfd_thai = unicodedata.normalize("NFD", "สวัสดีครับ ทั้งหมด")
    result = slugify(nfd_thai)
    assert result == unicodedata.normalize("NFC", "สวัสดีครับ-ทั้งหมด")
    assert "สวสด" not in result
