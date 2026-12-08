#!/usr/bin/env python3
"""Sync all ?v=NNN ES-module cache-busters and sw.js cache version in one pass."""
import pathlib, re, sys

ver = sys.argv[1] if len(sys.argv) > 1 else "126"
root = pathlib.Path(__file__).resolve().parent.parent
targets = [root / "index.html", *sorted((root / "src").rglob("*.js"))]
changed = 0

for p in targets:
    if not p.exists():
        continue
    txt = p.read_text(encoding="utf-8")
    new_txt = re.sub(r'(\.js)\?v=\d+', rf'\1?v={ver}', txt)
    if new_txt != txt:
        p.write_text(new_txt, encoding="utf-8")
        changed += 1

sw = root / "sw.js"
if sw.exists():
    txt = sw.read_text(encoding="utf-8")
    new_txt = re.sub(r'(gss-cache-v)\d+', rf'\g<1>{ver}', txt)
    if new_txt != txt:
        sw.write_text(new_txt, encoding="utf-8")
        changed += 1

print(f"Synced cache version to v{ver} across {changed} file(s).")
