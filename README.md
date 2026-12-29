# Lookbook

**127 finished designs, and a tool that hands the right one to whatever model is building your page.**

[![License: MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)
![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-1f6feb.svg)
![MCP Server](https://img.shields.io/badge/MCP-server-111111.svg)
![Local-first](https://img.shields.io/badge/local--first-coding_agents-0f766e.svg)
![Anti-copy](https://img.shields.io/badge/anti--copy-enforced-7c3aed.svg)

<a href="gallery/index.html"><img src="docs/assets/gallery.jpg" alt="The Lookbook gallery: 127 designs as thin strips in color order, with a print shop's page open among them"></a>

A model asked for a web page tends to give you the page it has seen most: a small label, a big
headline, two buttons, three cards. Lookbook gives it something better to start from. It reads
your request, finds the closest design in the library, and returns one document: how to find the
idea only this business has, the full source of a finished page that did it, and the rules that
page kept.

It runs on your own computer as an MCP server or a command, and works with any model that can
read a long document and write code.

## See the library

Clone the repository and open `gallery/index.html`. Slide along the shelf, open any design at
computer or phone size, and use it. Nothing needs to be installed and nothing is loaded from the
internet.

<table>
<tr>
<td width="33%"><a href="goldensets/website/neon_apex_arcade_racer_v1/source_snapshot/index.html"><img src="gallery/pictures/site-neon_apex_arcade_racer.webp" alt="Neon Apex: Race the light you left behind"></a><br><b>Neon Apex</b><br>Race the light you left behind</td>
<td width="33%"><a href="goldensets/website/local_service_selected_bank_v1/examples/gullwing-roofing-savannah/source/index.html"><img src="gallery/pictures/local-gullwing-roofing-savannah.webp" alt="Roofer in Savannah: Wind from 20 to 130"></a><br><b>Roofer in Savannah</b><br>Wind from 20 to 130</td>
<td width="33%"><a href="goldensets/website/frontier_pattern_bank_20260628_v1/examples/tower-defense/source/index.html"><img src="gallery/pictures/app-tower-defense.webp" alt="Not My Cherries: One tree, one summer"></a><br><b>Not My Cherries</b><br>One tree, one summer</td>
</tr>
<tr>
<td width="33%"><a href="goldensets/website/luxury_maison_editorial_serif_v1/source_snapshot/index.html"><img src="gallery/pictures/site-luxury_maison_editorial_serif.webp" alt="Pénombre: Five perfumes for five hours"></a><br><b>Pénombre</b><br>Five perfumes for five hours</td>
<td width="33%"><a href="goldensets/website/frontier_pattern_bank_20260628_v1/examples/kanban-board/source/index.html"><img src="gallery/pictures/app-kanban-board.webp" alt="Workstand: A bike shop's board"></a><br><b>Workstand</b><br>A bike shop's board</td>
<td width="33%"><a href="goldensets/website/local_service_selected_bank_v1/examples/22-voltway-electric-savannah/source/index.html"><img src="gallery/pictures/local-22-voltway-electric-savannah.webp" alt="Electrician in Savannah: The breaker keeps tripping"></a><br><b>Electrician in Savannah</b><br>The breaker keeps tripping</td>
</tr>
<tr>
<td width="33%"><a href="goldensets/website/frontier_pattern_bank_20260628_v1/examples/data-globe/source/index.html"><img src="gallery/pictures/app-data-globe.webp" alt="Two Summers: A year with one tern"></a><br><b>Two Summers</b><br>A year with one tern</td>
<td width="33%"><a href="goldensets/website/local_service_selected_bank_v1/examples/inkwake-press/source/index.html"><img src="gallery/pictures/local-inkwake-press.webp" alt="Print shop: Small runs, big fish"></a><br><b>Print shop</b><br>Small runs, big fish</td>
<td width="33%"><a href="goldensets/website/frontier_pattern_bank_20260628_v1/examples/music-player/source/index.html"><img src="gallery/pictures/app-music-player.webp" alt="Side A: A record player"></a><br><b>Side A</b><br>A record player</td>
</tr>
</table>

What's in it:

- **21 full websites**, each with its own notes, pictures and reusable pieces.
- **32 local business pages**: roofers, dentists, plumbers, movers, lawyers and more.
- **74 working tools, charts, studios and games**, from a bike shop's job board to a night race.
- **28 shared parts** such as menus, forms, tabs, price tables and footers.

Each design is built around one thing that belongs to its subject. The roofer's page lets you
turn up the wind. The dentist's page shows you the teeth you missed. The print shop's page prints
your poster while it adds up the price. The businesses are made up, apart from Holland Grading and
FreezeBreeze.

## What the tool gives a model

Ask for "a site for an electrician in Savannah" and the document says, in this order:

1. **Find the one thing first.** Questions that lead to the object or decision only this trade has.
2. **Plan it**, with starting points for the trade and what its visitors want to know.
3. **The closest example**, what to take from it, and what not to copy.
4. **The rules**: honest words, pictures, color, type, movement, phones, access and speed.
5. **The full source** of that example, then a few smaller pieces from others.
6. **How to check the result** before calling it done.

If the request is too vague to pick from, it says so and asks a question.

## Made on a small model

<div align="center">

<a href="https://github.com/alexalexalex222/lookbook/raw/main/docs/assets/lookbook-demo.mp4">
  <img src="docs/assets/lookbook-demo.gif" alt="A live, cross-filtering analytics console built in one shot by Qwen 3.6 27B (dense) using Lookbook" width="860">
</a>

<sub><b>Built in one shot by Qwen&nbsp;3.6&nbsp;27B&nbsp;(dense)</b> — a model that runs on your own machine — using Lookbook. No frontier API, no design system handed to it, one prompt. &nbsp;▶&nbsp;<a href="https://github.com/alexalexalex222/lookbook/raw/main/docs/assets/lookbook-demo.mp4">Watch full quality</a></sub>

</div>

That console, with linked charts, a brushable timeline, a live log and a heatmap, was built by a
27B model that runs on one machine, with one prompt and Lookbook. It was made with the library as it
stood in July 2026.

## Build Week Proof

I built Golden Book and used Codex with GPT-5.6 to refine the routing system and
the golden sets used by the router. Codex helped me inspect weak generated
interfaces, compare original and routed builds, improve retrieval and source
hygiene, and verify the resulting interfaces in a browser. I made the product
and design decisions and iterated on the implementation.

The featured demonstration uses the same OpenCode MiMo builder and the same
martial-arts gym brief in both conditions:

- [Original prompt result](https://golden-book-martial-original.vercel.app)
- [Golden Book routed result](https://golden-book-martial-routed.vercel.app)
- [64-second comparison video](https://youtu.be/nn2zdjX-QC0)

These are controlled browser-tested examples, not a claim that one comparison
proves universal improvement. The example business is synthetic, and missing
business facts remain placeholders instead of invented claims.

## Install

```bash
git clone https://github.com/alexalexalex222/lookbook.git
cd lookbook
python -m venv .venv
. .venv/bin/activate
pip install -e ".[dev,mcp]"
lookbook --repo-root . validate
```

The Python package is called `lookbook-mcp` and isn't on PyPI yet, so install it from source as
above. The commands are `lookbook` and `lookbook-mcp`. The older `design-router-*` names still work.

## Use it from the command line

Export a packet:

```bash
lookbook --repo-root . export \
  --surface app.tool \
  --task "A live analytics dashboard: KPI cards, a brushable timeline, a sortable table, and a sidebar" \
  --output-dir /tmp/lookbook-packet \
  --token-mode unbounded \
  --stack html_css \
  --code-profile code_first
```

The export writes `PACKET.md` and `SOURCES.json`. Hand `PACKET.md` to the coding
agent that will build the page.

Useful commands:

```bash
lookbook --repo-root . list --examples   # browse the library
lookbook --repo-root . validate          # verify manifests, paths, and indexes
lookbook --repo-root . hygiene --pack-id frontier_pattern_bank_20260628_v1
lookbook --repo-root . visual-index      # index source structure and screenshot shape
lookbook --repo-root . routing-eval --output-dir evals/reports/router-latest
lookbook --repo-root . routing-eval --profile hybrid_v5 --output-dir evals/reports/router-v5

# Optional: build frozen dense vectors through a local Ollama-compatible endpoint.
lookbook --repo-root . embedding-index --model nomic-embed-text:latest

# Prepare matched baseline/routed prompts, then evaluate generated HTML.
lookbook --repo-root . arena --phase prepare --config evals/arena/example.json
lookbook --repo-root . arena --phase evaluate --config evals/arena/example.json
```

## Use it from your coding tool

Point your MCP client at the stdio entry point (works in OpenCode, Codex, Claude,
Hermes, Grok, LM Studio):

```json
{
  "mcpServers": {
    "lookbook": {
      "command": "/absolute/path/to/.venv/bin/lookbook-mcp",
      "args": ["--repo-root", "/absolute/path/to/lookbook"]
    }
  }
}
```

Primary tool: `resolve_design_context`. Also available: `inspect_design_library`,
`get_pattern_card`, `get_source_excerpt`, `export_opencode_bundle`, `route_alternatives`,
`donor_starvation_audit`, `code_density_metrics`, `audit_source_hygiene`,
`routing_quality_audit`, `build_visual_routing_index`,
`build_design_embedding_index`, `run_golden_build_arena`, and
`validate_design_router`.

`resolve_design_context` defaults to `route_profile="hybrid_v4"`. Set
`route_profile="hybrid_shadow_v1"` to observe hybrid winners without allowing the
retrieval bonus to change the selected anchor. Set `route_profile="hybrid_v5"` to
add screenshot-pixel matching and bounded local reranking. Frozen embeddings are
used for health/coverage by default; set `DESIGN_ROUTER_LIVE_EMBEDDINGS=1` to
enable a live query vector through `DESIGN_ROUTER_EMBED_URL`.

Optional pattern retrieval is enabled by default. `optional_pattern_count` requests
an upper bound, not a quota. Token modes never lower that request or trim selected
cards. The router hard-gates foreign domains, fills uncovered priority roles, and
stops at the relevance elbow instead of padding the shelf. Each inlined Pattern Card
includes its job, fit axes, when/when-not guidance, states, responsive behavior,
invariants, dependencies, integration guidance, exact provenance, and complete
sanitized code for the selected fragment. A larger
qualified catalog remains available without loading its code; expand one item with
`get_pattern_card` using the same request and exact `pattern_id`. Set
`include_optional_patterns=false` to disable both the shelf and catalog.

V5 reranking is local-only by default:

```bash
export DESIGN_ROUTER_RERANK_MODEL=qwen3.5:0.8b
export DESIGN_ROUTER_RERANK_URL=http://localhost:11434/api/generate
```

Then send `rerank_mode: "shadow"` to observe the decision or
`rerank_mode: "active"` to allow a bounded promotion inside the qualified
candidate pool. Non-loopback endpoints are rejected unless the server operator
explicitly sets `DESIGN_ROUTER_ALLOW_REMOTE_RERANK=1`.

Recommended request shape:

```json
{
  "surface": "app.tool",
  "task": "Build a live analytics console with cross-filtering charts and a data table",
  "stack": "html_css",
  "route_profile": "hybrid_v5",
  "rerank_mode": "shadow",
  "reference_image_paths": ["references/target-direction.png"],
  "token_mode": "unbounded",
  "optional_pattern_count": 10,
  "code_profile": "code_first",
  "packet_intent": "implementation_blueprint"
}
```

## Examples, not templates

The danger of a library like this is a model that photocopies it. So:

- Names, phone numbers, addresses, reviews and awards in the examples are taken out before the
  source reaches the model (`sanitizer.py`).
- Every document tells the model what to take from an example and what to leave alone, and to
  leave out any fact it wasn't given.
- A design can't point to a file outside its own folder (`schemas.py`).

## How it stays reliable

- The same request always gets the same answer.
- `lookbook validate` checks that every design loads, every file it lists exists and every trade
  leads somewhere.
- `lookbook routing-eval` checks the picks against a list of requests with known good answers. See
  [docs/eval-quality.md](docs/eval-quality.md) and [docs/router-v5.md](docs/router-v5.md).
- `pytest` runs the whole test suite.

## Add or change a design

Edit the page in `goldensets/website/`. Then:

```bash
python3 gallery/build.py --pictures FOLDER   # refresh the gallery's list and pictures
python3 tools/sync_package.py                # copy the library into the installable package
lookbook --repo-root . validate
PYTHONPATH=src python3 -m pytest -q
```

## Where things are

```text
gallery/                      the shelf: every design, by color
goldensets/                   the library itself
src/design_router_mcp/        the tool
tests/, evals/                its tests and routing checks
docs/                         notes on routing and quality
```

## License

MIT for the code and the designs. See `LICENSE`. The fonts keep their own open licenses, listed in
[docs/fonts.md](docs/fonts.md).
