#!/usr/bin/env python3
"""Gate changed executable Go blocks and JavaScript source ranges."""
import argparse
import json
import pathlib
import re
import subprocess

def changed_lines(diff):
    result = {}
    path = None
    for line in diff.splitlines():
        if line.startswith("+++ b/"):
            path = line[6:]
        elif line.startswith("+++ /dev/null"):
            path = None
        elif path and line.startswith("@@ "):
            match = re.search(r"\+(\d+)(?:,(\d+))? @@", line)
            if match:
                start = int(match[1])
                count = int(match[2]) if match[2] is not None else 1
                result.setdefault(path, set()).update(range(start, start + count))
    return result

def go_counts(profile, changed):
    covered = total = 0
    for line in profile.splitlines():
        match = re.fullmatch(r"(.+):(\d+)\.\d+,(\d+)\.\d+ (\d+) (\d+)", line)
        if not match:
            continue
        path = match[1].removeprefix("openmaltforge/")
        start, end, statements, hits = map(int, match.groups()[1:])
        if any(start <= n <= end for n in changed.get(path, ())):
            total += statements
            covered += statements if hits else 0
    return covered, total

def js_counts(report, changed, root):
    covered = total = 0
    for name, entry in report["files"].items():
        if name not in changed:
            continue
        # V8 offsets count UTF-16 code units, including CRLF and surrogate pairs.
        source = (root / name).read_bytes().decode("utf-8")
        offset = 0
        for n, line in enumerate(source.splitlines(keepends=True), 1):
            length = len(line.encode("utf-16-le")) // 2
            if n in changed[name] and line.strip():
                left = offset + len(line[:len(line)-len(line.lstrip())].encode("utf-16-le")) // 2
                right = offset + len(line.rstrip().encode("utf-16-le")) // 2
                total += max(0, right-left)
                covered += sum(max(0, min(right,b)-max(left,a)) for a,b in entry["ranges"])
            offset += length
    return covered, total

MINIMUM_PERCENT = 95

def meets_threshold(covered, total):
    return covered * 100 >= total * MINIMUM_PERCENT

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True)
    parser.add_argument("--go")
    parser.add_argument("--js")
    args = parser.parse_args()
    diff = subprocess.check_output(["git","diff","--no-renames","--unified=0",args.base+"...HEAD","--"], text=True)
    changed = changed_lines(diff)
    if bool(args.go) == bool(args.js):
        parser.error("provide exactly one coverage profile")
    if args.go:
        counts = go_counts(pathlib.Path(args.go).read_text(), changed)
    else:
        counts = js_counts(json.loads(pathlib.Path(args.js).read_text()), changed, pathlib.Path("."))
    covered,total = counts
    if not total:
        print("No measurable changed code in this profile")
        return 0
    percent = covered * 100 / total
    print(f"Changed-code coverage: {percent:.2f}% ({covered}/{total}); minimum {MINIMUM_PERCENT}%")
    return int(not meets_threshold(covered, total))

if __name__ == "__main__":
    raise SystemExit(main())
