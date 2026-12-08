#!/usr/bin/env python3
"""Set release version in a disposable checkout; never create tags or commits."""
import argparse
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]

def prepare(root, version):
    if not re.fullmatch(r"(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)", version):
        raise ValueError("Expected stable semantic version")
    if any(int(part) > 65535 for part in version.split(".")):
        raise ValueError("Version component exceeds Windows resource limit")
    app = root / "web/js/app.js"
    old = re.search(r"const VER = '([^']*)'", app.read_text(encoding="utf-8"))
    if not old:
        raise ValueError("Missing application version")
    old = old.group(1)
    edits = {
        "web/js/app.js": [(f"const VER = '{old}'", f"const VER = '{version}'")],
        "web/index.html": [(f'<span class="ver">v{old}</span>', f'<span class="ver">v{version}</span>'), (f"?v={old}", f"?v={version}")],
        "README.md": [(f"# OpenMaltForge v{old}", f"# OpenMaltForge v{version}")],
        "internal/config/config.go": [(f'var Version = "{old}"', f'var Version = "{version}"')],
    }
    pending = {}
    for name, replacements in edits.items():
        path = root / name
        content = path.read_text(encoding="utf-8")
        for before, after in replacements:
            if before not in content:
                raise ValueError(f"Missing expected version marker in {name}: {before}")
            content = content.replace(before, after)
        pending[path] = content
    for path, content in pending.items():
        path.write_text(content, encoding="utf-8")
    return old

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    args = parser.parse_args()
    print(f"Prepared release {args.version} (source version {prepare(ROOT, args.version)})")
