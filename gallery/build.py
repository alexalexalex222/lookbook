"""Rebuild the gallery's list, and its pictures when given a folder of screenshots.

    python3 gallery/build.py                      # the list only
    python3 gallery/build.py --pictures FOLDER    # the list and every picture (needs Pillow)

FOLDER holds KEY-desktop.jpg (1440x900) and KEY-phone.jpg (390x844) for each design.
KEY is site-, app- or local- and the design's folder name without its version.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SETS = HERE.parent / "goldensets" / "website"
BANKS = {"app": "frontier_pattern_bank_20260628_v1", "local": "local_service_selected_bank_v1"}
SPINE, SPINE_HIGH = 96, 640  # one design's sliver in spines.webp, in pixels


def note(path: Path) -> dict[str, str]:
    """An example's own note: '# Name: line', a paragraph, then '- **Pick it for:** ...'."""
    text = path.read_text()
    name, _, line = text.splitlines()[0].removeprefix("# ").partition(": ")
    about = next(p for p in text.split("\n\n")[1:] if not p.startswith("- "))
    good = re.search(r"\*\*Pick it for:\*\* (.*)", text)
    return {"name": name, "line": line[:1].upper() + line[1:], "about": " ".join(about.split()),
            "good_for": good.group(1).rstrip(".") if good else ""}


def designs() -> list[dict[str, str]]:
    shelves = json.loads((HERE / "shelves.json").read_text())
    kinds = {example: kind for kind, examples in shelves["kinds"].items() for example in examples}
    rows = []
    for folder in sorted(SETS.iterdir()):
        if not (folder / "source_snapshot" / "index.html").exists():
            continue
        name, line, kind, about, good = shelves["sites"][folder.name]
        rows.append({"key": "site-" + re.sub(r"_v\d+$", "", folder.name), "name": name, "line": line, "kind": kind,
                     "about": about, "good_for": good, "path": f"goldensets/website/{folder.name}/source_snapshot/index.html"})
    for prefix, bank in BANKS.items():
        for file in sorted((SETS / bank / "examples").glob("*.md")):
            source = file.with_suffix("") / "source"
            if source.is_symlink():  # the same page as one of the full websites
                continue
            kind = "Business" if prefix == "local" else kinds.get(file.stem, "Tool")
            row = {"key": f"{prefix}-{file.stem}", **note(file), "kind": kind}
            row["line"] = row["line"] or shelves["lines"][file.stem]
            rows.append({**row,
                         "path": f"goldensets/website/{bank}/examples/{file.stem}/source/index.html"})
    return rows


def lab(rgb: tuple[int, int, int]) -> tuple[float, float, float]:
    r, g, b = ((c / 255 / 12.92 if c <= 10 else ((c / 255 + 0.055) / 1.055) ** 2.4) for c in rgb)
    l, m, s = (v ** (1 / 3) for v in (0.4122 * r + 0.5363 * g + 0.0515 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b,
                                      0.0883 * r + 0.2817 * g + 0.63 * b))
    return 0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.026 * l + 0.7828 * m - 0.8087 * s


def order(picture) -> tuple[float, str]:
    """Where a design sits in the colour order, and the colour that put it there."""
    from math import atan2, degrees, hypot
    small = picture.resize((96, 60)).quantize(24).convert("RGB")
    best, weight = (0, 0, 0), -1.0
    for count, rgb in small.getcolors(5760):
        _, a, b = lab(rgb)
        if count * (hypot(a, b) ** 1.4 + 0.004) > weight:
            best, weight = rgb, count * (hypot(a, b) ** 1.4 + 0.004)
    light, a, b = lab(best)
    if hypot(a, b) < 0.03:  # greys go first, light to dark
        return -light, "#%02x%02x%02x" % best
    return 1 + (degrees(atan2(b, a)) - 90) % 360, "#%02x%02x%02x" % best


def sliver(picture, color: str):
    """The upright strip of a picture that holds the most of its own colour, so the shelf reads as a spectrum."""
    want = lab(tuple(int(color[i:i + 2], 16) for i in (1, 3, 5)))
    high = picture.resize((round(1440 * SPINE_HIGH / 900), SPINE_HIGH))
    small = high.resize((high.width // 16, 40))

    def near(x: int) -> float:
        strip = small.crop((x // 16, 0, (x + SPINE) // 16, 40))
        return sum(1 for rgb in strip.get_flattened_data() if sum((a - b) ** 2 for a, b in zip(lab(rgb), want)) < 0.012)
    return (lambda x: high.crop((x, 0, x + SPINE, SPINE_HIGH)))(max(range(0, high.width - SPINE, SPINE // 2), key=near))


def pictures(rows: list[dict[str, str]], folder: Path) -> None:
    from PIL import Image
    (HERE / "pictures").mkdir(exist_ok=True)
    spines = Image.new("RGB", (SPINE * len(rows), SPINE_HIGH))
    cuts = {}
    for row in rows:
        big = Image.open(folder / f"{row['key']}-desktop.jpg").convert("RGB")
        phone = Image.open(folder / f"{row['key']}-phone.jpg").convert("RGB").crop((0, 0, 390, 844))
        row["place"], row["color"] = order(big)
        cuts[row["key"]] = sliver(big, row["color"])
        big.resize((960, 600), Image.LANCZOS).save(HERE / "pictures" / f"{row['key']}.webp", quality=74, method=6)
        phone.save(HERE / "pictures" / f"{row['key']}-phone.webp", quality=68, method=6)
    rows.sort(key=lambda row: row["place"])
    for i, row in enumerate(rows):
        spines.paste(cuts[row["key"]], (i * SPINE, 0))
        row["spine"] = i
        del row["place"]
    spines.save(HERE / "spines.webp", quality=66, method=6)


def main() -> None:
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument("--pictures", type=Path)
    folder = ask.parse_args().pictures
    rows, listed = designs(), HERE / "catalog.json"
    if folder:
        pictures(rows, folder)
    else:  # keep the order and colours found when the pictures were made
        seen = {row["key"]: row for row in json.loads(listed.read_text())}
        missing = [row["key"] for row in rows if row["key"] not in seen]
        if missing:
            raise SystemExit("No picture yet for " + ", ".join(missing) + ". Run again with --pictures FOLDER.")
        for row in rows:
            row.update(color=seen[row["key"]]["color"], spine=seen[row["key"]]["spine"])
        rows.sort(key=lambda row: row["spine"])
    body = json.dumps(rows, indent=1, ensure_ascii=False)
    listed.write_text(body + "\n")
    (HERE / "catalog.js").write_text("// Made by build.py from catalog.json, so the gallery opens straight from the disk.\nconst DESIGNS = " + body + "\n")
    print(len(rows), "designs")


if __name__ == "__main__":
    main()
