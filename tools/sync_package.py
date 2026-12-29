"""Copy the library into the installable package, so `pip install` gets the same designs as the repository.

    python3 tools/sync_package.py           # copy what changed
    python3 tools/sync_package.py --check   # only say what is out of date

The package needs what the tool reads: pages, code, notes, cards, and the screenshots the cards list.
Pictures and fonts used by the pages stay in the repository. Nothing is ever deleted.
"""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "goldensets"
PACKAGE = ROOT / "src" / "design_router_mcp" / "goldensets"
READ_BY_THE_TOOL = {".html", ".css", ".js", ".json", ".md", ".svg"}


def wanted() -> set[Path]:
    """Files of the library, relative to it, that belong in the package."""
    files = {file.relative_to(LIBRARY) for file in LIBRARY.rglob("*") if file.is_file() and not file.name.startswith(".")}
    listed = set()
    for card in LIBRARY.rglob("manifest.json"):
        for shot in json.loads(card.read_text()).get("screenshot_paths") or []:
            listed.add((card.parent / shot).relative_to(LIBRARY))
    return {f for f in files if f.suffix in READ_BY_THE_TOOL or f in listed or (PACKAGE / f).exists()}


def out_of_date() -> list[Path]:
    return sorted(f for f in wanted() if not (PACKAGE / f).is_file() or (PACKAGE / f).read_bytes() != (LIBRARY / f).read_bytes())


def main() -> int:
    links = [link for link in LIBRARY.rglob("*") if link.is_symlink()]
    for link in links:
        copy = PACKAGE / link.relative_to(LIBRARY)
        if "--check" not in sys.argv and not copy.is_symlink():
            copy.parent.mkdir(parents=True, exist_ok=True)
            copy.symlink_to(link.readlink())
    stale = out_of_date()
    if "--check" in sys.argv:
        print("\n".join(map(str, stale)) or "The package matches the library.")
        return 1 if stale else 0
    for file in stale:
        (PACKAGE / file).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(LIBRARY / file, PACKAGE / file)
    print(f"{len(stale)} files copied into the package.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
