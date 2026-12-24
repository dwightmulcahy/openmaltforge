#!/usr/bin/env python3
"""Enforce overall Go statement and browser V8 source-range coverage."""
import argparse
import json
from pathlib import Path
import re

MINIMUM = 90
GO_BLOCK = re.compile(r"(.+):(\d+)\.(\d+),(\d+)\.(\d+) (\d+) (\d+)")
JS_DATA = re.compile(r"^(?:data(?:_eaux)?|.*_seed|logos)\.js$")


def go_counts(profile):
    lines = profile.splitlines()
    if not lines or lines[0] not in {"mode: set", "mode: count", "mode: atomic"}:
        raise ValueError("Missing or invalid Go coverage mode")
    seen = set()
    covered = total = 0
    for line in lines[1:]:
        block = GO_BLOCK.fullmatch(line)
        if not block:
            raise ValueError("Invalid Go coverage block")
        identity = block.groups()[:5]
        if identity in seen:
            raise ValueError("Duplicate Go coverage block")
        seen.add(identity)
        statements, hits = map(int, block.groups()[5:])
        total += statements
        covered += statements if hits else 0
    if not total:
        raise ValueError("No Go statements measured")
    return covered, total


def js_counts(report, root):
    expected = {
        p.relative_to(root).as_posix(): p
        for p in (root / "web/js").glob("*.js")
        if not JS_DATA.fullmatch(p.name)
    }
    files = report["files"]
    if not expected or set(files) != set(expected):
        raise ValueError("Missing or unexpected JavaScript coverage files")
    covered = total = 0
    for name, path in expected.items():
        entry = files[name]
        length = len(path.read_bytes().decode("utf-8").encode("utf-16-le")) // 2
        if type(entry["total"]) is not int or entry["total"] != length:
            raise ValueError(f"JavaScript source length mismatch: {name}")
        count = 0
        previous = 0
        for a, b in entry["ranges"]:
            if type(a) is not int or type(b) is not int or not previous <= a < b <= length:
                raise ValueError(f"Invalid or overlapping JavaScript ranges: {name}")
            count += b - a
            previous = b
        if type(entry["covered"]) is not int or entry["covered"] != count:
            raise ValueError(f"JavaScript covered length mismatch: {name}")
        covered += count
        total += length
    if not total:
        raise ValueError("No JavaScript source measured")
    return covered, total


def js_gaps(report, root, limit=40):
    """Largest unexecuted JavaScript ranges as (size, file, first line, last line)."""
    gaps = []
    for name, entry in report["files"].items():
        # Offsets are UTF-16 code units, so slice the encoded source.
        source = (root / name).read_bytes().decode("utf-8").encode("utf-16-le")
        previous = 0
        for a, b in [*entry["ranges"], [entry["total"], entry["total"]]]:
            if a > previous:
                line = lambda offset: source[: offset * 2].decode("utf-16-le", "ignore").count("\n") + 1
                gaps.append((a - previous, name, line(previous), line(a)))
            previous = b
    return sorted(gaps, reverse=True)[:limit]


def meets_threshold(covered, total):
    return 0 < total and 0 <= covered <= total and covered * 100 >= MINIMUM * total


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    kind = parser.add_mutually_exclusive_group(required=True)
    kind.add_argument("--go", type=Path)
    kind.add_argument("--js", type=Path)
    parser.add_argument("--root", type=Path, default=Path("."))
    args = parser.parse_args()
    try:
        if args.go:
            covered, total = go_counts(args.go.read_text())
            label = "Go statements"
        else:
            covered, total = js_counts(json.loads(args.js.read_text()), args.root)
            label = "JavaScript UTF-16 source ranges"
    except (OSError, ValueError, TypeError, KeyError) as exc:
        print(f"Invalid coverage report: {exc}")
        return 1
    print(f"Overall {label}: {100 * covered / total:.2f}% ({covered}/{total}); minimum {MINIMUM}%")
    passed = meets_threshold(covered, total)
    if args.js and not passed:
        print("Largest uncovered ranges:")
        for size, name, first, last in js_gaps(json.loads(args.js.read_text()), args.root):
            print(f"  {size:6} {name}:{first}-{last}")
    return int(not passed)


if __name__ == "__main__":
    raise SystemExit(main())
