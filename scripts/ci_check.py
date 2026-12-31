#!/usr/bin/env python3
"""CI validator for Gun-Smith Studio: data integrity, ES module cache-busters, regressions & server security."""
import importlib.util
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []

# =========================================================================
# SUITE 1: Firearm Catalog JSON Integrity
# =========================================================================
idx_p = ROOT / "data" / "index.json"
fp_p = ROOT / "data" / "footprints.json"
models_dir = ROOT / "data" / "models"

for req in (idx_p, fp_p):
    if not req.exists():
        errors.append(f"Missing required file: {req}")
    else:
        try:
            json.loads(req.read_text(encoding="utf-8"))
        except Exception as e:
            errors.append(f"Invalid JSON in {req}: {e}")

model_files = sorted(models_dir.glob("*.json")) if models_dir.exists() else []
if not model_files:
    errors.append("No model JSON files found in data/models/")

for mf in model_files:
    try:
        doc = json.loads(mf.read_text(encoding="utf-8"))
        if not doc.get("id"):
            errors.append(f"{mf.name}: missing id")
        if not doc.get("actionFamily"):
            errors.append(f"{mf.name}: missing actionFamily")
    except Exception as e:
        errors.append(f"{mf.name}: invalid JSON ({e})")

# =========================================================================
# SUITE 2: ES Module ?v= Split-Cache & Missing-Import Verification
# =========================================================================
sw_txt = (ROOT / "sw.js").read_text(encoding="utf-8")
sw_match = re.search(r"CACHE_NAME\s*=\s*['\"]gss-cache-v(\d+)['\"]", sw_txt)
if not sw_match:
    errors.append("sw.js: could not parse gss-cache-v<N> CACHE_NAME")
    expected_v = None
else:
    expected_v = sw_match.group(1)

import_re = re.compile(
    r"""(?:import\s+(?:[^'"]+\s+from\s+)?|export\s+[^'"]+\s+from\s+)['"](\.{1,2}/[^'"]+)['"]"""
)
script_re = re.compile(r"""<script[^>]+src=['"](\./src/[^'"]+)['"]""")

checked_imports = 0
js_files = sorted((ROOT / "src").rglob("*.js"))
for jsf in js_files:
    txt = jsf.read_text(encoding="utf-8")
    for m in import_re.finditer(txt):
        checked_imports += 1
        spec = m.group(1)
        rel_part, _, query = spec.partition("?")
        target = (jsf.parent / rel_part).resolve()
        if not target.exists():
            errors.append(f"{jsf.relative_to(ROOT)}: broken relative import '{spec}'")
        if expected_v is not None and query:
            vm = re.search(r"(?:^|&)v=(\d+)(?:&|$)", query)
            if vm and vm.group(1) != expected_v:
                errors.append(
                    f"{jsf.relative_to(ROOT)}: split-cache version ?v={vm.group(1)} != sw.js v{expected_v} in '{spec}'"
                )

index_txt = (ROOT / "index.html").read_text(encoding="utf-8")
for m in script_re.finditer(index_txt):
    spec = m.group(1)
    rel_part, _, query = spec.partition("?")
    if not (ROOT / rel_part).exists():
        errors.append(f"index.html: missing script '{spec}'")
    if expected_v is not None:
        vm = re.search(r"(?:^|&)v=(\d+)(?:&|$)", query)
        if not vm or vm.group(1) != expected_v:
            errors.append(f"index.html: script '{spec}' does not match sw.js v{expected_v}")

# =========================================================================
# SUITE 3: Regression Guards
# =========================================================================
for jsf in js_files:
    txt = jsf.read_text(encoding="utf-8")
    if re.search(r"\bdisposeObject3D\s*\(", txt):
        errors.append(f"{jsf.relative_to(ROOT)}: undeclared disposeObject3D() call (must use disposeObject3DRecursive)")

cad_exports_txt = (ROOT / "src" / "cad" / "cad-exports.js").read_text(encoding="utf-8")
asm_stl_m = re.search(r"function\s+exportCompleteAssemblySTL\s*\(\)[\s\S]{0,600}", cad_exports_txt)
if not asm_stl_m or "isHelperOrOverlayObject" not in asm_stl_m.group(0):
    errors.append("src/cad/cad-exports.js: exportCompleteAssemblySTL missing isHelperOrOverlayObject exclusion guard")

# =========================================================================
# SUITE 4: server.py Security & Version Unit Checks
# =========================================================================
try:
    pkg_version = str(json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"])
    # Stub optional vision dependency if running on a stdlib-only CI runner without numpy/PIL
    if importlib.util.find_spec("numpy") is None or importlib.util.find_spec("PIL") is None:
        import types
        stub_seg = types.ModuleType("photo_segmentation")
        stub_seg.get_segmentation_capabilities = lambda: {"stubbed": True}
        stub_seg.trace_photo_contour = lambda *a, **kw: {}
        sys.modules.setdefault("photo_segmentation", stub_seg)
    spec = importlib.util.spec_from_file_location("gss_server_ci", ROOT / "server.py")
    srv = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(srv)

    if getattr(srv, "APP_VERSION", None) != pkg_version:
        errors.append(f"server.py APP_VERSION ({getattr(srv, 'APP_VERSION', None)}) != package.json ({pkg_version})")

    handler = srv.StudioHandler.__new__(srv.StudioHandler)

    # MODEL_SLUG_RE checks
    if not handler.MODEL_SLUG_RE.match("gemini-2.5-flash"):
        errors.append("server.py MODEL_SLUG_RE rejected valid slug 'gemini-2.5-flash'")
    for bad_slug in ("../etc/passwd", "gemini?key=1", "a/b", ""):
        if handler.MODEL_SLUG_RE.match(bad_slug):
            errors.append(f"server.py MODEL_SLUG_RE accepted unsafe slug {bad_slug!r}")

    # _resolve_safe_path checks
    ok_path = handler._resolve_safe_path("data/meshes", ROOT / "data")
    if ok_path != (ROOT / "data" / "meshes").resolve():
        errors.append(f"server.py _resolve_safe_path unexpected resolved path: {ok_path}")
    for bad_path in ("../etc/passwd", str(ROOT / "data_evil" / "x"), "/etc/passwd"):
        try:
            handler._resolve_safe_path(bad_path, ROOT / "data")
            errors.append(f"server.py _resolve_safe_path failed to block traversal: {bad_path!r}")
        except ValueError:
            pass

    # _sanitize_job_payload checks
    try:
        handler._sanitize_job_payload("compile_cad", {"output_dir": "../../tmp/pwn"})
        errors.append("server.py _sanitize_job_payload failed to block compile_cad traversal")
    except ValueError:
        pass
    try:
        handler._sanitize_job_payload("trace_photo", {})
        errors.append("server.py _sanitize_job_payload failed to reject missing image_path")
    except ValueError:
        pass
except Exception as e:
    errors.append(f"server.py security check import/execution error: {e}")

if errors:
    print(f"CI CHECK FAILED ({len(errors)} error(s)):")
    for err in errors[:30]:
        print("  -", err)
    sys.exit(1)

print(
    f"CI CHECK PASSED: {len(model_files)} model JSONs, {checked_imports} ES imports (v{expected_v}), "
    f"regression guards, and server.py security checks verified."
)
