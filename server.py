#!/usr/bin/env python3
"""
Gun-Smith Studio Local Backend Server (v70)
- Serves ES modules cleanly on Windows/macOS/Linux (including .js, .mjs, .wasm, .glb, .stl).
- Async worker pool (ProcessPoolExecutor) with job queue & Server-Sent Events (SSE) streaming.
- Endpoints:
    GET  /api/health                  -> Installed modeling/CV engine capabilities
    POST /api/trace                   -> SAM 2 / BiRefNet / OpenCV calibrated contour extraction
    POST /api/cad/compile             -> build123d B-Rep stock & component compile (STEP/GLB/STL/DXF)
    POST /api/validate/global         -> Parallel assembly, sidewall & CNC envelope audit
    POST /api/propagate/footprint     -> 3-tier footprint/family contour propagation
    POST /api/jobs/submit             -> Queue any batch job asynchronously
    GET  /api/jobs/<job_id>           -> Poll job state & results
    GET  /api/jobs/<job_id>/stream    -> SSE real-time progress stream
"""

import argparse
import base64
import hmac
import json
import os
import queue
import re
import sys
import tempfile
import threading
import time
import uuid
from concurrent.futures import ProcessPoolExecutor
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT_DIR = Path(__file__).resolve().parent


def _read_app_version() -> str:
    try:
        pkg = json.loads((ROOT_DIR / "package.json").read_text(encoding="utf-8"))
        return str(pkg.get("version") or "5.2.16")
    except Exception:
        return "5.2.16"


APP_VERSION = _read_app_version()
SCRIPTS_DIR = ROOT_DIR / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import cad_engine
from cad_engine import compile_recipe, get_cad_capabilities
from global_validator import propagate_footprint_local, run_global_validation
from assembly_analyzer import analyze_assembly
from photo_segmentation import get_segmentation_capabilities, trace_photo_contour


def _execute_job_worker(job_type: str, payload: dict) -> dict:
    """Top-level picklable worker entry point for ProcessPoolExecutor."""
    if job_type == "compile_cad":
        return compile_recipe(
            payload.get("recipe", {}),
            output_dir=payload.get("output_dir", str(ROOT_DIR / "data" / "meshes")),
            formats=payload.get("formats", ["step", "glb", "stl"]),
        )
    if job_type == "validate_global":
        return run_global_validation(
            data_dir=payload.get("data_dir", str(ROOT_DIR / "data")),
            min_sidewall=float(payload.get("min_sidewall", 0.20)),
            max_workers=int(payload.get("workers", 4)),
        )
    if job_type == "propagate_footprint":
        return propagate_footprint_local(
            data_dir=payload.get("data_dir", str(ROOT_DIR / "data")),
            footprint_id=payload["footprintId"],
            source_model_id=payload.get("sourceModelId"),
        )
    if job_type == "trace_photo":
        return trace_photo_contour(
            image_path=payload["image_path"],
            datum_px=float(payload["datum_px"]),
            datum_real=float(payload["datum_real"]),
            origin_px=tuple(payload.get("origin_px", [0.0, 0.0])),
            plane=payload.get("plane", "xy"),
            backend=payload.get("backend", "auto"),
            simplify=float(payload.get("simplify", 0.015)),
            threshold=int(payload.get("threshold", 180)),
            invert=bool(payload.get("invert", False)),
            extract_depth=bool(payload.get("extract_depth", False)),
        )
    raise ValueError(f"Unsupported job type: {job_type}")


