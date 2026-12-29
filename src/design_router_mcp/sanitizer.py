from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class HygieneHit:
    kind: str
    value: str
    start: int
    end: int


PHONE_RE = re.compile(r"(?<![\w])(?:\+?1[\s.\-]?)?(?:\(?\d{3}\)?[\s.\-]?)\d{3}[\s.\-]?\d{4}(?![\w])")
EMAIL_RE = re.compile(r"\b[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}\b", re.IGNORECASE)
# W3C namespaces are part of the code, not links: an SVG without one does not draw.
HTTP_URL_RE = re.compile(r"https?://(?!www\.w3\.org/)[^\s\"')<>`$]+", re.IGNORECASE)
DOMAIN_RE = re.compile(r"\b(?:www\.)?[a-z0-9][a-z0-9\-]{1,62}\.(?:com|net|org|co|io|biz|info|us)\b", re.IGNORECASE)
MAILTO_RE = re.compile(r"mailto:[\w%][^\"'\s<>`$]*", re.IGNORECASE)
TEL_RE = re.compile(r"tel:[+\d(][^\"'\s<>`$]*", re.IGNORECASE)
LOCAL_PATH_RE = re.compile(r"/Users/[^\"'\s<>]+")
IMAGE_TAG_RE = re.compile(r"<\s*(?:img|picture|source)\b[^>]*>", re.IGNORECASE | re.DOTALL)
SRCSET_RE = re.compile(r"\s(?:src|srcset)\s*=\s*(['\"])[^'\"]*(?:https?://|data:image(?!/svg)|\.jpg|\.jpeg|\.png|\.webp|\.gif)[^'\"]*\1", re.IGNORECASE)
# Reads the whole quoted address, so a ")" inside it cannot cut the match short.
CSS_RASTER_URL_RE = re.compile(
    r"url\(\s*(?:"
    r"\"(?!data:image/svg)(?:https?://|data:image|[^\"]*\.(?:jpg|jpeg|png|webp|gif))[^\"]*\""
    r"|'(?!data:image/svg)(?:https?://|data:image|[^']*\.(?:jpg|jpeg|png|webp|gif))[^']*'"
    r"|(?!['\"]|data:image/svg)(?:https?://|data:image|[^)'\"]*\.(?:jpg|jpeg|png|webp|gif))[^)]*"
    r")\s*\)",
    re.IGNORECASE,
)
EXTERNAL_LINK_TAG_RE = re.compile(
    r"<link\b(?=[^>]*\bhref\s*=\s*(['\"])(?:https?://|\[URL\]))[^>]*>\s*",
    re.IGNORECASE | re.DOTALL,
)
EXTERNAL_SCRIPT_TAG_RE = re.compile(
    r"<script\b(?=[^>]*\bsrc\s*=\s*(['\"])(?:https?://|\[URL\]))[^>]*>\s*</script>\s*",
    re.IGNORECASE | re.DOTALL,
)
EXTERNAL_IMPORT_RE = re.compile(
    r"@import\s+(?:url\(\s*)?(['\"]?)(?:https?://|\[URL\])[^;)\n]*\1\s*\)?\s*;?",
    re.IGNORECASE,
)
EXTERNAL_FONT_FACE_RE = re.compile(
    r"@font-face\s*\{(?=[^}]*?(?:https?://|\[URL\]))[^}]*\}\s*",
    re.IGNORECASE | re.DOTALL,
)
PLACEHOLDER_URL_RE = re.compile(r"url\(\s*(['\"]?)\[URL\]\1\s*\)", re.IGNORECASE)
# A bare "4 / 5" is a picture shape or a grid row. It is a rating with a decimal
# ("4.9/5") or when the words say so ("5/5 stars", "5 / 5 on Google").
STAR_RATING_RE = re.compile(r"(?:\b[0-5]\.\d\s*/\s*5\b|\b[0-5]\s*/\s*5(?=\s*(?:stars?\b|rating|reviews?\b|from\b|on\s+[A-Z]))|\b\d(?:\.\d)?\s*-\s*star\b|\b\d(?:\.\d)?\s*star\b|\bfive\s*star\b|⭐+)", re.IGNORECASE)
YEARS_CLAIM_RE = re.compile(r"\b(?:since\s+\d{4}|\d{1,3}\+?\s+(?:years?|yrs?)(?:\s+of\s+[a-z ]{2,28})?)\b", re.IGNORECASE)
LARGE_PROOF_RE = re.compile(r"\b\d+(?:\.\d+)?\s*k\+?\s+(?:projects?|jobs?|clients?|customers?|moves?|installs?|reviews?)\b", re.IGNORECASE)
AWARD_CLAIM_RE = re.compile(r"\b(?:A\+\s*BBB|BBB|award[-\s]?winning|certified|#\s*1|number\s+one|best[-\s]?rated|top[-\s]?rated|trusted\s+experts?)\b", re.IGNORECASE)
TESTIMONIAL_RE = re.compile(r"\b(?:testimonial|testimonials|review\s+quote|review\s+quotes|reviewer|verified\s+reviews?)\b", re.IGNORECASE)
REVIEW_AUTHOR_RE = re.compile(r"(?:--|—)\s*[A-Z][A-Za-z .'-]{1,40},\s*[A-Z][A-Za-z .'-]{1,40}")

