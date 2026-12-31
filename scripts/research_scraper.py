#!/usr/bin/env python3
"""
Gun-Smith Studio — Multi-Source 1:1 Dimension & BOM Research Scraper (v5.2.12)

Pulls dimensions, thread specs, numbered parts BOMs, patents, archival manuals,
and orthographic media references from public sources into a safe staging file
(data/research_staging/<model_id>.json) with multi-source consensus & conflict
detection before merging into data/models/<model_id>.json.

Usage:
  python3 scripts/research_scraper.py audit [--top 20]
  python3 scripts/research_scraper.py scrape <model_id> [--offline] [--text-file path] [--use-gemini]
  python3 scripts/research_scraper.py merge <model_id> [--apply]
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT_DIR / "data" / "models"
STAGING_DIR = ROOT_DIR / "data" / "research_staging"
CACHE_DIR = ROOT_DIR / ".cache" / "research_scraper"

DEFAULT_UA = os.environ.get(
    "GSS_SCRAPER_UA",
    "GunSmithStudioResearchBot/1.0 (+https://distantvision85-svg.github.io/gun-smith-studio/)",
)

CORE_DIM_FIELDS = (
    "barrelLength_in",
    "overallLength_in",
    "bareWeight_lb",
    "breechOD_in",
    "midBarrelOD_in",
    "muzzleOD_in",
    "receiverWidth_in",
    "receiverLength_in",
)

SUBSYSTEM_KEYWORDS = (
    ("Optics Interface", ("scope", "mount", "dovetail", "rail", "picatinny", "base", "ring")),
    ("Bolt Assembly", ("bolt", "firing pin", "striker", "extractor", "ejector", "shroud", "cocking", "cam", "carrier")),
    ("Barrel & Sights", ("barrel", "sight", "muzzle", "chamber", "breech plug", "band", "front sight", "rear sight")),
    ("Fire Control", ("trigger", "sear", "hammer", "safety", "disconnector", "spring rod")),
    ("Magazine System", ("magazine", "magwell", "follower", "floorplate", "bottom metal", "trigger guard", "catch")),
    ("Stock Hardware", ("stock", "screw", "pillar", "recoil lug", "escutcheon", "buttplate", "swivel", "ferrule", "tang")),
    ("Receiver", ("receiver", "action", "frame", "bridge", "side plate", "dowel", "lug")),
)

FIELD_TOLERANCES = {
    "overallLength_in": 0.35,
    "barrelLength_in": 0.25,
    "bareWeight_lb": 0.35,
    "receiverWidth_in": 0.02,
    "receiverLength_in": 0.05,
    "breechOD_in": 0.02,
    "muzzleOD_in": 0.02,
    "actionScrews.centerToCenter_in": 0.015,
    "recoilLug.thickness_in": 0.015,
    "recoilLug.width_in": 0.02,
    "lowerInlet.magWellWidth_in": 0.02,
    "lowerInlet.magWellDepth_in": 0.03,
}

# Patterns for labeled dimension extraction: (field_key, regex, target_unit)
DIMENSION_PATTERNS: list[tuple[str, re.Pattern[str], str]] = [
    (
        "overallLength_in",
        re.compile(
            r"(?:overall\s+length|oal|total\s+length)\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "barrelLength_in",
        re.compile(
            r"(?:barrel\s+length)\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "bareWeight_lb",
        re.compile(
            r"(?:bare\s+weight|unloaded\s+weight|weight)\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(kg|g|lbs?|pounds?|oz)",
            re.IGNORECASE,
        ),
        "lb",
    ),
    (
        "receiverWidth_in",
        re.compile(
            r"(?:receiver\s+(?:width|diameter|od)|action\s+(?:width|diameter|od))\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "receiverLength_in",
        re.compile(
            r"(?:receiver\s+length|action\s+length)\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "breechOD_in",
        re.compile(
            r"(?:breech\s+(?:od|diameter)|shank\s+(?:od|diameter))\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "muzzleOD_in",
        re.compile(
            r"(?:muzzle\s+(?:od|diameter))\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "actionScrews.centerToCenter_in",
        re.compile(
            r"(?:action\s+screw\s+spacing|guard\s+screw\s+spacing|screw\s+spacing|center[- ]to[- ]center)\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "recoilLug.thickness_in",
        re.compile(
            r"(?:recoil\s+lug\s+thickness|lug\s+thickness)\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
    (
        "recoilLug.width_in",
        re.compile(
            r"(?:recoil\s+lug\s+width|lug\s+width)\s*[:=\-–]?\s*"
            r"(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch(?:es)?)?|\")",
            re.IGNORECASE,
        ),
        "in",
    ),
]

THREAD_RE = re.compile(
    r"\b((?:M\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?)|(?:\d+/\d+\s*-\s*\d+(?:\s*(?:UNF|UNC))?)|(?:#\d+\s*-\s*\d+))\b",
    re.IGNORECASE,
)

BOM_LINE_RE = re.compile(
    r"^\s*(?:part\s*)?(?:#|no\.?\s*)?(\d{1,4}[A-Za-z]?(?:\s*/\s*\d{1,4}[A-Za-z]?)?)"
    r"\s*[\.\-\–:\)]\s+([A-Za-z][A-Za-z0-9 ,/\-\(\)\.#\"]{2,90})\s*$"
)


def normalize_value(val: float, unit: str, target_unit: str) -> float:
    u = unit.lower().strip()
    if target_unit == "in":
        if u == "mm":
            return round(val / 25.4, 4)
        if u == "cm":
            return round(val / 2.54, 4)
        return round(val, 4)
    if target_unit == "lb":
        if u == "kg":
            return round(val * 2.2046226, 3)
        if u == "g":
            return round(val / 453.59237, 3)
        if u == "oz":
            return round(val / 16.0, 3)
        return round(val, 3)
    return round(val, 4)


def classify_subsystem(part_name: str) -> str:
    low = part_name.lower()
    for subsystem, keywords in SUBSYSTEM_KEYWORDS:
        if any(k in low for k in keywords):
            return subsystem
    return "General Mechanical"


def extract_dimensions(
    text: str,
    source_url: str,
    source_label: str = "",
    source_tier: int = 2,
) -> dict[str, Any]:
    """Deterministically extract normalized dimensions & thread specs with verbatim snippets."""
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    findings: list[dict[str, Any]] = []
    seen: set[tuple[str, float, str]] = set()

    for field, pat, target_unit in DIMENSION_PATTERNS:
        for m in pat.finditer(cleaned):
            raw_num = float(m.group(1))
            raw_unit = m.group(2)
            norm = normalize_value(raw_num, raw_unit, target_unit)
            if norm <= 0:
                continue
            key = (field, norm, source_url)
            if key in seen:
                continue
            seen.add(key)
            start = max(0, m.start() - 35)
            end = min(len(cleaned), m.end() + 45)
            findings.append({
                "field": field,
                "value": norm,
                "unit": target_unit,
                "raw": m.group(0),
                "quote": cleaned[start:end].strip(),
                "sourceUrl": source_url,
                "sourceLabel": source_label,
                "tier": source_tier,
            })

    threads = sorted({re.sub(r"\s+", "", t.group(1)) for t in THREAD_RE.finditer(cleaned)})
    return {"dimensions": findings, "threads": threads}


def extract_bom_parts(text: str, source_url: str, source_label: str = "") -> list[dict[str, Any]]:
    """Parse numbered exploded-diagram / schematic lines into typed subsystem BOM entries."""
    parts: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for raw_line in (text or "").splitlines():
        m = BOM_LINE_RE.match(raw_line)
        if not m:
            continue
        pno = "#" + m.group(1).strip().lstrip("#")
        name = re.sub(r"\s+", " ", m.group(2)).strip(" .,-")
        key = (pno.lower(), name.lower())
        if key in seen or len(name) < 3:
            continue
        seen.add(key)
        parts.append({
            "partNo": pno,
            "part": name,
            "subsystem": classify_subsystem(name),
            "status": "Staged",
            "sourceUrl": source_url,
            "source": source_label,
        })
    return parts


def reconcile_dimensions(
    candidates: list[dict[str, Any]],
    existing_model: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Compare extracted dimensions across sources; promote consensus, flag conflicts."""
    by_field: dict[str, list[dict[str, Any]]] = {}
    for c in candidates:
        by_field.setdefault(c["field"], []).append(c)

    consensus: dict[str, Any] = {}
    conflicts: list[dict[str, Any]] = []

    for field, items in sorted(by_field.items()):
        tol = FIELD_TOLERANCES.get(field, 0.02)
        vals = [x["value"] for x in items]
        spread = round(max(vals) - min(vals), 4)
        unique_sources = sorted({x["sourceUrl"] for x in items if x.get("sourceUrl")})

        existing_val = _get_nested(existing_model, field) if existing_model else None
        if spread <= tol:
            # Prefer highest-authority tier (lowest tier integer), then median
            best_tier = min(x.get("tier", 3) for x in items)
            tier_vals = sorted(x["value"] for x in items if x.get("tier", 3) == best_tier)
            chosen = tier_vals[len(tier_vals) // 2]
            status = "agreed" if len(unique_sources) >= 2 else "single_source"
            if isinstance(existing_val, (int, float)) and abs(existing_val - chosen) > tol:
                conflicts.append({
                    "field": field,
                    "reason": "differs_from_existing_model",
                    "existing": existing_val,
                    "candidate": chosen,
                    "tolerance": tol,
                    "sources": items,
                })
            else:
                consensus[field] = {
                    "value": chosen,
                    "status": status,
                    "tier": best_tier,
                    "spread": spread,
                    "sourceCount": len(unique_sources),
                    "sources": items,
                }
        else:
            conflicts.append({
                "field": field,
                "reason": "multi_source_spread_exceeds_tolerance",
                "existing": existing_val,
                "min": min(vals),
                "max": max(vals),
                "spread": spread,
                "tolerance": tol,
                "sources": items,
            })

    return {"consensus": consensus, "conflicts": conflicts}


def _get_nested(doc: dict[str, Any], dotted_key: str) -> Any:
    cur: Any = doc
    for part in dotted_key.split("."):
        if not isinstance(cur, dict):
            return None
        cur = cur.get(part)
    return cur


def _parse_parts_list(doc: dict[str, Any]) -> list[dict[str, Any]]:
    vp = doc.get("verified_parts")
    if isinstance(vp, list):
        return [p for p in vp if isinstance(p, dict)]
    raw_bom = doc.get("verified_parts_bom")
    if isinstance(raw_bom, list):
        return [p for p in raw_bom if isinstance(p, dict)]
    if isinstance(raw_bom, str) and raw_bom.strip().startswith("["):
        try:
            parsed = json.loads(raw_bom)
            if isinstance(parsed, list):
                return [p for p in parsed if isinstance(p, dict)]
        except Exception:
            pass
    return []


def score_model_fidelity(doc: dict[str, Any]) -> dict[str, Any]:
    """Grade a model JSON from 0-100 across macro dims, inlet interfaces, BOM coverage, and sources."""
    # 1. Core macro dimensions (30 pts)
    present_core = sum(
        1 for k in CORE_DIM_FIELDS if isinstance(doc.get(k), (int, float)) and doc[k] > 0
    )
    core_pts = round(30.0 * present_core / len(CORE_DIM_FIELDS), 1)

    # 2. Mating interface / inlet specs (30 pts)
    inlet_checks = [
        isinstance(_get_nested(doc, "actionScrews.centerToCenter_in"), (int, float)),
        bool(_get_nested(doc, "actionScrews.threadSpec")),
        isinstance(_get_nested(doc, "recoilLug.thickness_in"), (int, float)),
        isinstance(_get_nested(doc, "recoilLug.width_in"), (int, float)),
        isinstance(_get_nested(doc, "lowerInlet.magWellWidth_in"), (int, float)),
        isinstance(_get_nested(doc, "tolerances.freeFloatGap_in"), (int, float)),
    ]
    inlet_pts = round(30.0 * sum(inlet_checks) / len(inlet_checks), 1)

    # 3. BOM subsystem coverage (25 pts)
    parts = _parse_parts_list(doc)
    subsystems = {
        str(p.get("subsystem") or classify_subsystem(str(p.get("part") or "")))
        for p in parts
    }
    bom_pts = round(min(25.0, (len(subsystems) / 6.0) * 18.0 + min(len(parts), 14) / 14.0 * 7.0), 1)

    # 4. Source provenance & citations (15 pts)
    sources_count = 0
    if doc.get("sourceUrl"):
        sources_count += 1
    if isinstance(doc.get("scraped_sources"), list):
        sources_count += len(doc["scraped_sources"])
    if isinstance(doc.get("provenance"), dict):
        sources_count += len(doc["provenance"])
    source_pts = round(min(15.0, sources_count * 3.0), 1)

    total = round(min(100.0, core_pts + inlet_pts + bom_pts + source_pts), 1)
    return {
        "id": doc.get("id"),
        "model": doc.get("model"),
        "fidelity_status": doc.get("fidelity_status"),
        "score": total,
        "breakdown": {
            "core_dims_30": core_pts,
            "inlet_specs_30": inlet_pts,
            "bom_coverage_25": bom_pts,
            "sources_15": source_pts,
        },
        "parts_count": len(parts),
        "subsystems_covered": len(subsystems),
    }


# =========================================================================
# Cached Polite HTTP Helpers & Public Source Adapters
# =========================================================================
def cached_fetch(url: str, timeout: int = 15, user_agent: str = DEFAULT_UA) -> str:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(url.encode("utf-8")).hexdigest()[:24]
    cache_file = CACHE_DIR / f"{key}.txt"
    if cache_file.exists():
        return cache_file.read_text(encoding="utf-8", errors="ignore")
    req = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        text = resp.read().decode("utf-8", errors="ignore")
    cache_file.write_text(text, encoding="utf-8")
    time.sleep(0.35)
    return text


def adapter_wikipedia(query: str, user_agent: str = DEFAULT_UA) -> list[dict[str, Any]]:
    params = urllib.parse.urlencode({
        "action": "query",
        "list": "search",
        "srsearch": query,
        "srlimit": 2,
        "format": "json",
    })
    raw = json.loads(cached_fetch(f"https://en.wikipedia.org/w/api.php?{params}", user_agent=user_agent))
    hits = raw.get("query", {}).get("search", [])
    results = []
    for h in hits:
        title = h.get("title", "")
        if not title:
            continue
        ep = urllib.parse.urlencode({
            "action": "query",
            "prop": "extracts|revisions",
            "explaintext": 1,
            "rvprop": "content",
            "rvsection": 0,
            "titles": title,
            "format": "json",
        })
        ext_json = json.loads(cached_fetch(f"https://en.wikipedia.org/w/api.php?{ep}", user_agent=user_agent))
        pages = ext_json.get("query", {}).get("pages", {})
        for page in pages.values():
            extract = page.get("extract", "")
            revs = page.get("revisions") or []
            wikitext = (revs[0].get("*") or revs[0].get("slots", {}).get("main", {}).get("*", "")) if revs else ""
            # Flatten {{convert|1107|mm|in}} -> "1107 mm" and strip simple wiki brackets
            flat_info = re.sub(r"\{\{convert\|([\d\.]+)\|([A-Za-z]+)[^\}]*\}\}", r"\1 \2", wikitext, flags=re.IGNORECASE)
            flat_info = re.sub(r"\|\s*length\s*=", " overall length: ", flat_info, flags=re.IGNORECASE)
            flat_info = re.sub(r"\|\s*part_length\s*=", " barrel length: ", flat_info, flags=re.IGNORECASE)
            flat_info = re.sub(r"\|\s*weight\s*=", " weight: ", flat_info, flags=re.IGNORECASE)
            page_url = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"))
            results.append({
                "adapter": "wikipedia",
                "tier": 2,
                "label": f"Wikipedia: {title}",
                "url": page_url,
                "text": (flat_info[:8000] + "\n" + extract[:20000]),
            })
    return results


def adapter_wikimedia_commons(query: str, user_agent: str = DEFAULT_UA) -> list[dict[str, Any]]:
    params = urllib.parse.urlencode({
        "action": "query",
        "generator": "search",
        "gsrnamespace": 6,
        "gsrsearch": query,
        "gsrlimit": 6,
        "prop": "imageinfo",
        "iiprop": "url|size|mime",
        "format": "json",
    })
    raw = json.loads(cached_fetch(f"https://commons.wikimedia.org/w/api.php?{params}", user_agent=user_agent))
    pages = raw.get("query", {}).get("pages", {})
    media = []
    for p in pages.values():
        infos = p.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        w = int(info.get("width") or 0)
        h = int(info.get("height") or 0)
        if w < 600 or h < 200:
            continue
        asp = round(w / max(1, h), 2)
        media.append({
            "adapter": "wikimedia_commons",
            "title": p.get("title", ""),
            "url": info.get("url", ""),
            "width": w,
            "height": h,
            "aspect": asp,
            "orthographic_candidate": asp >= 1.8,
        })
    return sorted(media, key=lambda x: (not x["orthographic_candidate"], -x["width"]))


def adapter_internet_archive(query: str, user_agent: str = DEFAULT_UA) -> list[dict[str, Any]]:
    q = f'({query}) AND mediatype:texts'
    params = urllib.parse.urlencode({
        "q": q,
        "fl[]": ["identifier", "title", "date", "creator"],
        "rows": 5,
        "page": 1,
        "output": "json",
    }, doseq=True)
    raw = json.loads(cached_fetch(f"https://archive.org/advancedsearch.php?{params}", user_agent=user_agent))
    docs = raw.get("response", {}).get("docs", [])
    out = []
    for d in docs:
        ident = d.get("identifier")
        if not ident:
            continue
        out.append({
            "adapter": "internet_archive",
            "tier": 2,
            "identifier": ident,
            "title": d.get("title", ident),
            "date": d.get("date", ""),
            "url": f"https://archive.org/details/{ident}",
        })
    return out


def adapter_google_patents(query: str, user_agent: str = DEFAULT_UA) -> list[dict[str, Any]]:
    params = urllib.parse.urlencode({"url": f"q={urllib.parse.quote(query)}&num=5"})
    text = cached_fetch(f"https://patents.google.com/xhr/query?{params}", user_agent=user_agent)
    raw = json.loads(text)
    clusters = raw.get("results", {}).get("cluster", [])
    patents = []
    for cl in clusters:
        for res in cl.get("result", []):
            pat = res.get("patent") or {}
            pub = pat.get("publication_number")
            if not pub:
                continue
            patents.append({
                "adapter": "google_patents",
                "tier": 1,
                "publication_number": pub,
                "title": html.unescape(re.sub(r"<[^>]+>", "", pat.get("title", ""))).strip(),
                "assignee": pat.get("assignee", ""),
                "snippet": html.unescape(re.sub(r"<[^>]+>", "", pat.get("snippet", ""))).strip(),
                "url": f"https://patents.google.com/patent/{pub}/en",
            })
    return patents[:5]


def build_variant_query(doc: dict[str, Any]) -> str:
    make = re.sub(r"[^A-Za-z0-9\s\-]", " ", str(doc.get("make") or "").split("(")[0].split("/")[0])
    make = re.sub(r"\s+", " ", make).strip()
    model = re.sub(r"\s+", " ", str(doc.get("model") or doc.get("id") or "").split("/")[0]).strip()
    # If model already includes a manufacturer/family name (2+ words, not starting with "Model"), keep query concise
    if len(model.split()) >= 2 and not model.lower().startswith("model "):
        return model
    if make and make.lower() not in model.lower():
        return f"{make} {model}"
    return model


def run_scrape(
    model_id: str,
    offline: bool = False,
    text_files: list[str] | None = None,
    user_agent: str = DEFAULT_UA,
) -> Path:
    model_path = MODELS_DIR / f"{model_id}.json"
    if not model_path.exists():
        raise FileNotFoundError(f"Model JSON not found: {model_path}")
    doc = json.loads(model_path.read_text(encoding="utf-8"))
    query = build_variant_query(doc)

    sources_log: list[dict[str, Any]] = []
    all_dims: list[dict[str, Any]] = []
    all_threads: set[str] = set()
    all_bom: list[dict[str, Any]] = []
    media_refs: list[dict[str, Any]] = []
    archive_refs: list[dict[str, Any]] = []
    patent_refs: list[dict[str, Any]] = []
    adapter_errors: list[str] = []

    if not offline:
        for name, fn in (
            ("wikipedia", adapter_wikipedia),
            ("wikimedia_commons", adapter_wikimedia_commons),
            ("internet_archive", adapter_internet_archive),
            ("google_patents", adapter_google_patents),
        ):
            try:
                res = fn(query, user_agent=user_agent)
                if name == "wikipedia":
                    for item in res:
                        ex = extract_dimensions(item["text"], item["url"], item["label"], item["tier"])
                        all_dims.extend(ex["dimensions"])
                        all_threads.update(ex["threads"])
                        all_bom.extend(extract_bom_parts(item["text"], item["url"], item["label"]))
                        sources_log.append({"label": item["label"], "url": item["url"], "adapter": name})
                elif name == "wikimedia_commons":
                    media_refs.extend(res)
                elif name == "internet_archive":
                    archive_refs.extend(res)
                    for item in res:
                        sources_log.append({"label": f"Archive: {item['title']}", "url": item["url"], "adapter": name})
                elif name == "google_patents":
                    patent_refs.extend(res)
                    for item in res:
                        ex = extract_dimensions(item.get("snippet", ""), item["url"], f"Patent {item['publication_number']}", 1)
                        all_dims.extend(ex["dimensions"])
                        all_threads.update(ex["threads"])
                        sources_log.append({"label": f"Patent {item['publication_number']}: {item['title']}", "url": item["url"], "adapter": name})
            except Exception as exc:
                adapter_errors.append(f"{name}: {exc}")

    for tf in text_files or []:
        tp = Path(tf)
        raw_txt = tp.read_text(encoding="utf-8", errors="ignore")
        src_url = f"local://{tp.name}"
        ex = extract_dimensions(raw_txt, src_url, tp.name, source_tier=1)
        all_dims.extend(ex["dimensions"])
        all_threads.update(ex["threads"])
        all_bom.extend(extract_bom_parts(raw_txt, src_url, tp.name))
        sources_log.append({"label": f"Local file: {tp.name}", "url": src_url, "adapter": "local_file"})

    reconciled = reconcile_dimensions(all_dims, existing_model=doc)
    payload = {
        "model_id": model_id,
        "query": query,
        "scraped_at": datetime.now(timezone.utc).isoformat(),
        "baseline_fidelity": score_model_fidelity(doc),
        "consensus": reconciled["consensus"],
        "conflicts": reconciled["conflicts"],
        "threads_detected": sorted(all_threads),
        "bom_candidates": all_bom,
        "patents": patent_refs,
        "archive_manuals": archive_refs,
        "orthographic_media": media_refs,
        "scraped_sources": sources_log,
        "adapter_errors": adapter_errors,
    }

    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    out_path = STAGING_DIR / f"{model_id}.json"
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return out_path


def run_merge(model_id: str, apply: bool = False) -> dict[str, Any]:
    staging_path = STAGING_DIR / f"{model_id}.json"
    model_path = MODELS_DIR / f"{model_id}.json"
    if not staging_path.exists():
        raise FileNotFoundError(f"Staging file not found: {staging_path}")
    staged = json.loads(staging_path.read_text(encoding="utf-8"))
    doc = json.loads(model_path.read_text(encoding="utf-8"))

    provenance = dict(doc.get("provenance") or {})
    added_prov = []
    for field, info in (staged.get("consensus") or {}).items():
        if field not in provenance:
            provenance[field] = {
                "value": info["value"],
                "tier": info["tier"],
                "status": info["status"],
                "sources": [s.get("sourceUrl") for s in info.get("sources", []) if s.get("sourceUrl")],
            }
            added_prov.append(field)

    existing_urls = {s.get("url") for s in (doc.get("scraped_sources") or []) if isinstance(s, dict)}
    new_sources = [
        {"label": s["label"], "url": s["url"]}
        for s in (staged.get("scraped_sources") or [])
        if s.get("url") and not str(s["url"]).startswith("local://") and s["url"] not in existing_urls
    ]

    summary = {
        "model_id": model_id,
        "added_provenance_fields": added_prov,
        "new_sources_count": len(new_sources),
        "conflicts_skipped": len(staged.get("conflicts") or []),
        "applied": False,
    }
    if apply:
        if provenance:
            doc["provenance"] = provenance
        if new_sources:
            doc["scraped_sources"] = list(doc.get("scraped_sources") or []) + new_sources
        doc["fidelity_score"] = score_model_fidelity(doc)["score"]
        model_path.write_text(json.dumps(doc, indent=2, ensure_ascii=False), encoding="utf-8")
        summary["applied"] = True
    return summary


def run_audit(top_n: int = 20) -> None:
    scores = []
    for mf in sorted(MODELS_DIR.glob("*.json")):
        doc = json.loads(mf.read_text(encoding="utf-8"))
        scores.append(score_model_fidelity(doc))
    avg = round(sum(s["score"] for s in scores) / max(1, len(scores)), 1)
    by_tier: dict[str, list[float]] = {}
    for s in scores:
        by_tier.setdefault(str(s["fidelity_status"]), []).append(s["score"])
    print(f"Fidelity Audit: {len(scores)} models | Mean score: {avg}/100")
    for tier, vals in sorted(by_tier.items(), key=lambda kv: -len(kv[1])):
        print(f"  - {tier:24s}: {len(vals):4d} models | avg {sum(vals)/len(vals):5.1f}/100")
    print(f"\nLowest {top_n} priority research candidates:")
    for s in sorted(scores, key=lambda x: (x["score"], x["id"]))[:top_n]:
        print(f"  {s['score']:5.1f}/100  {s['id']:32s}  [{s['fidelity_status']}]  parts={s['parts_count']}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Gun-Smith Studio 1:1 Dimension & BOM Research Scraper")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_audit = sub.add_parser("audit", help="Score all model JSONs (0-100) and print research priority queue")
    p_audit.add_argument("--top", type=int, default=15)

    p_scrape = sub.add_parser("scrape", help="Scrape public sources for a model into data/research_staging/")
    p_scrape.add_argument("model_id")
    p_scrape.add_argument("--offline", action="store_true", help="Skip live network calls (use local --text-file only)")
    p_scrape.add_argument("--text-file", action="append", default=[], help="Local schematic/manual text file to parse")

    p_merge = sub.add_parser("merge", help="Diff or merge staged consensus into data/models/<model_id>.json")
    p_merge.add_argument("model_id")
    p_merge.add_argument("--apply", action="store_true", help="Write merged provenance & sources into model JSON")

    args = parser.parse_args()
    if args.cmd == "audit":
        run_audit(top_n=args.top)
        return 0
    if args.cmd == "scrape":
        out = run_scrape(args.model_id, offline=args.offline, text_files=args.text_file)
        data = json.loads(out.read_text(encoding="utf-8"))
        print(
            f"Staged {args.model_id} -> {out.relative_to(ROOT_DIR)}\n"
            f"  consensus={len(data['consensus'])} conflicts={len(data['conflicts'])} "
            f"threads={len(data['threads_detected'])} bom={len(data['bom_candidates'])} "
            f"patents={len(data['patents'])} manuals={len(data['archive_manuals'])} "
            f"media={len(data['orthographic_media'])} errors={len(data['adapter_errors'])}"
        )
        return 0
    if args.cmd == "merge":
        res = run_merge(args.model_id, apply=args.apply)
        print(json.dumps(res, indent=2))
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