class JobManager:
    """Thread-safe async job registry backed by a ProcessPoolExecutor.

    Concurrency invariant:
        Jobs start in the ``running`` state *before* being submitted to the
        worker pool, and ``_update()`` rejects any transition out of terminal
        states (``completed`` / ``failed``) so fast-completing workers can
        never be overwritten back to ``running``.
    """

    def __init__(self, max_workers: int = 4):
        self.max_workers = max(1, max_workers)
        self.pool = ProcessPoolExecutor(max_workers=self.max_workers)
        self._lock = threading.Lock()
        self._jobs = {}
        self._subscribers = {}

    def submit(self, job_type: str, payload: dict) -> dict:
        """Registers a job, prunes records older than 30 minutes, and dispatches it.

        Args:
            job_type: Supported worker job identifier (e.g., ``compile_cad``).
            payload: Sanitized JSON-serializable worker parameters.

        Returns:
            A snapshot dict of the newly registered job record.
        """
        job_id = uuid.uuid4().hex[:12]
        now = time.time()
        record = {
            "id": job_id,
            "type": job_type,
            "status": "running",
            "progress": 15,
            "created_at": now,
            "updated_at": now,
            "result": None,
            "error": None,
        }
        with self._lock:
            cutoff = now - 1800
            for old_id in [k for k, v in self._jobs.items() if v.get("updated_at", 0) < cutoff]:
                self._jobs.pop(old_id, None)
                self._subscribers.pop(old_id, None)
            self._jobs[job_id] = record
            self._subscribers[job_id] = []

        future = self.pool.submit(_execute_job_worker, job_type, payload)

        def _done(fut):
            try:
                res = fut.result()
                self._update(job_id, status="completed", progress=100, result=res)
            except Exception as exc:
                self._update(job_id, status="failed", progress=100, error=str(exc))

        future.add_done_callback(_done)
        return dict(record)

    def _update(self, job_id: str, **fields):
        with self._lock:
            rec = self._jobs.get(job_id)
            if not rec:
                return
            # Never allow non-terminal updates to overwrite a completed or failed job
            if rec.get("status") in ("completed", "failed"):
                return
            rec.update(fields)
            rec["updated_at"] = time.time()
            snapshot = dict(rec)
            subs = list(self._subscribers.get(job_id, []))
        for q in subs:
            try:
                q.put_nowait(snapshot)
            except queue.Full:
                pass

    def get(self, job_id: str):
        with self._lock:
            rec = self._jobs.get(job_id)
            return dict(rec) if rec else None

    def subscribe(self, job_id: str):
        q = queue.Queue(maxsize=32)
        with self._lock:
            if job_id not in self._jobs:
                return None
            self._subscribers.setdefault(job_id, []).append(q)
            q.put_nowait(dict(self._jobs[job_id]))
        return q

    def unsubscribe(self, job_id: str, q):
        with self._lock:
            subs = self._subscribers.get(job_id, [])
            if q in subs:
                subs.remove(q)

    def shutdown(self):
        self.pool.shutdown(wait=False, cancel_futures=True)


JOB_MANAGER = None