KNOWN_BRAND_TOKENS = (
    # Library reference-brand identities (synthetic). Longest forms first so the
    # alternation neutralizes the full name before any shorter overlapping token.
    "Cedarbrook Dental Associates",
    "Ashgrove Landscape & Design",
    "Cresthaul Moving of Augusta",
    "Beaconframe Construction",
    "Thermaline Heating & Air",
    "Oakline Custom Cabinets",
    "Finchline Body & Paint",
    "Velvet Fig Wax Studio",
    "Axlecraft Garage Door",
    "Terraverde Ecoscapes",
    "Mosswood Landscaping",
    "Emberforge Fight Gym",
    "Copperbeam Flooring",
    "Harborpipe Plumbing",
    "Stillwater Plumbing",
    "Summitline Roofing",
    "Stackpoint Storage",
    "Solace Medical Spa",
    "Ashgrove Landscape",
    "Thermaline Heating",
    "Pipewise Plumbing",
    "Silverwave MedSpa",
    "Willowbend Dental",
    "Oakline Cabinetry",
    "Cresthaul Moving",
    "Rivergate Dental",
    "Gullwing Roofing",
    "Oakline Cabinets",
    "Ridgecap Roofing",
    "Voltway Electric",
    "Quayside Dental",
    "Lumena Wellness",
    "Aurelia Med Spa",
    "Hale & Winslow",
    "Foster & Quinn",
    "Gatewood Fence",
    "Spa Larkspur",
    "Velvet Fig",
    "Emberforge",
    "Ashgrove",
)

CASE_SENSITIVE_BRAND_TOKENS = (
    # Synthetic/localhost donor identities captured for router pattern packs.
    # Keep these case-sensitive so common words such as "tape" and "epoch" are
    # not over-sanitized in unrelated user briefs.
    "AETHON",
    "Meridian",
    "Ardent",
    "TAPE",
    "Epoch",
    "Pénombre",
    "PÉNOMBRE",
    "TACET",
    "Umbra",
    "PHOSPHOR",
)

CONTEXTUAL_BRAND_PATTERNS = (
    # Lowercase docs donor identity appears in package/import/command contexts.
    # Avoid replacing the ordinary English word "epoch" in prose.
    r"(?<=install\s)epoch\b",
    r"\bepoch(?=(?:/|\s+(?:Docs|Labs|Cloud|deploy|dev|init|schema|react)))",
    r"\bpénombre\b",
    r"\btacet\b",
    r"\bumbra\b",
    r"\bphosphor\b",
)

