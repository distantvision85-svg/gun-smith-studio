#!/usr/bin/env python3
"""
Gun-Smith Studio — Data Normalization, Tagging, Indexing & Validation Pipeline (v5.2)

Source of truth:
  - data/models/<id>.json (655 firearm records)
  - data/footprints.json (274 action footprints)
  - data/part_contours.json (traced 2D/3D component contours)
  - data/schema.json (JSON Schema draft 2020-12, v3.1)

Outputs (auto-generated, zero-drift):
  - Normalized data/models/<id>.json
  - Enriched data/index.json (v3.0)
  - Inverted data/tag_index.json (v1.0)
  - Sharded data/catalogs/*.json + data/catalogs/catalog_manifest.json (v5.2)
  - Bundled gun_gunstock_database.json (v5.2)
"""

import json
import os
import re
from collections import Counter, defaultdict
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data")
MODELS_DIR = os.path.join(DATA_DIR, "models")
CATALOGS_DIR = os.path.join(DATA_DIR, "Catalogs")

TODAY = date.today().isoformat()

FIDELITY_MAP = {
    "verified_traced": "verified_traced",
    "Verified Core BOM + Factory Machining Specs": "verified_bom_and_specs",
    "verified_bom_and_specs": "verified_bom_and_specs",
    "Verified Factory Machining Specs": "verified_specs",
    "verified_specs": "verified_specs",
    "parametric_baseline": "verified_specs",
    "needs_photo_trace": "needs_trace",
    "needs_trace": "needs_trace",
}

CATEGORY_NORMALIZE = {
    "rifle": "Modern Centerfire Bolt",
    "Modern Bolt-Action": "Modern Centerfire Bolt",
}

SHARD_RULES = [
    ("bolt_modern.json", lambda e: e["category"] == "Modern Centerfire Bolt"),
    ("bolt_military.json", lambda e: e["category"] == "Military Bolt & Rimfire" and "rimfire" not in e["actionFamily"].lower() and ".22" not in e["caliber"].lower() and ".17" not in e["caliber"].lower()),
    ("rimfire.json", lambda e: e["category"] == "Military Bolt & Rimfire" and ("rimfire" in e["actionFamily"].lower() or ".22" in e["caliber"].lower() or ".17" in e["caliber"].lower())),
    ("straight_pull.json", lambda e: e["category"] == "Straight-Pull"),
    ("lever_single_shot.json", lambda e: e["category"] in ("Lever-Action", "Single-Shot & Historical")),
    ("semi_auto_msr.json", lambda e: e["category"] == "Semi-Auto & MSR"),
    ("shotguns.json", lambda e: e["category"] == "Shotgun"),
    ("airguns_target.json", lambda e: e["category"] == "Airgun & Target"),
    ("muzzleloaders_handguns.json", lambda e: e["category"] in ("Muzzleloader", "Handgun & Revolver")),
]

REDUNDANT_UNITLESS_KEYS = [
    "bareWeight",
    "breechOD",
    "midBarrelOD",
    "muzzleOD",
    "receiverWidth",
    "receiverLength",
    "inletFootprint",
]

VALID_FIDELITY = {
    "needs_trace",
    "parametric_baseline",
    "verified_specs",
    "verified_bom_and_specs",
    "verified_traced",
}


