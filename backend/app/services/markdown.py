"""Markdown rendering (GFM + raw HTML passthrough) and reading-time calculation."""

import html
import math
import re

from markdown_it import MarkdownIt

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_WHITESPACE_RE = re.compile(r"\s+")

_MD_RENDERER = (
    MarkdownIt("commonmark", {"breaks": True, "html": True})
    .enable("table")
    .enable("strikethrough")
)


def render_markdown(markdown_text: str) -> str:
    """Render Markdown to HTML matching frontend ``marked`` (GFM, breaks, raw HTML)."""
    if not markdown_text:
        return ""
    return _MD_RENDERER.render(markdown_text)


def calculate_reading_time(content_html: str) -> int:
    """Compute estimated reading time in minutes (minimum 1) from rendered HTML.

    Uses ``max(1, math.ceil(len(plain_text_no_whitespace) / 1000))`` per SPEC Section 6,
    calibrated for Thai + Latin mixed prose where Thai lacks word spaces.
    """
    stripped = _HTML_TAG_RE.sub("", content_html)
    unescaped = html.unescape(stripped)
    no_whitespace = _WHITESPACE_RE.sub("", unescaped)
    return max(1, math.ceil(len(no_whitespace) / 1000))