DONOR_COPY_PHRASES = (
    "Mass to orbit",
    "Read the tape",
    "tape   tape   tape",
    "tape tape tape",
    "Trust the screen",
    "Everything the desk reads, in one surface",
    "The market is moving",
    "Five hours await",
    "Engineered to disappear",
    "Most headphones have a sound",
    "Nothing here is decorative",
    "The quietest thing we build is the silence",
)

_BARE_DIGITS_RE = re.compile(r"\+?\d+")
_CODE_BEFORE = set("=*/%+-(<>&|^?:;[{,~")
_CODE_AFTER = set("*/%+-&|^);]},=<>?:n")
_DECLARATION_RE = re.compile(r"(?:\b(?:const|let|var|function|class|return|typeof|new|of|in)\s+|\.\.\.)$")


_EMBEDDED_DATA = re.compile(r"(data:[\w.+/-]+(?:;[\w=.+-]+)*;base64,)([A-Za-z0-9+/=]{200,})")


def leave_out_embedded_data(text: str) -> str:
    """Swap a picture, font or model written into the code as text for a short note of its size."""
    return _EMBEDDED_DATA.sub(lambda m: f"{m[1]}LEFT-OUT-{len(m[2]) * 3 // 4096 or 1}-KB", text)


def _is_phone(match: re.Match[str]) -> bool:
    """Tell a phone number from the constants and decimals in drawing code."""

    text, value = match.string, match.group(0)
    if value.startswith("+"):
        return True
    before = text[max(0, match.start() - 2) : match.start()]
    if re.fullmatch(r"\d+\.\d+", value) or re.search(r"\d\.$", before):
        return False
    digits = re.sub(r"\D", "", value)[-10:]
    if "555" in (digits[:3], digits[3:6]):
        return True
    left = text[: match.start()].rstrip()[-1:]
    right = text[match.end() : match.end() + 40].lstrip()[:1]
    if not _BARE_DIGITS_RE.fullmatch(value):
        # "120 340 1200 5" is a path. A phone number does not run on into more numbers.
        return not (left.isdigit() or right.isdigit())
    if left in "'\"`" and right in "'\"`":
        return True
    if left == ">" and right == "<":
        return True
    return left not in _CODE_BEFORE and right not in _CODE_AFTER


def _is_domain(match: re.Match[str]) -> bool:
    """Tell an address from a property such as ``console.info`` or ``p.at.org``."""

    text, value = match.string, match.group(0).lower()
    if value == "www.w3.org" or value.startswith("www."):
        return value != "www.w3.org"
    before = text[max(0, match.start() - 1) : match.start()]
    if before in {"@", "/"}:
        return True
    if before == "." and text[max(0, match.start() - 2) : match.start() - 1].isidentifier():
        return False
    if value.split(".")[0] in {"this", "console", "self", "window", "module", "logger", "log"}:
        return False
    return not re.match(r"\s*=(?![=>])|\(|\[|\.[a-z_$][\w$]*\s*[=.(,)\[]", text[match.end() : match.end() + 40])


def _is_name(match: re.Match[str]) -> bool:
    """Tell a business name in the copy from the same word used as an identifier."""

    text = match.string
    before, after = text[max(0, match.start() - 24) : match.start()], text[match.end() : match.end() + 12]
    if before[-1:] in {"-", "_", "$", ".", "#"} or after[:1] in {"-", "_", "$"}:
        return False
    if _DECLARATION_RE.search(before) and re.match(r"\s*[=({;,)\].]", after):
        return False
    if before[-1:] == ">" or after[:1] == "<":
        return True
    if re.match(r"\.[A-Za-z_$]|\[|\(", after):
        return False
    left, right = before.rstrip()[-1:], after.lstrip()[:1]
    return not (left in _CODE_BEFORE and right in _CODE_AFTER - {"n"})


_CHECKS: dict[str, Callable[[re.Match[str]], bool]] = {
    "phone": _is_phone,
    "domain": _is_domain,
    "brand_identity": _is_name,
}


