"""Tests for Markdown-to-HTML rendering and reading time calculation (SPEC Section 1, 6, 7)."""

from app.services.markdown import calculate_reading_time, render_markdown


def test_render_markdown_headings_and_bold_thai() -> None:
    """Basic Thai Markdown headings and strong emphasis render to expected HTML."""
    html = render_markdown("## หัวข้อ\n\n**หนา**")
    assert "<h2>หัวข้อ</h2>" in html
    assert "<strong>หนา</strong>" in html


def test_render_markdown_gfm_table() -> None:
    """GFM pipe tables render to HTML table elements."""
    md = "| Col A | Col B |\n| --- | --- |\n| 1 | 2 |"
    html = render_markdown(md)
    assert "<table>" in html
    assert "<th>Col A</th>" in html
    assert "<td>1</td>" in html


def test_render_markdown_gfm_strikethrough() -> None:
    """GFM strikethrough renders to <s> tags."""
    html = render_markdown("~~old text~~")
    assert "<s>old text</s>" in html


def test_render_markdown_breaks_true() -> None:
    """Single newlines inside paragraphs become <br /> (matching marked breaks: true)."""
    html = render_markdown("line one\nline two")
    assert "<br" in html
    assert "line one" in html
    assert "line two" in html


def test_render_markdown_raw_html_passthrough() -> None:
    """Raw HTML embedded in Markdown passes through losslessly."""
    raw = '<div class="callout"><p>Seed <strong>HTML</strong> post</p></div>'
    html = render_markdown(raw)
    assert '<div class="callout">' in html
    assert "<p>Seed <strong>HTML</strong> post</p>" in html


def test_render_markdown_empty_string() -> None:
    """Empty Markdown yields empty HTML."""
    assert render_markdown("") == ""


def test_calculate_reading_time_minimum_one_minute() -> None:
    """Short or empty HTML always yields at least 1 minute."""
    assert calculate_reading_time("") == 1
    assert calculate_reading_time("<p>สวัสดี</p>") == 1


def test_calculate_reading_time_scales_per_1000_non_whitespace_chars() -> None:
    """Reading time uses ceil(len(plain_text_no_whitespace) / 1000)."""
    # Exactly 1000 non-whitespace chars -> 1 minute
    assert calculate_reading_time(f"<p>{'ก' * 1000}</p>") == 1
    # 1001 non-whitespace chars -> 2 minutes
    assert calculate_reading_time(f"<p>{'ก' * 1001}</p>") == 2
    # Whitespace and HTML tags are excluded from the character count
    padded_html = f"<div class='very-long-class-name'>{'   '.join(['ก' * 500, 'ข' * 500])}</div>"
    assert calculate_reading_time(padded_html) == 1
    # 2500 Thai chars -> 3 minutes
    assert calculate_reading_time(f"<p>{'ก' * 2500}</p>") == 3