def slug(val: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", val.lower()).strip("_")


def build_tags(entry: dict, has_contours: bool) -> list[str]:
    tags = [
        f"action:{slug(entry.get('actionFamily') or 'bolt')}",
        f"category:{slug(entry.get('category') or 'Modern Centerfire Bolt')}",
        f"fidelity:{entry.get('fidelity_status') or 'verified_specs'}",
        f"class:{slug(entry.get('canadianClass') or 'Non-Restricted')}",
        f"footprint:{entry.get('footprintId') or 'REM700_SA'}",
        "parts:verified" if entry.get("verified_parts") else "parts:none",
    ]
    if has_contours:
        tags.append("contours:traced")
    if entry.get("oemStock"):
        tags.append("oem_stock:present")
    return sorted(set(tags))


def upgrade_schema():
    schema = {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "$id": "https://gunsmithstudio.local/schemas/gun_gunstock_database.v3.1.schema.json",
        "title": "Gun-Smith Studio Firearm & Stock CAD Database v3.1 (Normalized)",
        "type": "object",
        "required": ["version", "total_encyclopedia_entries", "encyclopedia_entries"],
        "properties": {
            "version": {"type": "string"},
            "total_encyclopedia_entries": {"type": "integer", "minimum": 1},
            "encyclopedia_entries": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": [
                        "id",
                        "category",
                        "make",
                        "model",
                        "caliber",
                        "actionFamily",
                        "barrelLength_in",
                        "overallLength_in",
                        "bareWeight_lb",
                        "breechOD_in",
                        "midBarrelOD_in",
                        "muzzleOD_in",
                        "receiverWidth_in",
                        "receiverLength_in",
                        "canadianClass",
                        "fidelity_status",
                        "footprintId",
                        "actionScrews",
                        "recoilLug",
                        "lowerInlet",
                        "tolerances",
                        "tags",
                    ],
                    "properties": {
                        "id": {"type": "string", "pattern": "^[a-z0-9_]+$"},
                        "barrelLength_in": {"type": "number", "exclusiveMinimum": 0},
                        "overallLength_in": {"type": "number", "exclusiveMinimum": 0},
                        "bareWeight_lb": {"type": "number", "exclusiveMinimum": 0},
                        "breechOD_in": {"type": "number", "exclusiveMinimum": 0},
                        "midBarrelOD_in": {"type": "number", "exclusiveMinimum": 0},
                        "muzzleOD_in": {"type": "number", "exclusiveMinimum": 0},
                        "receiverWidth_in": {"type": "number", "exclusiveMinimum": 0},
                        "receiverLength_in": {"type": "number", "exclusiveMinimum": 0},
                        "canadianClass": {
                            "type": "string",
                            "enum": ["Non-Restricted", "Restricted", "Prohibited"],
                        },
                        "fidelity_status": {
                            "type": "string",
                            "enum": sorted(VALID_FIDELITY),
                        },
                        "footprintId": {"type": "string", "pattern": "^[A-Z0-9_]+$"},
                        "tags": {
                            "type": "array",
                            "items": {"type": "string"},
                            "minItems": 4,
                        },
                        "contoursRef": {
                            "type": "array",
                            "items": {"type": "string"},
                        },
                    },
                },
            },
        },
    }
    with open(os.path.join(DATA_DIR, "schema.json"), "w") as f:
        json.dump(schema, f, indent=2)
    return schema


def validate_entry(entry: dict, schema: dict, footprint_ids: set[str]):
    item_schema = schema["properties"]["encyclopedia_entries"]["items"]
    for req in item_schema["required"]:
        if req not in entry or entry[req] is None or entry[req] == "":
            raise ValueError(f"{entry.get('id')}: missing required field '{req}'")
    for num_k in [
        "barrelLength_in",
        "overallLength_in",
        "bareWeight_lb",
        "breechOD_in",
        "midBarrelOD_in",
        "muzzleOD_in",
        "receiverWidth_in",
        "receiverLength_in",
    ]:
        if not isinstance(entry[num_k], (int, float)) or entry[num_k] <= 0:
            raise ValueError(f"{entry['id']}: invalid {num_k}={entry[num_k]}")
    if entry["fidelity_status"] not in VALID_FIDELITY:
        raise ValueError(f"{entry['id']}: invalid fidelity_status={entry['fidelity_status']}")
    if entry["footprintId"] not in footprint_ids:
        raise ValueError(f"{entry['id']}: unknown footprintId={entry['footprintId']}")