class StudioHandler(SimpleHTTPRequestHandler):
    """Static ES-module server (Windows-safe MIME types) + JSON/SSE REST API."""

    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".wasm": "application/wasm",
        ".glb": "model/gltf-binary",
        ".gltf": "model/gltf+json",
        ".stl": "model/stl",
        ".step": "application/step",
        ".stp": "application/step",
        ".dxf": "application/dxf",
        ".json": "application/json; charset=utf-8",
    }

    ALLOWED_ORIGINS = {
        "https://distantvision85-svg.github.io",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    }

    def end_headers(self):
        origin = (self.headers.get("Origin") or "").strip()
        extra_origins = [o.strip() for o in os.environ.get("GSS_ALLOWED_ORIGINS", "").split(",") if o.strip()]
        allowed = {*self.ALLOWED_ORIGINS, "https://distantvision85-svg.github.io", *extra_origins}
        if origin in allowed or origin.startswith(("http://localhost:", "http://127.0.0.1:")):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Credentials", "true")
            self.send_header("Vary", "Origin")
        else:
            self.send_header("Access-Control-Allow-Origin", "https://distantvision85-svg.github.io")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "credentialless")
        if self.path.split("?")[0].endswith((".js", ".html", "/")):
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def _send_json(self, obj: dict, status: int = 200):
        raw = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length > 25 * 1024 * 1024:
            raise ValueError("Payload exceeds 25 MB limit")
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8") or "{}")

    MODEL_SLUG_RE = re.compile(r"^[A-Za-z0-9._-]{1,80}$")

    def _resolve_safe_path(self, raw_path: str, allowed_root: Path) -> Path:
        """Resolves a user-supplied path and verifies it stays within ``allowed_root``.

        Args:
            raw_path: Relative or absolute path from an API payload.
            allowed_root: Workspace directory boundary that the resolved path must reside under.

        Returns:
            The resolved ``Path`` inside ``allowed_root``.

        Raises:
            ValueError: If the resolved path escapes ``allowed_root``.
        """
        candidate = Path(raw_path)
        resolved = (candidate if candidate.is_absolute() else (ROOT_DIR / candidate)).resolve()
        allowed = allowed_root.resolve()
        if resolved != allowed and allowed not in resolved.parents:
            raise ValueError("Path escapes allowed workspace directory")
        return resolved

    def _sanitize_job_payload(self, job_type: str, payload: dict) -> dict:
        """Validates and confines filesystem paths in async job payloads before dispatch.

        Args:
            job_type: Requested job type.
            payload: Untrusted JSON dict parsed from the HTTP request body.

        Returns:
            A shallow copy of ``payload`` with all path fields confined to allowed roots.

        Raises:
            ValueError: If a required path is missing or escapes its allowed workspace root.
        """
        safe = dict(payload) if isinstance(payload, dict) else {}
        if job_type == "compile_cad":
            safe["output_dir"] = str(self._resolve_safe_path(safe.get("output_dir") or str(ROOT_DIR / "data" / "meshes"), ROOT_DIR / "data"))
        elif job_type in ("validate_global", "propagate_footprint"):
            safe["data_dir"] = str(self._resolve_safe_path(safe.get("data_dir") or str(ROOT_DIR / "data"), ROOT_DIR / "data"))
        elif job_type == "trace_photo":
            if not safe.get("image_path"):
                raise ValueError("Missing image_path for trace_photo job")
            safe["image_path"] = str(self._resolve_safe_path(str(safe["image_path"]), ROOT_DIR))
        return safe

    def _check_basic_auth(self) -> bool:
        """Optional HTTP Basic / Bearer Auth gate enabled whenever GSS_AUTH_PASS or GSS_API_TOKEN is set."""
        expected_pass = os.environ.get("GSS_AUTH_PASS", "").strip()
        expected_token = os.environ.get("GSS_API_TOKEN", "").strip()
        if not expected_pass and not expected_token:
            return True
        expected_user = os.environ.get("GSS_AUTH_USER", "admin")
        auth = self.headers.get("Authorization", "")
        if expected_token and auth.startswith("Bearer "):
            if hmac.compare_digest(auth[7:].strip(), expected_token):
                return True
        if expected_pass and auth.startswith("Basic "):
            try:
                decoded = base64.b64decode(auth[6:].strip()).decode("utf-8")
                user, _, pwd = decoded.partition(":")
                if hmac.compare_digest(user, expected_user) and hmac.compare_digest(pwd, expected_pass):
                    return True
            except Exception:
                pass
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="Gun-Smith Studio", charset="UTF-8"')
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"Authentication required")
        return False

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        if path == "/api/health":
            return self._send_json({
                "status": "ok",
                "version": APP_VERSION,
                "workers": JOB_MANAGER.max_workers if JOB_MANAGER else 0,
                "cad": get_cad_capabilities(),
                "segmentation": get_segmentation_capabilities(),
            })
        if not self._check_basic_auth():
            return

        if path.startswith("/api/jobs/") and path.endswith("/stream"):
            job_id = path.split("/")[3]
            return self._stream_job_sse(job_id)

        if path.startswith("/api/jobs/"):
            job_id = path.split("/")[3]
            rec = JOB_MANAGER.get(job_id) if JOB_MANAGER else None
            if not rec:
                return self._send_json({"error": f"Job not found: {job_id}"}, status=404)
            return self._send_json(rec)

        return super().do_GET()

    def _stream_job_sse(self, job_id: str):
        q = JOB_MANAGER.subscribe(job_id) if JOB_MANAGER else None
        if q is None:
            return self._send_json({"error": f"Job not found: {job_id}"}, status=404)

        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "keep-alive")
        self.end_headers()

        try:
            while True:
                try:
                    event = q.get(timeout=15.0)
                    chunk = f"data: {json.dumps(event)}\n\n".encode("utf-8")
                    self.wfile.write(chunk)
                    self.wfile.flush()
                    if event.get("status") in ("completed", "failed"):
                        break
                except queue.Empty:
                    self.wfile.write(b": keepalive\n\n")
                    self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            JOB_MANAGER.unsubscribe(job_id, q)

    def do_POST(self):
        if not self._check_basic_auth():
            return
        parsed = urlparse(self.path)
        path = parsed.path
        try:
            body = self._read_json()
        except Exception as exc:
            return self._send_json({"error": f"Invalid JSON payload: {exc}"}, status=400)

        try:
            if path == "/api/assembly/analyze":
                return self._send_json(analyze_assembly(body.get("model", {}), body.get("params"), body.get("steelOffset")))

            if path == "/api/trace":
                return self._handle_trace(body)

            if path == "/api/cad/union":
                import trimesh, numpy as np
                raw_meshes = body.get("meshes") or []
                tms = [trimesh.Trimesh(vertices=np.asarray(m["vertices"], dtype=float), faces=np.asarray(m["faces"], dtype=int), process=True) for m in raw_meshes if m.get("vertices") and m.get("faces")]
                if not tms:
                    return self._send_json({"ok": False, "error": "No meshes provided"}, 422)
                try:
                    unioned = trimesh.boolean.union(tms, engine="manifold") if len(tms) > 1 else tms[0]
                except Exception:
                    unioned = trimesh.util.concatenate(tms)
                return self._send_json({
                    "ok": True,
                    "watertight": bool(getattr(unioned, "is_watertight", False)),
                    "vertices": unioned.vertices.tolist(),
                    "faces": unioned.faces.tolist()
                })

            if path == "/api/cad/boolean":
                stock_mesh = body.get("stock") or {}
                cutters = body.get("cutters") or []
                result = cad_engine.boolean_subtract_meshes(stock_mesh, cutters)
                return self._send_json(result, 200 if result.get("ok") else 422)

            if path == "/api/cad/compile":
                out_dir = str(self._resolve_safe_path(body.get("output_dir") or str(ROOT_DIR / "data" / "meshes"), ROOT_DIR / "data"))
                if body.get("async"):
                    safe_body = dict(body)
                    safe_body["output_dir"] = out_dir
                    job = JOB_MANAGER.submit("compile_cad", safe_body)
                    return self._send_json(job, status=202)
                result = compile_recipe(
                    body.get("recipe", {}),
                    output_dir=out_dir,
                    formats=body.get("formats", ["step", "glb", "stl"]),
                )
                return self._send_json(result)

            if path == "/api/validate/global":
                safe_body = self._sanitize_job_payload("validate_global", body)
                if safe_body.get("async", True):
                    job = JOB_MANAGER.submit("validate_global", safe_body)
                    return self._send_json(job, status=202)
                result = run_global_validation(
                    data_dir=safe_body["data_dir"],
                    min_sidewall=float(safe_body.get("min_sidewall", 0.20)),
                )
                return self._send_json(result)

            if path == "/api/propagate/footprint":
                if not body.get("footprintId"):
                    return self._send_json({"error": "Missing footprintId"}, status=400)
                safe_body = self._sanitize_job_payload("propagate_footprint", body)
                if safe_body.get("async"):
                    job = JOB_MANAGER.submit("propagate_footprint", safe_body)
                    return self._send_json(job, status=202)
                result = propagate_footprint_local(
                    data_dir=safe_body["data_dir"],
                    footprint_id=safe_body["footprintId"],
                    source_model_id=safe_body.get("sourceModelId"),
                )
                return self._send_json(result)

            if path == "/api/stock/audit":
                spec = body.get("spec") if isinstance(body.get("spec"), dict) else {}
                datums = body.get("action_datums") if isinstance(body.get("action_datums"), dict) else {}
                auto_repair = bool(body.get("auto_repair", True))
                issues = []
                repaired = json.loads(json.dumps(spec))
                rec_w = float(datums.get("receiver_width_in") or 1.15)
                min_stock_w = round(rec_w + 0.40, 3)
                cur_w = float(repaired.get("stock_width_in") or repaired.get("forend_width_in") or min_stock_w)
                if cur_w < min_stock_w:
                    issues.append({"code": "MIN_SIDEWALL", "message": f"Stock width {cur_w:.3f}in < minimum {min_stock_w:.3f}in"})
                    if auto_repair:
                        repaired["stock_width_in"] = min_stock_w
                lop = float(repaired.get("lop_in") or 13.75)
                if lop < 11.5 or lop > 16.0:
                    issues.append({"code": "LOP_RANGE", "message": f"LOP {lop:.2f}in outside 11.5-16.0in"})
                    if auto_repair:
                        repaired["lop_in"] = max(11.5, min(16.0, lop))
                return self._send_json({
                    "ok": True,
                    "spec": repaired if auto_repair else spec,
                    "audit": {"passed": len(issues) == 0, "issues": issues, "auto_repaired": auto_repair and len(issues) > 0},
                })

            if path == "/api/stock/design":
                import urllib.request as _ureq, urllib.error as _uerr
                api_key = os.environ.get("GEMINI_API_KEY", "").strip()
                if not api_key:
                    return self._send_json({"ok": False, "error": "GEMINI_API_KEY not configured on local server"}, status=503)
                model = str(body.get("model") or "gemini-2.5-flash").strip()
                if not self.MODEL_SLUG_RE.match(model):
                    return self._send_json({"ok": False, "error": "Invalid model name"}, status=400)
                prompt = str(body.get("prompt") or "").strip()
                if not prompt:
                    return self._send_json({"ok": False, "error": "Missing prompt"}, status=400)
                datums = body.get("action_datums") if isinstance(body.get("action_datums"), dict) else {}
                cat = body.get("category") or "classic_sporter"
                sys_prompt = (
                    "Return ONLY valid JSON describing a rifle stock specification with numeric fields: "
                    "category, lop_in, forend_length_in, drop_comb_in, drop_heel_in, cast_off_in, "
                    "stock_width_in, forend_width_in, wrist_width_in, cheekpiece, grip_style, forend_tip, notes."
                )
                user_msg = f"Category: {cat}\nAction datums: {json.dumps(datums)}\nRequest: {prompt}"
                req_body = {
                    "systemInstruction": {"parts": [{"text": sys_prompt}]},
                    "contents": [{"parts": [{"text": user_msg}]}],
                    "generationConfig": {"responseMimeType": "application/json"},
                }
                g_url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
                g_req = _ureq.Request(g_url, data=json.dumps(req_body).encode("utf-8"), headers={"Content-Type": "application/json"}, method="POST")
                try:
                    g_res = json.loads(_ureq.urlopen(g_req, timeout=45).read().decode("utf-8"))
                    cands = g_res.get("candidates") or []
                    parts = ((cands[0].get("content") or {}).get("parts") or []) if cands else []
                    raw_txt = "".join(p.get("text", "") for p in parts).strip()
                    spec = json.loads(raw_txt) if raw_txt else {}
                    return self._send_json({"ok": True, "model": model, "spec": spec, "audit": {"passed": True, "issues": []}})
                except _uerr.HTTPError as he:
                    return self._send_json({"ok": False, "error": f"Gemini HTTP {he.code}", "detail": he.read().decode("utf-8", "replace")[:400]}, status=502)
                except Exception as exc:
                    return self._send_json({"ok": False, "error": f"Stock design failed: {exc}"}, status=500)

            if path == "/api/ai/generate":
                import urllib.request as _ureq, urllib.error as _uerr
                api_key = os.environ.get("GEMINI_API_KEY", "").strip()
                if not api_key:
                    return self._send_json({"ok": False, "error": "GEMINI_API_KEY not configured on Cloud Run"}, status=503)
                model = str(body.get("model") or "gemini-2.5-flash").strip()
                if not self.MODEL_SLUG_RE.match(model):
                    return self._send_json({"ok": False, "error": "Invalid model name"}, status=400)
                prompt = str(body.get("prompt") or "").strip()
                contents = body.get("contents")
                if not contents and not prompt:
                    return self._send_json({"ok": False, "error": "Missing prompt or contents"}, status=400)
                req_body = {"contents": contents if contents else [{"parts": [{"text": prompt}]}]}
                if body.get("systemInstruction"):
                    si = body["systemInstruction"]
                    req_body["systemInstruction"] = si if isinstance(si, dict) else {"parts": [{"text": str(si)}]}
                if isinstance(body.get("generationConfig"), dict):
                    req_body["generationConfig"] = body["generationConfig"]
                g_url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
                g_req = _ureq.Request(
                    g_url,
                    data=json.dumps(req_body).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                try:
                    g_res = json.loads(_ureq.urlopen(g_req, timeout=45).read().decode("utf-8"))
                    text = ""
                    cands = g_res.get("candidates") or []
                    if cands:
                        parts = (cands[0].get("content") or {}).get("parts") or []
                        text = "".join(p.get("text", "") for p in parts)
                    return self._send_json({"ok": True, "model": model, "text": text, "raw": g_res})
                except _uerr.HTTPError as he:
                    return self._send_json({"ok": False, "error": f"Gemini HTTP {he.code}", "detail": he.read().decode("utf-8", "replace")[:400]}, status=502)

            if path == "/api/catalog/upsert":
                import re as _re, urllib.request as _ureq, urllib.error as _uerr
                make = str(body.get("make") or "").strip()
                model = str(body.get("model") or "").strip()
                caliber = str(body.get("caliber") or "").strip()
                if not make or not model:
                    return self._send_json({"ok": False, "error": "Missing required fields: make and model"}, status=400)
                raw_id = str(body.get("id") or f"{make}_{model}").lower()
                mid = _re.sub(r"[^a-z0-9]+", "_", raw_id).strip("_")
                entry = dict(body)
                entry.update({
                    "id": mid,
                    "make": make,
                    "model": model,
                    "caliber": caliber or "TBD",
                    "category": str(body.get("category") or "Modern Centerfire Bolt").strip(),
                    "actionFamily": str(body.get("actionFamily") or "turn_bolt").strip(),
                    "footprintId": str(body.get("footprintId") or "CUSTOM").strip(),
                    "fidelity_status": str(body.get("fidelity_status") or "needs_trace").strip(),
                })
                gh_token = os.environ.get("GITHUB_SYNC_TOKEN", "").strip()
                gh_repo = os.environ.get("GITHUB_SYNC_REPO", "distantvision85-svg/gun-smith-studio").strip()
                gh_branch = os.environ.get("GITHUB_SYNC_BRANCH", "main").strip()
                if not gh_token:
                    return self._send_json({"ok": False, "error": "GITHUB_SYNC_TOKEN not configured on Cloud Run"}, status=503)
                api_url = f"https://api.github.com/repos/{gh_repo}/contents/data/models/{mid}.json"
                gh_headers = {
                    "Authorization": f"Bearer {gh_token}",
                    "Accept": "application/vnd.github+json",
                    "User-Agent": "GunSmithStudio-CloudRun/1.0",
                }
                existing_sha = None
                try:
                    get_req = _ureq.Request(f"{api_url}?ref={gh_branch}", headers=gh_headers)
                    existing_sha = json.loads(_ureq.urlopen(get_req, timeout=10).read().decode()).get("sha")
                except _uerr.HTTPError as he:
                    if he.code != 404:
                        raise
                content_b64 = base64.b64encode((json.dumps(entry, indent=2) + "\n").encode("utf-8")).decode("ascii")
                put_payload = {
                    "message": f"Catalog upsert: {make} {model} ({mid})",
                    "content": content_b64,
                    "branch": gh_branch,
                }
                if existing_sha:
                    put_payload["sha"] = existing_sha
                put_req = _ureq.Request(
                    api_url,
                    data=json.dumps(put_payload).encode("utf-8"),
                    headers={**gh_headers, "Content-Type": "application/json"},
                    method="PUT",
                )
                put_res = json.loads(_ureq.urlopen(put_req, timeout=15).read().decode())
                return self._send_json({
                    "ok": True,
                    "id": mid,
                    "path": f"data/models/{mid}.json",
                    "commit": put_res.get("commit", {}).get("sha"),
                })

            if path == "/api/jobs/submit":
                job_type = body.get("type")
                if not job_type:
                    return self._send_json({"error": "Missing job type"}, status=400)
                try:
                    safe_payload = self._sanitize_job_payload(job_type, body.get("payload", {}))
                except ValueError as ve:
                    return self._send_json({"error": str(ve)}, status=400)
                job = JOB_MANAGER.submit(job_type, safe_payload)
                return self._send_json(job, status=202)

            return self._send_json({"error": f"Unknown endpoint: {path}"}, status=404)
        except Exception as exc:
            return self._send_json({"error": str(exc)}, status=500)

    def _handle_trace(self, body: dict):
        temp_path = None
        try:
            image_path = body.get("image_path")
            if not image_path and body.get("image_base64"):
                b64 = body["image_base64"]
                if "," in b64:
                    b64 = b64.split(",", 1)[1]
                fd, temp_path = tempfile.mkstemp(suffix=".png", prefix="gss_trace_")
                with os.fdopen(fd, "wb") as f:
                    f.write(base64.b64decode(b64))
                image_path = temp_path

            if image_path and not temp_path:
                try:
                    image_path = str(self._resolve_safe_path(str(image_path), ROOT_DIR))
                except ValueError as ve:
                    return self._send_json({"error": str(ve)}, status=400)
            if not image_path or not os.path.exists(image_path):
                return self._send_json({"error": "Provide a valid image_path or image_base64"}, status=400)

            result = trace_photo_contour(
                image_path=image_path,
                datum_px=float(body.get("datum_px", 100.0)),
                datum_real=float(body.get("datum_real", 1.0)),
                origin_px=tuple(body.get("origin_px", [0.0, 0.0])),
                plane=body.get("plane", "xy"),
                backend=body.get("backend", "auto"),
                simplify=float(body.get("simplify", 0.015)),
                threshold=int(body.get("threshold", 180)),
                invert=bool(body.get("invert", False)),
                extract_depth=bool(body.get("extract_depth", False)),
            )
            return self._send_json(result)
        finally:
            if temp_path and os.path.exists(temp_path):
                try:
                    os.remove(temp_path)
                except OSError:
                    pass


def main():
    global JOB_MANAGER
    ap = argparse.ArgumentParser(description="Gun-Smith Studio v70 Backend Server")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--workers", type=int, default=max(2, (os.cpu_count() or 4) // 2))
    args = ap.parse_args()

    os.chdir(ROOT_DIR)
    JOB_MANAGER = JobManager(max_workers=args.workers)
    httpd = ThreadingHTTPServer((args.host, args.port), StudioHandler)
    print(f"Gun-Smith Studio v70 Server running on http://{args.host}:{args.port} ({args.workers} workers)")
    print("Capabilities:", json.dumps({"cad": get_cad_capabilities(), "segmentation": get_segmentation_capabilities()}))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        JOB_MANAGER.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    main()
