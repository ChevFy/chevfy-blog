"""Thai-safe UTF-8 slug generation matching SPEC Section 6."""

import re
import unicodedata

_WHITESPACE_RE = re.compile(r"\s+")
_MULTI_DASH_RE = re.compile(r"-+")
_ALLOWED_UNICODE_CATEGORIES = frozenset({"L", "M", "N"})


def slugify(text: str) -> str:
    """Convert arbitrary text into a Thai-safe UTF-8 URL slug.

    Keeps Unicode letters (``L``), combining marks (``M`` — including Thai vowels and
    tone marks such as ``ั``, ``ี``, ``ุ``, ``ู``, ``่``, ``้``, ``๊``, ``๋``, ``์``),
    numbers (``N``), and hyphens.
    """
    normalized = unicodedata.normalize("NFC", text).strip().lower()
    dashed = _WHITESPACE_RE.sub("-", normalized)
    filtered = "".join(
        ch
        for ch in dashed
        if ch == "-" or unicodedata.category(ch)[0] in _ALLOWED_UNICODE_CATEGORIES
    )
    return _MULTI_DASH_RE.sub("-", filtered).strip("-")