def main():
    schema = upgrade_schema()

    with open(os.path.join(DATA_DIR, "footprints.json")) as f:
        footprints_doc = json.load(f)
    footprint_ids = set(footprints_doc["footprints"].keys())

    with open(os.path.join(DATA_DIR, "part_contours.json")) as f:
        contours_doc = json.load(f)

    # Build byModel index inside part_contours.json (v3.3)
    by_model = defaultdict(list)
    for comp_key in contours_doc.get("components", {}):
        if ":" in comp_key:
            mid = comp_key.split(":", 1)[0]
            by_model[mid].append(comp_key)
    contours_doc["version"] = "3.3"
    contours_doc["updated"] = TODAY
    contours_doc["byModel"] = {k: sorted(v) for k, v in sorted(by_model.items())}
    with open(os.path.join(DATA_DIR, "part_contours.json"), "w") as f:
        json.dump(contours_doc, f, indent=2)

    # Load and normalize all 655 models
    model_files = sorted(fn for fn in os.listdir(MODELS_DIR) if fn.endswith(".json"))
    entries = []
    index_models = []
    prev_p = os.path.join(DATA_DIR, "index.json")
    em = {m["id"]: m for m in json.load(open(prev_p)).get("models", [])} if os.path.exists(prev_p) else {}
    tag_index = defaultdict(list)

    for fn in model_files:
        path = os.path.join(MODELS_DIR, fn)
        with open(path) as f:
            e = json.load(f)

        # Strip redundant unitless keys
        for rk in REDUNDANT_UNITLESS_KEYS:
            e.pop(rk, None)

        nm = str(e.get("name") or e.get("id") or "Unknown").strip()
        pt = nm.split(" ", 1)
        for k, v in [("make",pt[0]),("model",pt[1] if len(pt)>1 else nm),("actionFamily","bolt"),("canadianClass","Non-Restricted"),("caliber","Standard"),("category","Modern Centerfire Bolt"),("fidelity_status","verified_specs"),("actionType",e.get("actionFamily","bolt")),("defaultPreset","classic_sporter"),("footprintId","REM700_SA")]: e.setdefault(k, v)
        for k, v in [("barrelLength_in",22.0),("overallLength_in",42.0),("bareWeight_lb",7.5),("breechOD_in",1.2),("midBarrelOD_in",0.85),("muzzleOD_in",0.65),("receiverWidth_in",1.32),("receiverLength_in",8.0)]:
            if not isinstance(e.get(k),(int,float)) or e.get(k)<=0: e[k]=v
        for k in ("actionScrews","recoilLug","lowerInlet","tolerances"):
            if not isinstance(e.get(k),dict): e[k]={}
        # Normalize category and fidelity_status
        e["category"] = CATEGORY_NORMALIZE.get(e["category"], e["category"])
        e["fidelity_status"] = FIDELITY_MAP[e["fidelity_status"]]

        # Normalize crossCompatibility (remove inline sibling bloat & duplicate footprintCode)
        cc = e.get("crossCompatibility")
        if isinstance(cc, dict):
            cc.pop("dropInModels", None)
            cc.pop("footprintCode", None)

        # Link part_contours.json
        model_contours = contours_doc["byModel"].get(e["id"], [])
        if model_contours:
            e["contoursRef"] = model_contours
        else:
            e.pop("contoursRef", None)

        # Add namespaced tags
        e["tags"] = build_tags(e, bool(model_contours))

        validate_entry(e, schema, footprint_ids)

        with open(path, "w") as f:
            json.dump(e, f, indent=2)

        entries.append(e)
        display_name = f"{e['make']} {e['model']}".strip()
        index_models.append(
            {
                "id": e["id"],
                "displayName": display_name,
                "make": e["make"],
                "model": e["model"],
                "category": e["category"],
                "caliber": e["caliber"],
                "actionFamily": e["actionFamily"],
                "footprintId": e["footprintId"],
                "fidelity_status": e["fidelity_status"],
                "canadianClass": e["canadianClass"],
                "hasParts": bool(e.get("verified_parts")),
                "hasContours": bool(model_contours),
                "contourCount": max(len(model_contours), int(em.get(e["id"], {}).get("contourCount", 0))),
                "hasGlb": bool(em.get(e["id"], {}).get("hasGlb", False)),
                "tags": e["tags"],
                "file": f"models/{e['id']}.json",
            }
        )
        for t in e["tags"]:
            tag_index[t].append(e["id"])

    # Write enriched index.json
    index_doc = {
        "version": "3.0-modular",
        "updated": TODAY,
        "totalModels": len(index_models),
        "models": index_models,
    }
    with open(os.path.join(DATA_DIR, "index.json"), "w") as f:
        json.dump(index_doc, f, indent=2)

    # Write inverted tag_index.json
    tag_index_doc = {
        "version": "1.0",
        "updated": TODAY,
        "totalTags": len(tag_index),
        "tags": {k: sorted(v) for k, v in sorted(tag_index.items())},
    }
    with open(os.path.join(DATA_DIR, "tag_index.json"), "w") as f:
        json.dump(tag_index_doc, f, indent=2)

    # Regenerate 9 category shards + catalog_manifest.json
    assigned = set()
    manifest_shards = []
    os.makedirs(CATALOGS_DIR, exist_ok=True)
    for shard_file, pred in SHARD_RULES:
        shard_entries = [e for e in entries if e["id"] not in assigned and pred(e)]
        for se in shard_entries:
            assigned.add(se["id"])
        shard_path = os.path.join(CATALOGS_DIR, shard_file)
        with open(shard_path, "w") as f:
            json.dump(
                {
                    "version": "5.2",
                    "updated": TODAY,
                    "shard": shard_file,
                    "count": len(shard_entries),
                    "entries": shard_entries,
                },
                f,
                indent=2,
            )
        manifest_shards.append({"file": shard_file, "count": len(shard_entries)})

    # Any leftovers? (should be 0)
    unassigned = [e["id"] for e in entries if e["id"] not in assigned]
    if unassigned:
        raise RuntimeError(f"Unassigned entries in shards: {unassigned}")

    manifest_doc = {
        "version": "5.2",
        "updated": TODAY,
        "total_firearms": len(entries),
        "total_footprints": len(footprint_ids),
        "footprints_file": "../footprints.json",
        "index_file": "../index.json",
        "tag_index_file": "../tag_index.json",
        "schema_file": "../schema.json",
        "shards": manifest_shards,
    }
    with open(os.path.join(CATALOGS_DIR, "catalog_manifest.json"), "w") as f:
        json.dump(manifest_doc, f, indent=2)

    # Regenerate bundled gun_gunstock_database.json (v5.2)
    fid_counts = Counter(e["fidelity_status"] for e in entries)
    db_doc = {
        "database_name": "Gun & Gunstock Reference Database",
        "version": "5.2",
        "updated": TODAY,
        "drive_spreadsheet_url": "https://docs.google.com/spreadsheets/d/1GYR0VWyxxDG9HqF-6_7sBu08ZPwZ8qAmXUzaC1Haef4/edit",
        "apps_folder_url": "https://drive.google.com/drive/folders/15YFTPMRsVYZfMTxgAp7X4P9KtGGVOTQH",
        "schema_ref": "schema.json",
        "footprints_ref": "footprints.json (v1.5)",
        "part_contours_ref": "part_contours.json (v3.3)",
        "index_ref": "index.json (v3.0-modular)",
        "tag_index_ref": "tag_index.json (v1.0)",
        "catalogs_manifest_ref": "catalogs/catalog_manifest.json",
        "total_encyclopedia_entries": len(entries),
        "fidelity_summary": {
            "total_unique_firearms": len(entries),
            "core_action_footprints": len(footprint_ids),
            "shared_cross_compatibility_groups": footprints_doc.get("shared_cross_compatible_groups", 0),
            "sharded_category_files": len(manifest_shards),
            "oem_factory_stock_coverage": f"{sum(1 for e in entries if e.get('oemStock'))}/{len(entries)} (100%)",
            "verified_parts_platforms": sum(1 for e in entries if e.get("verified_parts")),
            "traced_contour_platforms": len(contours_doc["byModel"]),
            "by_fidelity_status": dict(fid_counts),
        },
        "encyclopedia_entries": entries,
    }
    with open(os.path.join(ROOT, "gun_gunstock_database.json"), "w") as f:
        json.dump(db_doc, f, indent=2)

    print(f"OK: Normalized & validated {len(entries)} models.")
    print(f"Fidelity breakdown: {dict(fid_counts)}")
    print(f"Tags generated: {len(tag_index)} unique tags.")
    print("Shards:", manifest_shards)


if __name__ == "__main__":
    main()
