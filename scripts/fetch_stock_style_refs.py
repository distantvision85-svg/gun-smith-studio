#!/usr/bin/env python3
"""Fetch clean side-view reference photos for core gunstock styles into refs/stocks/."""
import json, pathlib, urllib.parse, urllib.request

UA = "GunSmithStudioRefBuilder/2.0 (https://en.wikipedia.org)"
STYLES = {
    "classic_sporter": "Remington Model 700 rifle",
    "monte_carlo": "Sako Finnwolf rifle",
    "military_m95m": "Steyr Mannlicher M1895 rifle",
    "english_straight": "Holland & Holland double rifle",
    "mannlicher_full": "Mannlicher Schoenauer carbine",
    "lever_two_piece": "Winchester Model 1894 rifle",
    "thumbhole_sporter": "Ruger 10/22 thumbhole rifle",
    "tactical_chassis": "Accuracy International AX rifle",
    "fclass_benchrest": "Benchrest target rifle",
    "bullpup_chassis": "Steyr AUG rifle",
}

def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8", errors="ignore"))

def main():
    out_dir = pathlib.Path("refs/stocks")
    out_dir.mkdir(parents=True, exist_ok=True)
    for key, query in STYLES.items():
        params = urllib.parse.urlencode({
            "action": "query", "generator": "search", "gsrsearch": query,
            "gsrlimit": "3", "prop": "pageimages", "piprop": "thumbnail",
            "pithumbsize": "1200", "format": "json"
        })
        data = fetch_json("https://en.wikipedia.org/w/api.php?" + params)
        pages = (data.get("query") or {}).get("pages") or {}
        saved = False
        for pg in pages.values():
            th = pg.get("thumbnail") or {}
            src, w, h = th.get("source"), th.get("width", 0), th.get("height", 0)
            if src and w >= 500 and (w / max(h, 1)) >= 1.8:
                ext = ".png" if src.lower().endswith(".png") else ".jpg"
                req = urllib.request.Request(src, headers={"User-Agent": UA})
                raw = urllib.request.urlopen(req, timeout=20).read()
                (out_dir / f"{key}{ext}").write_bytes(raw)
                print(f"Saved {key}{ext} ({w}x{h})")
                saved = True
                break
        if not saved:
            print(f"Skipped {key} (no wide flat-side photo found)")

if __name__ == "__main__":
    main()
