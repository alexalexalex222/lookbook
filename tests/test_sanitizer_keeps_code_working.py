"""The scrubber takes identity out of the library's pages. It must not break their code."""

from __future__ import annotations

import pytest

from design_router_mcp.sanitizer import sanitize_source_text, scan_source_hygiene


@pytest.mark.parametrize(
    "code",
    [
        "const random = () => ((t ^ t >>> 14) >>> 0) / 4294967296;",
        "let r = 7; const next = () => (r = r * 16807 % 2147483647) / 2147483647;",
        "let s = 2166136261; s = Math.imul(s ^ (s >>> 15), 2246822507);",
        "const MARS = [252.2503235, 77.45779628], MU = 398600.4418, PI = 3.1415926535;",
        "const FONT = '1:00427F4000 2:4261514946 3:2141454B31';",
        '<path d="M120 340 1200 560 330 1400z"/>',
        "document.createElementNS('http://www.w3.org/2000/svg', 'path');",
        "mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cpath transform='rotate(45)'/%3E%3C/svg%3E\");",
        ".hill { aspect-ratio: 4 / 5; } .four { grid-area: 4 / 1 / 5 / 4; }",
        "const SHAPES = [['4 by 5', 4 / 5]];",
        "console.info(error); this.info = info; gl.uniform2f(p.at.org, x0, y1); return model.info = { top, way };",
        "const TAPE = build(FILM); const looks = { tape: build(TAPE) };",
        ".tape-stop { color: var(--tape-ink); }",
        "const SAFE = /^(https?:|mailto:)/i;",
        "Water that runs off the house has to go somewhere.",
    ],
)
def test_code_and_ordinary_words_are_left_alone(code: str) -> None:
    assert sanitize_source_text(code) == code
    assert scan_source_hygiene(code) == []


@pytest.mark.parametrize(
    ("source", "expected"),
    [
        ('<a href="tel:+19125550161">912.555.0161</a>', '<a href="[PHONE]">[PHONE]</a>'),
        ("Call (478) 555-0163 today", "Call [PHONE] today"),
        ("const PHONE = '7065550145'", "const PHONE = '[PHONE]'"),
        ("Call 7062348890 before noon", "Call [PHONE] before noon"),
        ("write to studio@terraverdeecoscapes.example", "write to [EMAIL]"),
        ("see acmeroofing.com for more", "see [URL] for more"),
        ("<title>Willowbend Dental, Savannah</title>", "<title>[BUSINESS_NAME], Savannah</title>"),
        ("<h1>TAPE: what your order does</h1>", "<h1>[BUSINESS_NAME]: what your order does</h1>"),
        ("Rated 4.9/5 by neighbors", "Rated [VERIFY_FROM_BRIEF] by neighbors"),
        ("5/5 stars", "[VERIFY_FROM_BRIEF] stars"),
        ("background: url(assets/walnut.webp) center / cover;", "background: none center / cover;"),
        ("`https://shop.test/p/${sku.toLowerCase()}`", "`[URL]${sku.toLowerCase()}`"),
    ],
)
def test_identity_and_claims_are_still_taken_out(source: str, expected: str) -> None:
    assert sanitize_source_text(source) == expected
    assert scan_source_hygiene(sanitize_source_text(source)) == []


def test_a_removed_photo_says_what_it_showed() -> None:
    cleaned = sanitize_source_text('<img src="assets/sugar.webp" alt="A ball of amber sugar paste">')
    assert cleaned == "<!-- SVG/CSS visual required; raster source removed: A ball of amber sugar paste -->"
    assert sanitize_source_text('<img src="a.webp" alt="">') == "<!-- SVG/CSS visual required; raster source removed -->"
