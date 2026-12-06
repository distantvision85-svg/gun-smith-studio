#!/usr/bin/env python3
"""
Embed all 274 articulated .glb models (gzip level 9 + base64) into
gun_smith_studio.html as window.__GSS_EMBEDDED_GLB_GZ so the standalone
HTML file runs 100% offline via file:// with .GLB-first rendering.
"""
import base64
import glob
import gzip
import json
import os
import re


def main():
    base_dir = os.path.dirname(__file__)
    glb_dir = os.path.join(base_dir, "..", "assets", "glb")
    html_path = os.path.abspath(os.path.join(base_dir, "..", "..", "..", "output", "gun_smith_studio.html"))

    glb_map = {}
    for p in sorted(glob.glob(os.path.join(glb_dir, "*.glb"))):
        key = os.path.splitext(os.path.basename(p))[0].lower()
        if key == "steyr_m95m":
            continue  # Alias handled at runtime -> steyr_m95
        raw = open(p, "rb").read()
        gz = gzip.compress(raw, compresslevel=9)
        glb_map[key] = base64.b64encode(gz).decode("ascii")

    payload = (
        '<script id="gss-embedded-glb-gz">\n'
        f'window.__GSS_EMBEDDED_GLB_GZ = {json.dumps(glb_map, separators=(",", ":"))};\n'
        '</script>'
    )

    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()

    html = re.sub(
        r'<script id="gss-embedded-glb-gz">.*?</script>\s*',
        "",
        html,
        flags=re.S,
    )

    marker = "</body>"
    idx = html.rfind(marker)
    assert idx != -1, "Could not find </body> in gun_smith_studio.html"
    html = html[:idx] + payload + "\n" + html[idx:]

    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)

    mb = os.path.getsize(html_path) / (1024 * 1024)
    print(f"Embedded {len(glb_map)} gzip+base64 .glb models into {html_path} ({mb:.2f} MB total)")


if __name__ == "__main__":
    main()
