from __future__ import annotations

import re
from dataclasses import dataclass

from . import guidance
from .rules import RoutingRules, load_routing_rules
from .sanitizer import sanitize_source_text, strip_external_dependencies
from .schemas import (
    CodeFile,
    DesignContextRequest,
    LoadedPack,
    OptionalPattern,
    PatternCardTier,
    RenderedPacket,
    RouteResolution,
    TokenMode,
)


def estimate_tokens(text: str) -> int:
    return max(1, len(text) // 4)


def _trim(text: str, max_chars: int | None = None) -> str:
    """Compatibility helper retained for callers; packet text is never clipped."""
    return (text or "").strip()


def _request_forbids_external_dependencies(
    request: DesignContextRequest | None,
) -> bool:
    if request is None:
        return False
    text = " ".join(request.constraints).lower().replace("_", " ").replace("-", " ")
    return any(
        phrase in text
        for phrase in (
            "no external dependencies",
            "no external assets",
            "self contained",
            "single file",
            "offline",
        )
    )


def _prepare_code_for_request(
    code: str,
    request: DesignContextRequest | None,
) -> str:
    if _request_forbids_external_dependencies(request):
        return strip_external_dependencies(code)
    return code


def _code_block(
    language: str,
    code: str,
    *,
    max_chars: int | None = None,
    request: DesignContextRequest | None = None,
) -> str:
    code = _prepare_code_for_request(code, request)
    code = _trim(code, max_chars)
    if not code:
        return ""
    return f"```{language or 'text'}\n{code}\n```"


def _code_file_block(
    file: CodeFile,
    *,
    max_chars: int | None = None,
    request: DesignContextRequest | None = None,
) -> str:
    return (
        f"### Full File `{file.label}`\n"
        f"{_code_block(file.language, file.content, max_chars=max_chars, request=request)}"
    )


@dataclass(frozen=True)
class _Section:
    title: str
    body: str
    required: bool = False

    def render(self) -> str:
        body = self.body.strip()
        return f"# {self.title}\n{body}" if body else f"# {self.title}"


def _join_bullets(items: list[str]) -> str:
    return "\n".join(f"- {item}" for item in items if item)


def _selected_route(resolution: RouteResolution) -> str:
    confidence = resolution.route_meta.get("route_confidence", {})
    lines = [
        f"anchor: `{resolution.anchor_pack.manifest.pack_id}` (score {resolution.anchor_score.total})",
        f"surface kind: `{resolution.normalized_request.surface_kind}`",
        f"task archetype: `{resolution.normalized_request.task_archetype or 'none'}` "
        f"(confidence {resolution.normalized_request.task_archetype_confidence:.2f})",
        f"route decision: `{confidence.get('decision', 'unknown')}` "
        f"(confidence {confidence.get('value', 0):.2f}; margin {confidence.get('margin', 0)})",
        f"vertical: `{resolution.normalized_request.specialty_service_class or 'none (unrouted)'}`",
        f"matched motifs: {', '.join('`' + t + '`' for t in resolution.normalized_request.motif_tags) or 'none'}",
        f"matched strengths: {', '.join('`' + t + '`' for t in resolution.normalized_request.strength_tags) or 'none'}",
    ]
    if resolution.normalized_request.task_archetype_ambiguous:
        candidates = ", ".join(
            f"`{candidate.name}` ({candidate.confidence:.2f})"
            for candidate in resolution.normalized_request.task_archetype_candidates[:3]
        )
        lines.append(f"archetype ambiguity: {candidates or 'multiple plausible workflows'}")
    if confidence.get("needs_clarification"):
        lines.append(
            "provisional route: do not treat this anchor as final until the primary workflow is clarified."
        )
        if confidence.get("clarification_question"):
            lines.append(f"clarification question: {confidence['clarification_question']}")
    if resolution.hero_reference_pack is not None:
        lines.append(f"hero reference: `{resolution.hero_reference_pack.manifest.pack_id}`")
    if resolution.support_bank is not None and resolution.selected_examples:
        display_map = _example_display_map(resolution)
        examples = ", ".join(f"`{_display_id(display_map, s.example_id)}` ({s.score})" for s in resolution.selected_examples) or "none"
        lines.append(f"support bank: `{resolution.support_bank.manifest.pack_id}`")
        lines.append(f"support examples: {examples}")
    if resolution.optional_patterns:
        source_packs = sorted({pattern.pack_id for pattern in resolution.optional_patterns})
        lines.append(
            f"optional pattern shelf: {len(resolution.optional_patterns)} inlined Pattern Cards from "
            f"{len(source_packs)} golden sets; {len(resolution.optional_pattern_catalog)} total "
            "qualified cards are available for explicit expansion."
        )
    source_selection = resolution.route_meta.get("source_selection", {})
    if source_selection.get("anchor_self_sufficient"):
        lines.append(
            "secondary source policy: the selected anchor covers the requested UX jobs; "
            "more examples and parts would only repeat it, so none are here."
        )
    alternatives = resolution.route_meta.get("anchor_alternatives") or []
    if alternatives and (
        confidence.get("decision") != "route"
        or float(confidence.get("value", 0) or 0) < 0.72
    ):
        lines.append("runners-up, listed so you can judge the choice. Don't blend two of them:")
        for alt in alternatives:
            tasks = ", ".join(alt.get("supports_tasks", [])) or "none"
            lines.append(f"alt anchor: `{alt.get('pack_id')}` (score {alt.get('score')}), for: {tasks.replace('_', ' ')}")
    return _join_bullets(lines)


def _full_anchor_build(resolution: RouteResolution) -> str:
    files = resolution.route_meta.get("anchor_full_source") or []
    if not files:
        return ""
    kind = resolution.normalized_request.surface_kind
    what = "game" if kind == guidance.GAME else ("tool" if kind in guidance.TOOLS else "page")
    parts = [guidance.FULL_EXAMPLE.format(what=what, pack_id=resolution.anchor_pack.manifest.pack_id)]
    for f in files:
        rel = str(f.get("path", "file"))
        text = str(f.get("text", ""))
        lang = "html" if rel.endswith(".html") else ("css" if rel.endswith(".css") else ("js" if rel.endswith(".js") else "text"))
        parts.append(f"**`{rel}`** ({f.get('chars', 0):,} chars):\n{_code_block(lang, text, request=resolution.request)}")
    return "\n\n".join(parts)


def _source_inventory(resolution: RouteResolution) -> str:
    lines = [
        "This is the selected code map for repeatable builds. Prefer these exact source pulls over guessing from screenshots.",
        f"anchor pack: `{resolution.anchor_pack.manifest.pack_id}`",
    ]
    if resolution.anchor_pack.manifest.source_paths:
        for rel in resolution.anchor_pack.manifest.source_paths:
            lines.append(f"anchor source file: `{rel}`")
    else:
        lines.append("anchor source file: none declared")
    if resolution.hero_reference_pack is not None:
        lines.append(f"hero reference pack: `{resolution.hero_reference_pack.manifest.pack_id}`")
        for rel in resolution.hero_reference_pack.manifest.source_paths:
            lines.append(f"hero reference source file: `{rel}`")
    if resolution.support_bank is not None and resolution.selected_examples:
        display_map = _example_display_map(resolution)
        lines.append(f"support bank: `{resolution.support_bank.manifest.pack_id}`")
        for selection in resolution.selected_examples:
            example = resolution.support_bank.example_summaries.get(selection.example_id)
            source_dir = example.source_dir if example is not None else resolution.support_bank.manifest.source_dirs.get(selection.example_id, "")
            display_id = _display_id(display_map, selection.example_id)
            lines.append(f"support example: `{display_id}`")
            if source_dir:
                lines.append(f"support source dir: `{source_dir}`")
            if example is not None and example.preview_path:
                lines.append(f"support preview path: `{example.preview_path}`")
            lines.append(
                "operator excerpt pull: "
                f"`get_source_excerpt(pack_id=\"{resolution.support_bank.manifest.pack_id}\", "
                f"example_id=\"{selection.example_id}\", include_full=true, include_section_snippets=true)`"
            )
    for pattern in resolution.optional_patterns:
        lines.append(f"optional pattern: `{pattern.pattern_id}`")
        if pattern.source_kind == "support_example" and pattern.example_id:
            lines.append(
                "optional pattern provenance pull: "
                f"`get_source_excerpt(pack_id=\"{pattern.pack_id}\", "
                f"example_id=\"{pattern.example_id}\", include_full=true, include_section_snippets=true)`"
            )
        else:
            lines.append(
                "auxiliary treatment summary only: this route does not approve donor markup or a full-source pull "
                "from the runner-up anchor."
            )
    if resolution.optional_pattern_catalog:
        lines.append(
            "catalog expansion: call `get_pattern_card` with the same request, a catalog `pattern_id`, "
            "and tier `S`, `M`, or `L`; only that card is returned."
        )
    return _join_bullets(lines)


def _score_line(label: str, score) -> str:
    return (
        f"{label}: `{score.pack_id}` total={score.total} "
        f"surface={score.surface} family_fit={score.family_fit} task_fit={score.task_fit} "
        f"signature_fit={score.signature_fit} retrieval_fit={score.retrieval_fit} "
        f"anti_pattern={score.anti_pattern} motif={score.motif} tone={score.tone} "
        f"layout={score.layout} request_bias={score.request_bias} confidence={score.confidence}"
    )


def _route_diagnostics(resolution: RouteResolution) -> str:
    lines = [_score_line("anchor score", resolution.anchor_score)]
    if resolution.anchor_score.matched_terms:
        for key, values in resolution.anchor_score.matched_terms.items():
            if values:
                lines.append(f"anchor matched {key}: {', '.join('`' + value + '`' for value in values)}")
    if resolution.support_bank_score is not None:
        lines.append(_score_line("support bank score", resolution.support_bank_score))
    display_map = _example_display_map(resolution)
    for selection in resolution.selected_examples:
        display_id = _display_id(display_map, selection.example_id)
        bits = [
            f"support `{display_id}` score={selection.score}",
            f"strengths={selection.strength_overlap or []}",
            f"motifs={selection.motif_overlap or []}",
            f"tokens={selection.matched_tokens or []}",
        ]
        if selection.conflicting_strength_tags or selection.conflicting_motif_tags:
            bits.append(f"conflicts={selection.conflicting_strength_tags + selection.conflicting_motif_tags}")
        lines.append("; ".join(bits))
    for pattern in resolution.optional_patterns:
        lines.append(
            f"optional pattern `{pattern.pattern_id}` score={pattern.score}; "
            f"domain={pattern.domain_fit}; mechanic={pattern.mechanic_fit}; "
            f"roles={pattern.ux_roles or []}; priority={pattern.priority_roles or []}; "
            f"matches={pattern.matched_terms or []}; axes={pattern.score_axes or {}}"
        )
    lines.append("Repeatability rule: same vertical + same selected anchor + same top support example should stay stable across paraphrases of the same business niche.")
    return _join_bullets(lines)


def _anchor_grammar(pack: LoadedPack) -> str:
    m = pack.manifest
    lines = [f"`{m.pack_id}` is the closest finished example to this brief. Learn from it. Don't dress it up as this business."]
    if pack.principles_markdown.strip():
        notes = "\n".join(line for line in pack.principles_markdown.splitlines() if not line.startswith("# ")).strip()
        return f"{_join_bullets(lines)}\n\n{notes}"
    return _join_bullets(lines)


def _visual_references(resolution: RouteResolution) -> str:
    lines: list[str] = [
        "Reference-only: screenshots and previews describe visual grammar. Do not place these paths in the generated page, and do not use them as `<img>`, `<picture>`, `<source>`, or CSS `background-image` assets unless the user explicitly supplied those exact image files for the target site.",
    ]
    display_map = _example_display_map(resolution)
    visual_packs = [
        ("anchor", resolution.anchor_pack),
        ("hero_reference", resolution.hero_reference_pack),
        ("support", resolution.support_bank),
        *[("optional_anchor", pack) for pack in resolution.auxiliary_anchor_packs],
    ]
    for label, pack in visual_packs:
        if pack is None:
            continue
        for path in pack.manifest.screenshot_paths:
            lines.append(f"{label} screenshot: `{path}`")
        for example_id, path in pack.manifest.preview_paths.items():
            if label == "support" and example_id not in resolution.selected_example_ids:
                continue
            preview_id = _display_id(display_map, example_id) if label == "support" else example_id
            lines.append(f"{label} preview `{preview_id}`: `{path}`")
    return _join_bullets(lines or ["No screenshot paths declared. Build from code excerpts and manifest grammar only."])


def _example_display_id(example_id: str, *, mechanical: bool, index: int) -> str:
    if mechanical:
        return f"mechanical-ux-donor-{index + 1}"
    return example_id


def _is_mechanical_selection(resolution: RouteResolution, selection) -> bool:
    mechanical_ids = set(resolution.route_meta.get("mechanical_donor_ids") or [])
    return selection.example_id in mechanical_ids or bool(selection.ux_role_match)


def _example_display_map(resolution: RouteResolution) -> dict[str, str]:
    mapping: dict[str, str] = {}
    mech_index = 0
    for selection in resolution.selected_examples:
        if _is_mechanical_selection(resolution, selection):
            mapping[selection.example_id] = _example_display_id(selection.example_id, mechanical=True, index=mech_index)
            mech_index += 1
        else:
            mapping[selection.example_id] = selection.example_id
    for example_id in resolution.route_meta.get("mechanical_donor_ids") or []:
        if example_id not in mapping:
            mapping[example_id] = _example_display_id(example_id, mechanical=True, index=mech_index)
            mech_index += 1
    return mapping


def _display_id(display_map: dict[str, str], example_id: str) -> str:
    return display_map.get(example_id, example_id)


def _support_roles(resolution: RouteResolution) -> str:
    if resolution.support_bank is None or not resolution.selected_examples:
        return "No second example was close enough to help. The brief and the first example are enough."
    lines = ["More finished examples near this brief. Each found a different idea. Read them to see how far apart good answers can be, then find another."]
    display_map = _example_display_map(resolution)
    for selection in resolution.selected_examples:
        example = resolution.support_bank.example_summaries.get(selection.example_id)
        display_id = _display_id(display_map, selection.example_id)
        mechanical = _is_mechanical_selection(resolution, selection)
        if example is None:
            lines.append(f"`{display_id}`: chosen by its tags. Its notes were not loaded.")
            continue
        summary = " ".join(sanitize_source_text(example.summary_markdown).split()) or "No notes for this one."
        if display_id != selection.example_id:
            summary = summary.replace(selection.example_id, display_id)
        lines.append(f"`{display_id}`: {summary}")
        if mechanical:
            lines.append(
                f"operator excerpt pull (real example id): `get_source_excerpt(pack_id=\"{resolution.support_bank.manifest.pack_id}\", "
                f"example_id=\"{selection.example_id}\", include_section_snippets=true)`"
            )
    return _join_bullets(lines)


def _optional_pattern_card_tier(mode: str) -> str:
    return "L"


def _safe_css_excerpt(css: str, *, max_chars: int | None = None) -> str:
    """Return the complete selected style source; max_chars is legacy-only."""
    return css.strip()


def optional_pattern_metadata(pattern: OptionalPattern) -> dict[str, object]:
    return {
        "pattern_id": pattern.pattern_id,
        "pack_id": pattern.pack_id,
        "example_id": pattern.example_id,
        "source_kind": pattern.source_kind,
        "score": pattern.score,
        "score_axes": pattern.score_axes,
        "domain_fit": pattern.domain_fit,
        "mechanic_fit": pattern.mechanic_fit,
        "quality_score": pattern.quality_score,
        "identity_risk": pattern.identity_risk,
        "ux_roles": pattern.ux_roles,
        "priority_roles": pattern.priority_roles,
        "matched_terms": pattern.matched_terms,
        "strength_tags": pattern.strength_tags,
        "motif_tags": pattern.motif_tags,
        "job_statement": pattern.job_statement,
        "when_to_use": pattern.when_to_use,
        "when_not_to_use": pattern.when_not_to_use,
        "states": pattern.states,
        "responsive_behavior": pattern.responsive_behavior,
        "invariants": pattern.invariants,
        "dependencies": pattern.dependencies,
        "integration_hint": pattern.integration_hint,
        "excerpt_label": pattern.excerpt.label if pattern.excerpt is not None else None,
        "style_excerpt_label": (
            pattern.style_excerpt.label if pattern.style_excerpt is not None else None
        ),
        "hygiene_clean": pattern.hygiene_clean,
        "optional": pattern.optional,
    }


def render_pattern_card(
    pattern: OptionalPattern,
    *,
    tier: PatternCardTier | str = "M",
    request: DesignContextRequest | None = None,
) -> str:
    normalized_tier = str(tier).upper()
    if normalized_tier not in {"S", "M", "L"}:
        raise ValueError("Pattern Card tier must be S, M, or L.")
    roles = ", ".join(f"`{role}`" for role in pattern.ux_roles) or "route-compatible section mechanics"
    matches = ", ".join(f"`{term}`" for term in pattern.matched_terms[:10]) or "structural route fit"
    source = (
        f"`{pattern.pack_id}` / `{pattern.example_id}`"
        if pattern.example_id
        else f"auxiliary anchor `{pattern.pack_id}`"
    )
    pattern_parts = [
        f"## Optional Pattern `{pattern.pattern_id}`",
        _join_bullets(
            [
                f"source: {source}",
                f"job: {pattern.job_statement or 'one bounded section or interaction mechanic'}",
                f"fit: total={pattern.score}; domain=`{pattern.domain_fit}`; mechanic={pattern.mechanic_fit}; quality={pattern.quality_score}; identity_risk=`{pattern.identity_risk}`",
                f"candidate jobs: {roles}",
                f"priority roles covered: {', '.join(f'`{role}`' for role in pattern.priority_roles) or 'none'}",
                f"matched route terms: {matches}",
                f"when to use: {pattern.when_to_use}",
                f"when not to use: {pattern.when_not_to_use}",
                f"integration: {pattern.integration_hint}",
                f"dependencies: {', '.join(f'`{item}`' for item in pattern.dependencies) or 'anchor tokens only'}",
            ]
        ),
    ]
    if normalized_tier in {"M", "L"}:
        if pattern.states:
            pattern_parts.append("states: " + ", ".join(f"`{state}`" for state in pattern.states))
        if pattern.responsive_behavior:
            pattern_parts.append("responsive behavior:\n" + _join_bullets(pattern.responsive_behavior))
    if normalized_tier == "L" and pattern.invariants:
        pattern_parts.append("invariants:\n" + _join_bullets(pattern.invariants))
    if pattern.excerpt is not None:
        pattern_parts.append(
            f"`{pattern.excerpt.label}`\n"
            f"{_code_block(pattern.excerpt.language, pattern.excerpt.content, max_chars=max(3000, len(pattern.excerpt.content) + 1), request=request)}"
        )
    else:
        pattern_parts.append(
            "No donor markup is emitted for this auxiliary treatment summary. "
            "Use only the stated job and integration guidance."
        )
    if pattern.style_excerpt is not None:
        safe_css = _safe_css_excerpt(pattern.style_excerpt.content)
        if safe_css:
            pattern_parts.append(
                f"`{pattern.style_excerpt.label}`\n"
                f"{_code_block(pattern.style_excerpt.language, safe_css, max_chars=len(safe_css) + 1, request=request)}"
            )
    return "\n".join(item for item in pattern_parts if item)


def _optional_pattern_shelf(resolution: RouteResolution, *, mode: str) -> str:
    if not resolution.optional_patterns:
        return ""
    tier = _optional_pattern_card_tier(mode)
    parts = [
        _join_bullets(
            [
                "Small pieces cut from other examples. Choose zero, one, or several fragments, and only for a job your page already has. None is a fine answer.",
                "Take how the piece works. Its words, colors and drawings belong to another business.",
                f"Rendered card tier: `{tier}`. Every piece is whole.",
            ]
        )
    ]
    for pattern in resolution.optional_patterns:
        parts.append(
            render_pattern_card(
                pattern,
                tier=tier,
                request=resolution.request,
            )
        )
    selected_ids = set(resolution.optional_pattern_ids)
    catalog_rows = [
        entry for entry in resolution.optional_pattern_catalog if entry.pattern_id not in selected_ids
    ]
    if catalog_rows:
        parts.append(
            "## Qualified Pattern Catalog (not inlined)\n"
            + _join_bullets(
                [
                    f"`{entry.pattern_id}` — {entry.job_statement}; roles={entry.priority_roles or entry.ux_roles}; "
                    f"domain={entry.domain_fit}; mechanic={entry.mechanic_fit}; identity_risk={entry.identity_risk}. "
                    "Expand explicitly with `get_pattern_card`."
                    for entry in catalog_rows
                ]
            )
        )
    return "\n\n".join(parts)


def _anti_copy(resolution: RouteResolution) -> str:
    lines = list(guidance.ANTI_COPY)
    if resolution.anchor_pack.anti_copy_markdown.strip():
        lines.append("What belongs to the example alone: " + " ".join(re.sub(r"(?m)^#.*$|^\s*[-*]\s+", "", resolution.anchor_pack.anti_copy_markdown).split()))
    return _join_bullets(lines)


def _vertical_rule(resolution: RouteResolution, rules: RoutingRules):
    return rules.verticals.get(resolution.normalized_request.specialty_service_class or "")


def _visual_quality_enabled(request: DesignContextRequest) -> bool:
    return request.visual_quality_profile == "strict_design_router_gpt55_mcp_v1"


def _claim_realism(resolution: RouteResolution, rules: RoutingRules) -> str:
    vertical = _vertical_rule(resolution, rules)
    return _join_bullets([*guidance.HONEST, *(vertical.claim_guardrails if vertical else [])])


def _vertical_guardrails(resolution: RouteResolution, rules: RoutingRules) -> str:
    vertical = _vertical_rule(resolution, rules)
    return _join_bullets(vertical.visual_direction) if vertical else ""


def _active_packet_intent(request: DesignContextRequest) -> str:
    if request.packet_intent not in {"balanced", "code_first"}:
        return request.packet_intent
    if request.code_profile == "code_first" and request.packet_intent == "balanced":
        return "code_first"
    return request.packet_intent


def _composition_recipe(resolution: RouteResolution, rules: RoutingRules) -> dict:
    """Starting points for this trade, or for this kind of tool, or the general ones."""
    request = resolution.normalized_request
    for key in (request.specialty_service_class or "", guidance.KIND_RECIPE.get(request.surface_kind, "")):
        recipe = rules.composition_recipes.get(key)
        if isinstance(recipe, dict) and recipe:
            return recipe
    return guidance.NO_TRADE


def _composition_brief(resolution: RouteResolution, rules: RoutingRules) -> str:
    kind = resolution.normalized_request.surface_kind
    recipe = _composition_recipe(resolution, rules)
    opening = guidance.FIND_THE_GAME if kind == guidance.GAME else (guidance.FIND_THE_TOOL if kind in guidance.TOOLS else guidance.FIND_THE_PAGE)
    blocks = [_join_bullets(opening)]
    for heading, key in (
        ("How particular a good answer is. Examples in this library already use some of these, so find your own", "starting_points"),
        ("What people want to know. Answer these in plain words somewhere", "visitor_questions"),
        ("Leave out", "leave_out"),
    ):
        if recipe.get(key):
            blocks.append(f"{heading}:\n{_join_bullets(recipe[key])}")
    return "\n\n".join(blocks)


def _donor_starvation_warning(resolution: RouteResolution) -> str:
    meta = resolution.route_meta.get("donor_starvation", {})
    if meta.get("native_count") != 0:
        return ""
    display_map = _example_display_map(resolution)
    donors = ", ".join(f"`{_display_id(display_map, donor)}`" for donor in meta.get("mechanical_donors", [])) or "none"
    lines = [
        "The library has no second example from this trade. Lean on the brief, not on a page from another trade.",
        f"reason: {meta.get('reason', 'not specified')}",
        f"examples shown only for how a part works: {donors}",
    ]
    return _join_bullets(lines)


def _mechanical_donors(resolution: RouteResolution) -> str:
    if resolution.support_bank is None or not resolution.route_meta.get("mechanical_donor_ids"):
        return ""
    lines = ["These come from other trades. Look at how one part works and leave everything else: names, words, colors, claims and look."]
    display_map = _example_display_map(resolution)
    for selection in resolution.selected_examples:
        if not selection.ux_role_match:
            continue
        display_id = _display_id(display_map, selection.example_id)
        roles = ", ".join(role.replace("_", " ") for role in selection.ux_role_match)
        lines.append(f"`{display_id}`: look at its {roles}.")
        lines.append(
            "operator excerpt pull: "
            f"`get_source_excerpt(pack_id=\"{resolution.support_bank.manifest.pack_id}\", "
            f"example_id=\"{selection.example_id}\", include_full=true, include_section_snippets=true)`"
        )
    return _join_bullets(lines)


def _implementation_contract(request: DesignContextRequest, resolution: RouteResolution) -> str:
    if request.pattern_lock_exact:
        structure = "The request locks the structure exactly: keep the example's parts and their order, and put this business's own content and look in them."
    elif request.pattern_lock_strict:
        structure = "The request locks the structure strictly: keep the example's main parts and what each is for before you vary how they look."
    elif request.pattern_lock:
        structure = "The request locks the structure: give every main part of the example a counterpart here."
    else:
        structure = "The structure is yours. Nothing here has to sit where the example puts it."
    lines = [
        f"Business or tool: {(resolution.normalized_request.specialty_service_class or 'named in the brief').replace('_', ' ')}.",
        structure,
        "Corners and lines are straight or nearly so, as the request asks." if request.prefer_angular_geometry else "",
        "The smallest code that does the job. If a rule, a class or an element isn't needed, take it out before you finish.",
        "Plain names in the code, one way of naming, and no leftovers: no unused styles, no commented-out parts, no placeholder words.",
        (
            "Before you call it done, open it in a real browser at every width under Check It Yourself, scroll to the end, and fix what you see."
            if request.host_browser_review
            else "If you can't open it in a browser, say so when you hand it over, and say what you didn't check."
        ),
    ]
    return _join_bullets(lines)


def _section_plan(resolution: RouteResolution) -> str:
    kind = resolution.normalized_request.surface_kind
    return _join_bullets(guidance.PLAN_GAME if kind == guidance.GAME else (guidance.PLAN_TOOL if kind in guidance.TOOLS else guidance.PLAN_PAGE))


def _render_atom_block(
    atom,
    *,
    request: DesignContextRequest | None = None,
) -> str:
    # The notes open with a title of their own. Show the words, not the title.
    notes = "\n".join(line for line in (atom.notes or "").splitlines() if not line.startswith("# ")).strip()
    parts = [f"## Part `{atom.atom_id}`", notes or atom.summary]
    code_blocks = list(atom.code_blocks or [])
    if not code_blocks and atom.snippet:
        parts.append(_code_block(atom.language, atom.snippet, request=request))
    for code_file in code_blocks:
        block = _code_block(code_file.language, code_file.content, request=request)
        if block:
            parts.append(f"`{code_file.label}`\n{block}")
    return "\n".join(part for part in parts if part)


def _design_tokens_starter(resolution: RouteResolution) -> str:
    """The `:root` names every shared part reads from. Its own section, so it is never dropped."""
    from .atom_selector import FOUNDATION_ATOM_ID

    atom = next((a for a in resolution.shared_atoms if a.atom_id == FOUNDATION_ATOM_ID), None)
    if atom is None:
        return ""
    css = next((c for c in atom.code_blocks if c.label.endswith(".css")), None)
    code = css.content if css else (atom.snippet or "")
    return f"{_join_bullets(guidance.BASE_INTRO)}\n\n{_code_block('css', code, request=resolution.request)}"


def _reusable_component_library(resolution: RouteResolution) -> str:
    """The shared parts chosen for this request, each with its notes and all of its code."""
    from .atom_selector import FOUNDATION_ATOM_ID

    atoms = [a for a in resolution.shared_atoms if a.atom_id != FOUNDATION_ATOM_ID]
    if not atoms:
        return ""
    return "\n\n".join([_join_bullets(guidance.PARTS_INTRO), *(_render_atom_block(a, request=resolution.request) for a in atoms)])


def _code_reference_intro(resolution: RouteResolution) -> str:
    lines = ["Source from the other examples chosen for this brief, whole and unshortened. Read how they're built. Write your own."]
    if resolution.selected_examples:
        display_map = _example_display_map(resolution)
        names = ", ".join(f"`{_display_id(display_map, s.example_id)}`" for s in resolution.selected_examples)
        lines.append(f"In here: {names}.")
    return _join_bullets(lines)


def _code_patterns(resolution: RouteResolution) -> str:
    """Source of everything chosen besides the first example. Empty when there is nothing more to show."""
    request = resolution.request
    anchor = resolution.anchor_pack
    blocks: list[str] = []

    def excerpt(title: str, language: str, code: str) -> None:
        if code:
            blocks.append(f"## {title}\n{_code_block(language, code, request=request)}")

    if not resolution.route_meta.get("anchor_full_source"):
        excerpt("Closest example, markup", anchor.anchor_markup_language, anchor.anchor_markup_excerpt)
        excerpt("Closest example, styles", anchor.anchor_css_language, anchor.anchor_css_excerpt)
    if resolution.hero_reference_pack is not None:
        for file in resolution.hero_reference_pack.anchor_source_files:
            blocks.append(f"## A first screen worth reading\n{_code_file_block(file, request=request)}")
    display_map = _example_display_map(resolution)
    for selection in resolution.selected_examples if resolution.support_bank is not None else []:
        example = resolution.support_bank.example_summaries.get(selection.example_id)
        if example is None:
            continue
        display_id = _display_id(display_map, selection.example_id)
        if example.full_code_files:
            blocks.append(f"## `{display_id}`")
            blocks.extend(_code_file_block(file, request=request) for file in example.full_code_files)
            continue
        excerpt(f"`{display_id}`, markup", "html", example.html_excerpt)
        for part in example.section_job_excerpts:
            excerpt(f"`{display_id}`, {part.label}", part.language, part.content)
        excerpt(f"`{display_id}`, styles", "css", example.css_excerpt)
    # Shared parts have a section of their own. These come from the example itself.
    for atom in anchor.atoms:
        if atom.snippet:
            blocks.append(f"## Part of the example `{atom.atom_id}`\n{_trim(atom.notes)}\n{_code_block(atom.language, atom.snippet, request=request)}")
    return "\n\n".join([_code_reference_intro(resolution), *blocks]) if blocks else ""


def _code_density_metrics(resolution: RouteResolution) -> dict[str, int]:
    support_blocks = 0
    section_slices = 0
    support_full_files = 0
    if resolution.support_bank is not None:
        for selection in resolution.selected_examples:
            example = resolution.support_bank.example_summaries.get(selection.example_id)
            if example is None:
                continue
            support_blocks += int(bool(example.html_excerpt)) + int(bool(example.css_excerpt))
            section_slices += len(example.section_job_excerpts)
            support_full_files += len(example.full_code_files)
    atom_blocks = sum(1 for atom in [*resolution.anchor_pack.atoms, *resolution.shared_atoms] if atom.snippet)
    return {
        "anchor_blocks": int(bool(resolution.anchor_pack.anchor_markup_excerpt)),
        "anchor_css_blocks": int(bool(resolution.anchor_pack.anchor_css_excerpt)),
        "atom_blocks": atom_blocks,
        "support_blocks": support_blocks,
        "section_slices": section_slices,
        "optional_pattern_slices": len(resolution.optional_patterns),
        "optional_pattern_style_blocks": sum(
            int(pattern.style_excerpt is not None) for pattern in resolution.optional_patterns
        ),
        "optional_pattern_code_blocks": sum(
            int(pattern.excerpt is not None) for pattern in resolution.optional_patterns
        ),
        "optional_pattern_catalog_entries": len(resolution.optional_pattern_catalog),
        "full_files": len(resolution.anchor_pack.anchor_source_files) + support_full_files,
    }


def _omissions(resolution: RouteResolution, *, mode: str, rules: RoutingRules) -> tuple[str, list[str]]:
    omitted: list[str] = []
    if resolution.support_bank is not None:
        selected = set(resolution.selected_example_ids)
        unselected_count = len(
            set(resolution.support_bank.manifest.example_ids).difference(selected)
        )
        if unselected_count:
            if resolution.route_meta.get("source_selection", {}).get(
                "anchor_self_sufficient"
            ):
                omitted.append(
                    "secondary donors: withheld because the anchor covers the requested UX jobs"
                )
            else:
                omitted.append(
                    f"support examples: {unselected_count} incompatible or redundant donors withheld"
                )
    optional_meta = resolution.route_meta.get("optional_pattern_pool", {})
    optional_target = int(optional_meta.get("requested_count", 0) or 0)
    selected_optional = int(optional_meta.get("selected_count", 0) or 0)
    if optional_target and selected_optional < optional_target:
        reason = (
            "the anchor already covers the requested UX jobs"
            if optional_meta.get("anchor_self_sufficient")
            else "lower-fit fragments were withheld"
        )
        omitted.append(
            f"optional pattern slots: selected {selected_optional} of {optional_target}; {reason}"
        )
    if not omitted:
        omitted.append("none")
    return _join_bullets(omitted[:20]), omitted


def _packet_header(request: DesignContextRequest, resolution: RouteResolution, *, mode: str, rules: RoutingRules, body: str = "") -> str:
    density = _code_density_metrics(resolution)
    starvation = resolution.route_meta.get("donor_starvation", {})
    mechanical_ids = resolution.route_meta.get("mechanical_donor_ids", [])
    lines = [
        "# Design Router Packet",
        f"- token_mode: `{mode}`",
        f"- code_profile: `{request.code_profile}`",
        f"- packet_intent: `{_active_packet_intent(request)}`",
        "- capacity_policy: `unbounded`",
        "- estimated_tokens: telemetry only; never used to trim, drop, or shorten selected material",
        "- code_density: "
        f"anchor_blocks={density['anchor_blocks']}, "
        f"atom_blocks={density['atom_blocks']}, "
        f"support_blocks={density['support_blocks']}, "
        f"section_slices={density['section_slices']}, "
        f"optional_patterns={density['optional_pattern_slices']}, "
        f"optional_catalog={density['optional_pattern_catalog_entries']}, "
        f"full_files={density['full_files']}",
        f"- request: {request.task}",
        f"- anchor: `{resolution.anchor_pack.manifest.pack_id}`",
    ]
    if resolution.support_bank is not None and resolution.selected_examples:
        lines.append(f"- support_bank: `{resolution.support_bank.manifest.pack_id}`")
    if resolution.optional_patterns:
        lines.append(
            f"- optional_pattern_shelf: {len(resolution.optional_patterns)} inlined cards; "
            f"{len(resolution.optional_pattern_catalog)} qualified catalog entries (use zero or more)"
        )
    if starvation.get("native_count") == 0:
        display_map = _example_display_map(resolution)
        donor_labels = ", ".join(_display_id(display_map, donor) for donor in mechanical_ids) or "none"
        lines.append(f"- donor_starvation: yes (mechanical donors: {donor_labels})")
    lines.append("- expansion: unnecessary; selected source is already complete")
    return "\n".join(lines)


def _pack_sections(request: DesignContextRequest, resolution: RouteResolution, *, mode: str, rules: RoutingRules) -> list[_Section]:
    """What goes in the packet, in reading order. A section with nothing to say is left out."""
    intent = _active_packet_intent(request)
    omit_text, _ = _omissions(resolution, mode=mode, rules=rules)

    def section(title: str, body: str, required: bool = True) -> list[_Section]:
        return [_Section(title, body, required)] if body else []

    def floor(title: str, lines: list[str]) -> list[_Section]:
        return section(title, _join_bullets(lines)) if _visual_quality_enabled(request) else []

    first = [
        *section("Find The One Thing First", _composition_brief(resolution, rules)),
        *section("Plan It", _section_plan(resolution)),
        *section("This Trade", _vertical_guardrails(resolution, rules)),
    ]
    write = [
        *(section("Only What's True", _claim_realism(resolution, rules)) if _visual_quality_enabled(request) else []),
        *floor("Words", guidance.WORDS),
        *floor("Pictures", guidance.PICTURES),
        *floor("Color And Space", guidance.COLOR),
        *floor("Type", guidance.TYPE),
        *floor("Movement", guidance.MOVEMENT),
        *floor("Mobile-First Gates", guidance.PHONE),
        *floor("States", guidance.STATES),
        *floor("Access", guidance.ACCESS),
        *floor("Speed", guidance.SPEED),
    ]
    unsure = resolution.route_meta.get("route_confidence", {}).get("decision") == "clarify" and not resolution.normalized_request.specialty_service_class
    route = section("Selected Route", _selected_route(resolution))
    example = [
        *section("The Closest Example", _anchor_grammar(resolution.anchor_pack)),
        *section("Don't Copy It", _anti_copy(resolution)),
    ]
    source = [
        *section("Full Anchor Build (the bar, not a template)", _full_anchor_build(resolution)),
        *section("Other Examples", _support_roles(resolution)),
        *section("Few Examples Warning", _donor_starvation_warning(resolution)),
        *section("Parts From Other Trades", _mechanical_donors(resolution)),
        *section("Optional Pattern Shelf", _optional_pattern_shelf(resolution, mode=mode)),
        *section("Base Values", _design_tokens_starter(resolution)),
        *section("Shared Parts", _reusable_component_library(resolution)),
        *section("Example Source", _code_patterns(resolution)),
    ]
    finish = [
        *section("How To Hand It Over", _implementation_contract(request, resolution)),
        *floor("Check It Yourself", guidance.CHECKS),
    ]
    records = [
        *([] if unsure else route),
        *section("Source Inventory", _source_inventory(resolution), False),
        *section("Visual References", _visual_references(resolution), False),
        *section("Route Diagnostics", _route_diagnostics(resolution), False),
        *section("Omitted Files", omit_text),
    ]
    # A builder that wants code early gets the source before the floors. Everyone starts with the idea.
    middle = [*source, *write] if intent == "code_first" else [*write, *source]
    return [*(route if unsure else []), *first, *example, *middle, *finish, *records]


def _assemble(header: str, sections: list[_Section]) -> str:
    return "\n\n".join([header, *(s.render() for s in sections)]).strip()


def _finalize(sections: list[_Section], *, request: DesignContextRequest, resolution: RouteResolution, mode: str, rules: RoutingRules) -> RenderedPacket:
    header = _packet_header(request, resolution, mode=mode, rules=rules)
    code_density = _code_density_metrics(resolution)
    markdown = _assemble(header, sections)
    omitted_text, omitted_files = _omissions(resolution, mode=mode, rules=rules)
    selected_files = [resolution.anchor_pack.manifest.pack_id]
    if resolution.hero_reference_pack is not None:
        selected_files.append(resolution.hero_reference_pack.manifest.pack_id)
    if resolution.support_bank is not None and resolution.selected_examples:
        selected_files.append(resolution.support_bank.manifest.pack_id)
        selected_files.extend(resolution.selected_example_ids)
    for pattern in resolution.optional_patterns:
        if pattern.source_kind == "support_example":
            selected_files.append(pattern.pack_id)
        if pattern.source_kind == "support_example" and pattern.example_id:
            selected_files.append(f"{pattern.pack_id}::{pattern.example_id}")
    selected_files = list(dict.fromkeys(selected_files))
    code_density = {**code_density, "estimated_tokens": estimate_tokens(markdown)}
    return RenderedPacket(
        markdown=markdown,
        estimated_tokens=estimate_tokens(markdown),
        token_mode=mode,  # type: ignore[arg-type]
        selected_files=selected_files,
        omitted_files=omitted_files,
        metadata={
            "capacity_policy": "unbounded",
            "estimated_tokens_are_telemetry_only": True,
            "rules_version": rules.version,
            "route_trace_id": resolution.route_meta.get("trace_id"),
            "route_profile": request.route_profile,
            "rerank_mode": request.rerank_mode,
            "omitted_summary": omitted_text,
            "visual_quality_profile": request.visual_quality_profile,
            "code_profile": request.code_profile,
            "packet_intent": _active_packet_intent(request),
            "code_density": code_density,
            "donor_starvation": resolution.route_meta.get("donor_starvation", {}),
            "source_selection": resolution.route_meta.get("source_selection", {}),
            "vertical": resolution.normalized_request.specialty_service_class or "none (unrouted)",
            "surface_kind": resolution.normalized_request.surface_kind,
            "task_archetype": resolution.normalized_request.task_archetype,
            "route_confidence": resolution.route_meta.get("route_confidence", {}),
            "candidate_gate": resolution.route_meta.get("candidate_gate", {}),
            "anchor_score": resolution.anchor_score.model_dump(mode="json"),
            "support_bank_score": resolution.support_bank_score.model_dump(mode="json") if resolution.support_bank_score else None,
            "optional_pattern_pool": resolution.route_meta.get("optional_pattern_pool", {}),
            "optional_patterns": [
                optional_pattern_metadata(pattern)
                for pattern in resolution.optional_patterns
            ],
            "optional_pattern_catalog": [
                entry.model_dump(mode="json")
                for entry in resolution.optional_pattern_catalog
            ],
        },
    )


def build_context_packet(
    request: DesignContextRequest,
    resolution: RouteResolution,
    *,
    token_mode: TokenMode | str | None = None,
    rules: RoutingRules | None = None,
) -> RenderedPacket:
    rules = rules or load_routing_rules()
    mode = rules.resolve_token_mode(token_mode or request.token_mode, request.local_model_profile)
    sections = _pack_sections(request, resolution, mode=mode, rules=rules)
    return _finalize(sections, request=request, resolution=resolution, mode=mode, rules=rules)