def _replace(kind: str, pattern: re.Pattern[str], placeholder: str, text: str) -> str:
    """Swap the real hits of ``kind`` and leave look-alikes in the code untouched."""

    check = _CHECKS.get(kind)
    if check is None:
        return pattern.sub(placeholder, text)
    return pattern.sub(lambda match: placeholder if check(match) else match.group(0), text)


SCAN_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("tel_link", TEL_RE),
    ("mailto_link", MAILTO_RE),
    ("email", EMAIL_RE),
    ("phone", PHONE_RE),
    ("local_path", LOCAL_PATH_RE),
    ("external_url", HTTP_URL_RE),
    ("domain", DOMAIN_RE),
    ("image_tag", IMAGE_TAG_RE),
    ("image_src", SRCSET_RE),
    ("css_raster_url", CSS_RASTER_URL_RE),
    ("star_rating", STAR_RATING_RE),
    ("years_claim", YEARS_CLAIM_RE),
    ("large_proof_claim", LARGE_PROOF_RE),
    ("award_claim", AWARD_CLAIM_RE),
    ("testimonial", TESTIMONIAL_RE),
    ("review_author", REVIEW_AUTHOR_RE),
)


def _brand_pattern() -> re.Pattern[str]:
    escaped = [re.escape(token) for token in KNOWN_BRAND_TOKENS]
    return re.compile(r"\b(?:" + "|".join(escaped) + r")\b", re.IGNORECASE)


BRAND_RE = _brand_pattern()
CASE_SENSITIVE_BRAND_RE = re.compile(r"\b(?:" + "|".join(re.escape(token) for token in CASE_SENSITIVE_BRAND_TOKENS) + r")\b")
CONTEXTUAL_BRAND_RE = re.compile(r"(?:" + "|".join(CONTEXTUAL_BRAND_PATTERNS) + r")")
DONOR_COPY_RE = re.compile(r"(?:" + "|".join(re.escape(phrase) for phrase in DONOR_COPY_PHRASES) + r")", re.IGNORECASE)


def scan_source_hygiene(text: str) -> list[HygieneHit]:
    """Return source hygiene hits that should not be handed to local models raw."""

    hits: list[HygieneHit] = []
    patterns = (
        *SCAN_PATTERNS,
        ("brand_identity", BRAND_RE),
        ("brand_identity", CASE_SENSITIVE_BRAND_RE),
        ("brand_identity", CONTEXTUAL_BRAND_RE),
        ("donor_copy_phrase", DONOR_COPY_RE),
    )
    for kind, pattern in patterns:
        check = _CHECKS.get(kind)
        for match in pattern.finditer(text):
            if check is None or check(match):
                hits.append(HygieneHit(kind=kind, value=match.group(0)[:160], start=match.start(), end=match.end()))
    hits.sort(key=lambda hit: (hit.start, hit.end, hit.kind))
    deduped: list[HygieneHit] = []
    seen: set[tuple[str, int, int]] = set()
    for hit in hits:
        key = (hit.kind, hit.start, hit.end)
        if key in seen:
            continue
        seen.add(key)
        deduped.append(hit)
    return deduped


def hygiene_hits_to_dicts(hits: list[HygieneHit], *, limit: int = 20) -> list[dict[str, object]]:
    return [asdict(hit) for hit in hits[:limit]]


def _describe_picture(match: re.Match[str]) -> str:
    """Take a photo out, and say what it showed so the reader can draw or replace it."""

    alt = re.search(r"\balt\s*=\s*(['\"])(.*?)\1", match.group(0), re.IGNORECASE | re.DOTALL)
    words = " ".join(alt.group(2).split()) if alt else ""
    if not words or re.search(r"[<>`$\\{}'\"]|--", words):
        return "<!-- SVG/CSS visual required; raster source removed -->"
    return f"<!-- SVG/CSS visual required; raster source removed: {words[:160]} -->"


def sanitize_source_text(text: str) -> str:
    """Neutralize donor identity, proof claims, and raster/external assets.

    The sanitizer intentionally uses placeholders rather than invented replacement
    copy so packets stay useful without modeling unsafe claims.
    """

    if not text:
        return ""
    sanitized = text
    sanitized = re.sub(r"<\s*picture\b[^>]*>.*?<\s*/\s*picture\s*>", _describe_picture, sanitized, flags=re.IGNORECASE | re.DOTALL)
    sanitized = IMAGE_TAG_RE.sub(_describe_picture, sanitized)
    sanitized = SRCSET_RE.sub("", sanitized)
    sanitized = CSS_RASTER_URL_RE.sub("none", sanitized)
    sanitized = TEL_RE.sub("[PHONE]", sanitized)
    sanitized = MAILTO_RE.sub("[EMAIL]", sanitized)
    sanitized = EMAIL_RE.sub("[EMAIL]", sanitized)
    sanitized = _replace("phone", PHONE_RE, "[PHONE]", sanitized)
    sanitized = LOCAL_PATH_RE.sub("[LOCAL_PATH]", sanitized)
    sanitized = HTTP_URL_RE.sub("[URL]", sanitized)
    sanitized = _replace("domain", DOMAIN_RE, "[URL]", sanitized)
    sanitized = _replace("brand_identity", BRAND_RE, "[BUSINESS_NAME]", sanitized)
    sanitized = _replace("brand_identity", CASE_SENSITIVE_BRAND_RE, "[BUSINESS_NAME]", sanitized)
    sanitized = _replace("brand_identity", CONTEXTUAL_BRAND_RE, "[BUSINESS_NAME]", sanitized)
    sanitized = DONOR_COPY_RE.sub("[DONOR_COPY]", sanitized)
    sanitized = REVIEW_AUTHOR_RE.sub("[VERIFY_FROM_BRIEF]", sanitized)
    sanitized = STAR_RATING_RE.sub("[VERIFY_FROM_BRIEF]", sanitized)
    sanitized = YEARS_CLAIM_RE.sub("[VERIFY_FROM_BRIEF]", sanitized)
    sanitized = LARGE_PROOF_RE.sub("[VERIFY_FROM_BRIEF]", sanitized)
    sanitized = AWARD_CLAIM_RE.sub("[VERIFY_FROM_BRIEF]", sanitized)
    sanitized = TESTIMONIAL_RE.sub("[VERIFY_FROM_BRIEF]", sanitized)
    return sanitized


def strip_external_dependencies(text: str) -> str:
    """Remove network-loaded code, fonts, and assets from emitted reference code.

    Source excerpts are still allowed to use inline SVG, CSS, and local/system
    fonts. This transform is request-scoped by the renderer for briefs that require
    a self-contained build.
    """

    if not text:
        return ""
    cleaned = EXTERNAL_SCRIPT_TAG_RE.sub("", text)
    cleaned = EXTERNAL_LINK_TAG_RE.sub("", cleaned)
    cleaned = EXTERNAL_IMPORT_RE.sub("", cleaned)
    cleaned = EXTERNAL_FONT_FACE_RE.sub("", cleaned)
    cleaned = PLACEHOLDER_URL_RE.sub("none", cleaned)

    def _drop_font_loader_comment(match: re.Match[str]) -> str:
        value = match.group(0).lower()
        markers = (
            "google font",
            "font load",
            "font loading",
            "required load",
            "copy them into <head>",
            "fonts.googleapis",
            "fonts.gstatic",
        )
        return "" if any(marker in value for marker in markers) else match.group(0)

    cleaned = re.sub(
        r"<!--.*?-->",
        _drop_font_loader_comment,
        cleaned,
        flags=re.DOTALL,
    )
    cleaned = re.sub(
        r"/\*.*?\*/",
        _drop_font_loader_comment,
        cleaned,
        flags=re.DOTALL,
    )
    return cleaned.strip()
