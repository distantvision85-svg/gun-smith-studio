#!/usr/bin/env python3
"""
Gun-Smith Studio — Silhouette-First Articulated .GLB Library Generator
Compiles verified 2D/3D PART_CONTOURS (outer_contour + holes[] + top_contour Z-taper,
lathe_profile, tube_path) and footprint-calibrated mechanical assemblies directly into
multi-node glTF 2.0 binary (.glb) files aligned to the recoil-lug datum
(X=0 breech/lug, +X muzzle, Y=0 bore centerline, Z=0 symmetry plane).

Nodes per .glb:
  - Receiver (barrel, receiver, tang, lug, bottom metal, trigger guard, internal racks/gears)
  - Bolt     (bolt body, swept handle, knob, firing pin, connector links)
  - Lever    (lever-action finger lever, pivoted at hinge pin)
  - Trigger  (trigger blade, pivoted at sear pin)
  - Hammer   (external or internal forend hammer, pivoted at hammer pin)

Usage:
    python3 scripts/build_glb_library.py
"""

import json
import math
import os
import struct


# ---------------------------------------------------------------------------
# Low-level geometry primitives & 2D polygon-with-holes extruder
# ---------------------------------------------------------------------------

def build_cylinder_x(x0: float, x1: float, r0: float, r1: float, segs: int = 28):
    positions, normals, indices = [], [], []
    dx = x1 - x0
    dr = r0 - r1
    slope_len = math.hypot(dx, dr) or 1.0
    nx_slope = dr / slope_len
    nr_slope = dx / slope_len

    for x, r in [(x0, r0), (x1, r1)]:
        for s in range(segs + 1):
            a = (s / segs) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            positions.extend([x, ca * r, sa * r])
            normals.extend([nx_slope, ca * nr_slope, sa * nr_slope])

    stride = segs + 1
    for s in range(segs):
        a = s
        b = stride + s
        c = stride + s + 1
        d = s + 1
        indices.extend([a, b, d, b, c, d])
    return positions, normals, indices


def build_cylinder_x_offset(x0: float, x1: float, cy: float, cz: float, r0: float, r1: float, segs: int = 20):
    pos, norm, idx = build_cylinder_x(x0, x1, r0, r1, segs)
    for i in range(0, len(pos), 3):
        pos[i + 1] += cy
        pos[i + 2] += cz
    return pos, norm, idx


def build_cylinder_z(cx: float, cy: float, z0: float, z1: float, r: float, segs: int = 16):
    pos, norm, idx = build_cylinder_x(z0, z1, r, r, segs)
    # Rotate X-axis cylinder into Z-axis cylinder: (x, y, z) -> (y+cx, z+cy, x)
    out_p, out_n = [], []
    for i in range(0, len(pos), 3):
        out_p.extend([pos[i + 1] + cx, pos[i + 2] + cy, pos[i]])
        out_n.extend([norm[i + 1], norm[i + 2], norm[i]])
    return out_p, out_n, idx


def build_box(cx: float, cy: float, cz: float, sx: float, sy: float, sz: float):
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    faces = [
        ((1, 0, 0),  [(hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz), (hx, -hy, hz)]),
        ((-1, 0, 0), [(-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz), (-hx, -hy, -hz)]),
        ((0, 1, 0),  [(-hx, hy, -hz), (-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz)]),
        ((0, -1, 0), [(-hx, -hy, hz), (-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz)]),
        ((0, 0, 1),  [(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]),
        ((0, 0, -1), [(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)]),
    ]
    positions, normals, indices = [], [], []
    for n, quad in faces:
        base = len(positions) // 3
        for vx, vy, vz in quad:
            positions.extend([cx + vx, cy + vy, cz + vz])
            normals.extend(n)
        indices.extend([base, base + 1, base + 2, base, base + 2, base + 3])
    return positions, normals, indices


def build_sphere(cx: float, cy: float, cz: float, r: float, stacks: int = 8, slices: int = 12):
    positions, normals, indices = [], [], []
    for i in range(stacks + 1):
        phi = math.pi * (i / stacks)
        sp, cp = math.sin(phi), math.cos(phi)
        for j in range(slices + 1):
            theta = 2.0 * math.pi * (j / slices)
            st, ct = math.sin(theta), math.cos(theta)
            nx, ny, nz = sp * ct, cp, sp * st
            positions.extend([cx + r * nx, cy + r * ny, cz + r * nz])
            normals.extend([nx, ny, nz])
    stride = slices + 1
    for i in range(stacks):
        for j in range(slices):
            a = i * stride + j
            b = (i + 1) * stride + j
            c = b + 1
            d = a + 1
            indices.extend([a, b, d, b, c, d])
    return positions, normals, indices


def _poly_area(pts):
    a = 0.0
    n = len(pts)
    for i in range(n):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % n]
        a += x0 * y1 - x1 * y0
    return a * 0.5


def _ensure_ccw(pts):
    return list(pts) if _poly_area(pts) >= 0 else list(reversed(pts))


def _ensure_cw(pts):
    return list(pts) if _poly_area(pts) <= 0 else list(reversed(pts))


def _point_in_tri(px, py, ax, ay, bx, by, cx, cy):
    d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by)
    d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy)
    d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay)
    has_neg = (d1 < -1e-9) or (d2 < -1e-9) or (d3 < -1e-9)
    has_pos = (d1 > 1e-9) or (d2 > 1e-9) or (d3 > 1e-9)
    return not (has_neg and has_pos)


def _ear_clip(pts):
    """Triangulate a simple 2D CCW polygon into index triples."""
    n = len(pts)
    if n < 3:
        return []
    verts = list(range(n))
    tris = []
    guard = 0
    while len(verts) > 3 and guard < n * n * 2:
        guard += 1
        ear_found = False
        m = len(verts)
        for i in range(m):
            i0 = verts[(i - 1) % m]
            i1 = verts[i]
            i2 = verts[(i + 1) % m]
            ax, ay = pts[i0]
            bx, by = pts[i1]
            cx, cy = pts[i2]
            cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
            if cross <= 1e-9:
                continue
            inside = False
            for j in range(m):
                vj = verts[j]
                if vj in (i0, i1, i2):
                    continue
                if _point_in_tri(pts[vj][0], pts[vj][1], ax, ay, bx, by, cx, cy):
                    inside = True
                    break
            if not inside:
                tris.append((i0, i1, i2))
                verts.pop(i)
                ear_found = True
                break
        if not ear_found:
            break
    if len(verts) == 3:
        tris.append((verts[0], verts[1], verts[2]))
    return tris


def _bridge_hole(outer, hole):
    """Merge a CW hole polygon into a CCW outer polygon via a mutual-visibility bridge."""
    hx_max = max(range(len(hole)), key=lambda i: hole[i][0])
    hx, hy = hole[hx_max]
    best_dist = float("inf")
    best_oi = 0
    for oi, (ox, oy) in enumerate(outer):
        if ox >= hx - 1e-6:
            d = (ox - hx) ** 2 + (oy - hy) ** 2
            if d < best_dist:
                best_dist = d
                best_oi = oi
    merged = (
        outer[:best_oi + 1]
        + hole[hx_max:]
        + hole[:hx_max + 1]
        + [outer[best_oi]]
        + outer[best_oi + 1:]
    )
    return merged


def _sample_z_bounds(top_contour, vx, half_t):
    if not top_contour or len(top_contour) < 3:
        return -half_t, half_t
    hits = []
    n = len(top_contour)
    for i in range(n):
        x0, z0 = top_contour[i]
        x1, z1 = top_contour[(i + 1) % n]
        if (x0 <= vx < x1) or (x1 <= vx < x0):
            t = (vx - x0) / (x1 - x0)
            hits.append(z0 + t * (z1 - z0))
    if len(hits) >= 2:
        return min(hits), max(hits)
    return -half_t, half_t


def build_extrude_xy(outer_pts, holes_pts=None, thickness_z: float = 0.28, top_contour=None):
    """Extrude a 2D XY polygon (with optional holes and dual-plane top_contour Z-taper) along Z."""
    if not outer_pts or len(outer_pts) < 3:
        return [], [], []
    # Deduplicate consecutive identical points
    clean = []
    for p in outer_pts:
        if not clean or math.hypot(p[0] - clean[-1][0], p[1] - clean[-1][1]) > 1e-5:
            clean.append((float(p[0]), float(p[1])))
    if len(clean) >= 2 and math.hypot(clean[0][0] - clean[-1][0], clean[0][1] - clean[-1][1]) < 1e-5:
        clean.pop()
    if len(clean) < 3:
        return [], [], []

    outer = _ensure_ccw(clean)
    wall_loops = [list(outer)]

    if holes_pts:
        parsed_holes = []
        for h in holes_pts:
            if isinstance(h, dict) and h.get("type") == "circle" and "r" in h:
                cx, cy, r = float(h.get("x", 0.0)), float(h.get("y", 0.0)), float(h["r"])
                pts = [(cx + math.cos(2 * math.pi * k / 20) * r, cy + math.sin(2 * math.pi * k / 20) * r) for k in range(20)]
                parsed_holes.append(_ensure_cw(pts))
            elif isinstance(h, list) and len(h) >= 3:
                hc = []
                for p in h:
                    if not hc or math.hypot(p[0] - hc[-1][0], p[1] - hc[-1][1]) > 1e-5:
                        hc.append((float(p[0]), float(p[1])))
                if len(hc) >= 3:
                    parsed_holes.append(_ensure_cw(hc))
        for hl in parsed_holes:
            wall_loops.append(hl)
            outer = _bridge_hole(outer, hl)

    tris = _ear_clip(outer)
    if not tris:
        return [], [], []

    hz = max(0.01, thickness_z * 0.5)
    positions, normals, indices = [], [], []

    def z_at(vx, side):
        z0, z1 = _sample_z_bounds(top_contour, vx, hz)
        return z1 if side > 0 else z0

    # Front cap (+Z)
    f_base = len(positions) // 3
    for vx, vy in outer:
        positions.extend([vx, vy, z_at(vx, 1)])
        normals.extend([0.0, 0.0, 1.0])
    for a, b, c in tris:
        indices.extend([f_base + a, f_base + b, f_base + c])

    # Back cap (-Z)
    b_base = len(positions) // 3
    for vx, vy in outer:
        positions.extend([vx, vy, z_at(vx, -1)])
        normals.extend([0.0, 0.0, -1.0])
    for a, b, c in tris:
        indices.extend([b_base + a, b_base + c, b_base + b])

    # Side walls for outer & hole loops
    for loop in wall_loops:
        m = len(loop)
        for i in range(m):
            x0, y0 = loop[i]
            x1, y1 = loop[(i + 1) % m]
            dx, dy = x1 - x0, y1 - y0
            ln = math.hypot(dx, dy)
            if ln < 1e-5:
                continue
            nx, ny = dy / ln, -dx / ln
            wb = len(positions) // 3
            z0f, z0b = z_at(x0, 1), z_at(x0, -1)
            z1f, z1b = z_at(x1, 1), z_at(x1, -1)
            for px, py, pz in [(x0, y0, z0b), (x1, y1, z1b), (x1, y1, z1f), (x0, y0, z0f)]:
                positions.extend([px, py, pz])
                normals.extend([nx, ny, 0.0])
            indices.extend([wb, wb + 1, wb + 2, wb, wb + 2, wb + 3])

    return positions, normals, indices


def build_lathe_x(profile_xr, segs: int = 20):
    if not profile_xr or len(profile_xr) < 2:
        return [], [], []
    parts = []
    for i in range(len(profile_xr) - 1):
        x0, r0 = float(profile_xr[i][0]), max(0.005, float(profile_xr[i][1]))
        x1, r1 = float(profile_xr[i + 1][0]), max(0.005, float(profile_xr[i + 1][1]))
        if abs(x1 - x0) < 1e-5:
            continue
        parts.append(build_cylinder_x(x0, x1, r0, r1, segs))
    return merge_parts(parts)


def build_loop_xy(pts_xy, half_z: float, thick: float):
    """Build a closed or open ribbon loop in the XY plane extruded across [-half_z, +half_z]."""
    parts = []
    for i in range(len(pts_xy) - 1):
        x0, y0 = pts_xy[i]
        x1, y1 = pts_xy[i + 1]
        dx, dy = x1 - x0, y1 - y0
        seg_len = math.hypot(dx, dy)
        if seg_len < 1e-4:
            continue
        ang = math.atan2(dy, dx)
        ca, sa = math.cos(ang), math.sin(ang)
        cx, cy = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        p, n, idx = build_box(0.0, 0.0, 0.0, seg_len + thick * 0.4, thick, half_z * 2.0)
        for k in range(0, len(p), 3):
            px, py = p[k], p[k + 1]
            p[k] = cx + px * ca - py * sa
            p[k + 1] = cy + px * sa + py * ca
            nx, ny = n[k], n[k + 1]
            n[k] = nx * ca - ny * sa
            n[k + 1] = nx * sa + ny * ca
        parts.append((p, n, idx))
    return merge_parts(parts)


def merge_parts(parts):
    pos, norm, idx = [], [], []
    for p, n, i in parts:
        if not p or not i:
            continue
        base = len(pos) // 3
        pos.extend(p)
        norm.extend(n)
        idx.extend(v + base for v in i)
    return pos, norm, idx


def translate_mesh(mesh, dx: float, dy: float, dz: float):
    pos, norm, idx = mesh
    if not pos:
        return pos, norm, idx
    shifted = list(pos)
    for i in range(0, len(shifted), 3):
        shifted[i] += dx
        shifted[i + 1] += dy
        shifted[i + 2] += dz
    return shifted, norm, idx


def rotate_z_mesh(mesh, ang_rad: float):
    pos, norm, idx = mesh
    if not pos or abs(ang_rad) < 1e-6:
        return pos, norm, idx
    ca, sa = math.cos(ang_rad), math.sin(ang_rad)
    rp, rn = list(pos), list(norm)
    for i in range(0, len(rp), 3):
        x, y = rp[i], rp[i + 1]
        rp[i] = x * ca - y * sa
        rp[i + 1] = x * sa + y * ca
        nx, ny = rn[i], rn[i + 1]
        rn[i] = nx * ca - ny * sa
        rn[i + 1] = nx * sa + ny * ca
    return rp, rn, idx


def build_half_moon_gear(cx: float, cy: float, cz: float, pitch_r: float, tooth_h: float, teeth: int, thickness: float):
    pts = []
    steps = teeth * 4
    for i in range(steps + 1):
        a = (i / steps) * math.pi
        mod = i % 4
        r = (pitch_r + tooth_h) if (mod in (1, 2)) else (pitch_r - tooth_h * 0.55)
        pts.append((math.cos(a) * r, math.sin(a) * r))
    pts.append((-pitch_r * 0.35, -0.06))
    pts.append((pitch_r * 0.35, -0.06))
    m = build_extrude_xy(pts, None, thickness)
    return translate_mesh(m, cx, cy, cz)


def compile_contour_component(comp: dict, y_anchor_override=None):
    p_type = comp.get("type", "extrude")
    mesh = ([], [], [])
    if p_type == "lathe" and comp.get("lathe_profile"):
        mesh = build_lathe_x(comp["lathe_profile"], 20)
    elif p_type == "tube" and comp.get("tube_path"):
        pts = [(p[0], p[1]) for p in comp["tube_path"]]
        r = float(comp.get("tube_radius") or 0.04)
        mesh = build_loop_xy(pts, r, r * 2.0)
    elif comp.get("outer_contour"):
        mesh = build_extrude_xy(
            comp["outer_contour"],
            comp.get("holes"),
            float(comp.get("thickness_z") or 0.28),
            comp.get("top_contour"),
        )
    if not mesh[0]:
        return mesh
    piv = comp.get("pivot")
    if isinstance(piv, list) and len(piv) == 2:
        px = float(piv[0])
        py = float(y_anchor_override) if y_anchor_override is not None else float(piv[1])
        mesh = translate_mesh(mesh, px, py, 0.0)
    return mesh


def write_glb_articulated(out_path: str, root_name: str, nodes_spec):
    """
    Write an articulated glTF 2.0 binary (.glb) with a Root node and named pivot-centered child nodes.
    nodes_spec: list of (node_name, (tx, ty, tz), steel_mesh, bolt_mesh)
    Materials:
      0 = BluedSteel
      1 = PolishedBoltSteel
    """
    def pad4(b: bytes) -> bytes:
        rem = len(b) % 4
        return b + (b"\x00" * (4 - rem) if rem else b"")

    chunks = []
    buffer_views = []
    accessors = []
    meshes = []
    nodes = [{"name": root_name, "children": []}]
    byte_offset = 0

    for node_name, translation, steel_mesh, bolt_mesh in nodes_spec:
        primitives = []
        for mat_idx, (pos, norm, idx) in enumerate([steel_mesh, bolt_mesh]):
            if not pos or not idx:
                continue
            pos_raw = struct.pack(f"<{len(pos)}f", *pos)
            norm_raw = struct.pack(f"<{len(norm)}f", *norm)
            idx_raw = struct.pack(f"<{len(idx)}I", *idx)

            pos_b = pad4(pos_raw)
            norm_b = pad4(norm_raw)
            idx_b = pad4(idx_raw)

            xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
            bv_pos = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": byte_offset, "byteLength": len(pos_raw), "target": 34962})
            byte_offset += len(pos_b)

            bv_norm = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": byte_offset, "byteLength": len(norm_raw), "target": 34962})
            byte_offset += len(norm_b)

            bv_idx = len(buffer_views)
            buffer_views.append({"buffer": 0, "byteOffset": byte_offset, "byteLength": len(idx_raw), "target": 34963})
            byte_offset += len(idx_b)

            acc_pos = len(accessors)
            accessors.append({
                "bufferView": bv_pos, "componentType": 5126, "count": len(pos) // 3, "type": "VEC3",
                "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)],
            })
            acc_norm = len(accessors)
            accessors.append({"bufferView": bv_norm, "componentType": 5126, "count": len(norm) // 3, "type": "VEC3"})
            acc_idx = len(accessors)
            accessors.append({"bufferView": bv_idx, "componentType": 5125, "count": len(idx), "type": "SCALAR"})

            primitives.append({
                "attributes": {"POSITION": acc_pos, "NORMAL": acc_norm},
                "indices": acc_idx,
                "material": mat_idx,
            })
            chunks.extend([pos_b, norm_b, idx_b])

        if not primitives:
            continue

        mesh_idx = len(meshes)
        meshes.append({"name": node_name, "primitives": primitives})
        node_idx = len(nodes)
        node_obj = {"name": node_name, "mesh": mesh_idx}
        tx, ty, tz = translation
        if abs(tx) > 1e-6 or abs(ty) > 1e-6 or abs(tz) > 1e-6:
            node_obj["translation"] = [round(tx, 5), round(ty, 5), round(tz, 5)]
        nodes.append(node_obj)
        nodes[0]["children"].append(node_idx)

    bin_blob = b"".join(chunks)
    gltf = {
        "asset": {"version": "2.0", "generator": "Gun-Smith Studio Silhouette-First CAD Builder v4"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [
            {
                "name": "BluedSteel",
                "pbrMetallicRoughness": {
                    "baseColorFactor": [0.11, 0.14, 0.19, 1.0],
                    "metallicFactor": 0.90,
                    "roughnessFactor": 0.24,
                },
            },
            {
                "name": "PolishedBoltSteel",
                "pbrMetallicRoughness": {
                    "baseColorFactor": [0.76, 0.79, 0.84, 1.0],
                    "metallicFactor": 0.95,
                    "roughnessFactor": 0.14,
                },
            },
        ],
        "buffers": [{"byteLength": len(bin_blob)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    header = struct.pack("<3I", 0x46546C67, 2, total_len)
    json_hdr = struct.pack("<2I", len(json_bytes), 0x4E4F534A)
    bin_hdr = struct.pack("<2I", len(bin_blob), 0x004E4942)

    with open(out_path, "wb") as f:
        f.write(header + json_hdr + json_bytes + bin_hdr + bin_blob)


def build_footprint_nodes(fp_id: str, fp: dict, fp_contours: list, primary_model: dict = None):
    pm = primary_model or {}
    family = pm.get("actionFamily") or fp.get("actionFamily", "turn_bolt")
    screws = fp.get("actionScrews", {})
    lug = fp.get("recoilLug", {})
    inlet = fp.get("lowerInlet", {})
    bbl = fp.get("barrelChannel", {})

    breech_od = float(pm.get("breechOD") or bbl.get("pointA_breechOD_in") or 1.20)
    mid_od = float(pm.get("midBarrelOD") or bbl.get("pointB_9inOD_in") or 0.72)
    muz_od = float(pm.get("muzzleOD") or mid_od * 0.86)
    breech_r = max(0.38, min(0.85, breech_od * 0.5))
    mid_r = max(0.26, min(breech_r * 0.95, mid_od * 0.5))
    muz_r = max(0.24, min(mid_r * 0.98, muz_od * 0.5))

    rear_x = float(screws.get("rearX_in") or -5.75)
    rec_len = float(pm.get("receiverLength") or max(5.8, min(9.6, abs(rear_x) + 1.55)))
    rec_w_spec = float(pm.get("receiverWidth") or (breech_od * 1.08))
    rec_r = max(breech_r * 1.03, min(0.76, rec_w_spec * 0.5))

    lug_d = max(0.20, min(0.85, float(lug.get("depthBelowReceiver_in") or 0.55)))
    lug_w = max(0.75, min(1.50, float(lug.get("width_in") or rec_w_spec * 0.92)))
    lug_t = max(0.16, min(0.45, float(lug.get("thickness_in") or 0.25)))

    mag_x0 = float(inlet.get("magWellStartX_in") or -3.1)
    mag_x1 = float(inlet.get("magWellEndX_in") or 0.2)
    mag_w = max(0.55, min(1.20, float(inlet.get("magWellWidth_in") or 0.86)))
    mag_len = max(1.6, abs(mag_x1 - mag_x0))
    mag_cx = (mag_x0 + mag_x1) * 0.5

    if pm.get("barrelLength"):
        bbl_len = float(pm["barrelLength"])
    elif family == "rimfire":
        bbl_len = 18.5
    elif family == "lever":
        bbl_len = 20.0
    elif family == "ag42b":
        bbl_len = 21.0
    else:
        bbl_len = 22.0

    receiver_steel = [
        build_cylinder_x(0.0, 2.8, breech_r, breech_r * 0.86, 28),
        build_cylinder_x(2.8, 9.0, breech_r * 0.86, mid_r, 28),
        build_cylinder_x(9.0, bbl_len, mid_r, muz_r, 24),
        build_cylinder_x(bbl_len, bbl_len + 0.08, muz_r, muz_r * 0.82, 24),
    ]
    nodes_spec = []

    if fp_id == "SAKO_VL63":
        # Diagram-exact Sako VL63 Finnwolf assembly:
        # #200 slab receiver (flush to X=0.0 barrel breech) + #207 sloped rear tang + Sako dovetail blocks
        receiver_steel.extend([
            build_box(-2.45, 0.01, 0.0, 4.90, 1.18, 1.10),
            build_box(-5.65, -0.10, 0.0, 1.55, 0.72, 0.92),
            build_box(-1.65, 0.64, 0.0, 1.15, 0.14, 0.56),
            build_box(-4.25, 0.64, 0.0, 1.15, 0.14, 0.56),
            # #670 Flush box magazine + floorplate + #214/#213 forward magazine catch
            build_box(-2.95, -1.34, 0.0, 3.05, 1.42, 0.82),
            build_box(-2.95, -2.06, 0.0, 3.16, 0.12, 0.88),
            build_box(-1.18, -1.16, 0.0, 0.52, 0.48, 0.44),
            build_box(-0.88, -1.24, 0.0, 0.18, 0.42, 0.24),
            # #653 Recoil lug nut
            build_cylinder_z(0.0, -0.58, -0.62, 0.62, 0.22, 16),
        ])
        # #411 Circular trigger guard moved to BottomMetal node (y=0 anchored dynamically to stock belly yBot)

        # #210 Sculpted open-frame magazine rear stop cradle
        cradle_pts = [(-0.55, -0.22), (0.68, -0.22), (0.82, 0.32), (0.45, 0.42), (-0.45, 0.22)]
        receiver_steel.append(translate_mesh(build_extrude_xy(cradle_pts, None, 0.74), -4.35, -1.25, 0.0))

        # #401/#402 Twin L-shaped 8-tooth racks + 3-pin vertical front legs
        receiver_bolt_accent = []
        for z_rack in (-0.24, 0.24):
            receiver_steel.append(build_box(-3.35, -0.34, z_rack, 2.55, 0.20, 0.11))
            receiver_steel.append(build_box(-2.22, -0.76, z_rack, 0.32, 0.92, 0.11))
            for rt in range(8):
                receiver_bolt_accent.append(build_box(-2.45 - rt * 0.28, -0.47, z_rack, 0.14, 0.14, 0.10))
        # #419 Twin 180° half-moon sector gears + transverse axle bosses
        for z_side in (-0.42, 0.42):
            receiver_bolt_accent.append(build_half_moon_gear(-4.65, -0.92, z_side, 0.46, 0.065, 12, 0.11))
            receiver_steel.append(build_cylinder_z(-4.65, -0.92, z_side * 0.72 - 0.14, z_side * 0.72 + 0.14, 0.11, 12))

        nodes_spec.append(("Receiver", (0.0, 0.0, 0.0), merge_parts(receiver_steel), merge_parts(receiver_bolt_accent)))

        # Bolt node: #300 3-lug bolt + #302 firing pin + #303/#304 angled connector links
        bolt_piv = (-2.85, 0.06, 0.0)
        bolt_parts = [
            build_cylinder_x(-4.65, -0.35, 0.36, 0.36, 18),
            build_cylinder_x(-6.75, -4.90, 0.10, 0.07, 12),
        ]
        for z_link in (-0.24, 0.24):
            lnk = rotate_z_mesh(build_box(0.0, 0.0, z_link, 0.22, 1.12, 0.08), 0.34)
            bolt_parts.append(translate_mesh(lnk, -5.12, -0.50, 0.0))
        nodes_spec.append(("Bolt", bolt_piv, ([], [], []), translate_mesh(merge_parts(bolt_parts), -bolt_piv[0], -bolt_piv[1], 0.0)))

        # BottomMetal node: #411 circular trigger guard (y=0 sits flush on live stock belly yBot)
        tg_outer = [
            (-0.61, 0.08), (0.42, 0.08), (0.96, 0.22), (0.92, 0.02),
            (0.72, -0.25), (0.56, -0.62), (0.42, -0.88), (0.24, -1.04),
            (-0.04, -1.06), (-0.30, -1.02), (-0.48, -0.92), (-0.61, -0.78),
            (-0.61, -0.35),
        ]
        tg_mesh = build_extrude_xy(tg_outer, [{"type": "circle", "x": -0.02, "y": -0.46, "r": 0.40}], 0.34)
        nodes_spec.append(("BottomMetal", (-5.65, -2.06, 0.0), tg_mesh, ([], [], [])))

        # Lever node: #413 wrist-hugging teardrop finger lever (recalibrated to hug VL63 pistol grip)
        lev_piv = (-6.26, -2.08, 0.0)
        lev_outer = [
            (0.0, 0.08), (-0.52, -0.06), (-1.08, -0.44), (-1.56, -0.96),
            (-1.62, -1.36), (-1.30, -1.44), (-0.86, -1.14), (-0.42, -0.72), (0.0, -0.48),
        ]
        lev_hole = [
            (-0.18, -0.08), (-0.55, -0.22), (-1.04, -0.54), (-1.40, -0.98),
            (-1.40, -1.22), (-1.18, -1.24), (-0.80, -0.96), (-0.42, -0.60), (-0.18, -0.38),
        ]
        lev_mesh = build_extrude_xy(lev_outer, [lev_hole], 0.24)
        nodes_spec.append(("Lever", lev_piv, lev_mesh, ([], [], [])))

        # Trigger node: #521 forward-curving sporting trigger blade (concave pull face on +X muzzle side)
        trig_piv = (-5.60, -2.04, 0.0)
        trig_pts = [(-0.08, 0.0), (0.08, 0.0), (0.02, -0.32), (0.12, -0.60), (0.20, -0.72), (0.06, -0.76), (-0.08, -0.58), (-0.12, -0.28)]
        trig_mesh = build_extrude_xy(trig_pts, None, 0.10)
        nodes_spec.append(("Trigger", trig_piv, ([], [], []), trig_mesh))

        # Hammer node: #511 boomerang internal forend hammer
        ham_piv = (-0.95, -1.12, 0.0)
        ham_pts = [(-0.14, -0.38), (0.12, -0.38), (0.24, -0.05), (0.34, 0.28), (0.18, 0.44), (0.02, 0.24), (-0.04, -0.05)]
        ham_mesh = build_extrude_xy(ham_pts, None, 0.20)
        nodes_spec.append(("Hammer", ham_piv, ([], [], []), ham_mesh))

    elif family == "lever":
        rec_h = rec_r * 2.15
        rec_w = rec_r * 1.48
        receiver_steel.append(build_box(-rec_len * 0.45, -rec_r * 0.15, 0.0, rec_len * 0.9, rec_h, rec_w))
        receiver_steel.append(build_box(-rec_len * 0.98, rec_r * 0.18, 0.0, 1.4, 0.28, rec_w * 0.72))
        if "94" in fp_id or "336" in fp_id or "HENRY" in fp_id or "1892" in fp_id or "1873" in fp_id:
            receiver_steel.append(build_cylinder_x_offset(0.0, bbl_len - 1.2, -(breech_r + 0.30), 0.0, 0.26, 0.26, 16))
        else:
            receiver_steel.append(build_box(mag_cx, -rec_r * 1.15, 0.0, mag_len, 1.25, mag_w))
        nodes_spec.append(("Receiver", (0.0, 0.0, 0.0), merge_parts(receiver_steel), ([], [], [])))

        bolt_piv = (-rec_len * 0.45, 0.08, 0.0)
        bolt_raw = build_cylinder_x_offset(-rec_len * 0.72, -0.35, 0.08, 0.0, rec_r * 0.48, rec_r * 0.48, 16)
        nodes_spec.append(("Bolt", bolt_piv, ([], [], []), translate_mesh(bolt_raw, -bolt_piv[0], -bolt_piv[1], 0.0)))

        lx = -rec_len * 0.65
        lev_piv = (lx + 0.9, -1.85, 0.0)
        lev_raw = build_loop_xy([
            (0.0, 0.06), (-0.35, -0.82),
            (-2.45, -1.05), (-2.85, -0.25), (-1.50, 0.04), (0.0, 0.06),
        ], 0.16, 0.20)
        nodes_spec.append(("Lever", lev_piv, lev_raw, ([], [], [])))

        trig_piv = (lx + 0.15, -1.85, 0.0)
        trig_raw = build_box(0.0, -0.34, 0.0, 0.18, 0.62, 0.14)
        nodes_spec.append(("Trigger", trig_piv, ([], [], []), trig_raw))

        ham_piv = (-rec_len * 0.88, rec_r * 0.55, 0.0)
        ham_raw = build_box(0.0, 0.40, 0.0, 0.55, 0.75, 0.22)
        nodes_spec.append(("Hammer", ham_piv, ham_raw, ([], [], [])))

    elif family == "rimfire":
        tg_x = rear_x + 1.15
        receiver_steel.extend([
            build_cylinder_x(-rec_len, 0.0, rec_r, rec_r, 24),
            build_box(-rec_len * 0.5, rec_r * 0.98, 0.0, rec_len * 0.78, 0.16, 0.46),
            build_box(0.0, -lug_d * 0.45, 0.0, lug_t, lug_d + rec_r * 0.8, lug_w * 0.85),
            build_box(mag_cx, -1.05, 0.0, mag_len * 0.85, 1.35, mag_w * 0.85),
        ])
        nodes_spec.append(("Receiver", (0.0, 0.0, 0.0), merge_parts(receiver_steel), ([], [], [])))

        bm_piv = (tg_x, -1.78, 0.0)
        bm_raw = merge_parts([
            build_box(0.0, 0.04, 0.0, 2.35, 0.14, 0.68),
            build_loop_xy([(0.85, 0.02), (0.65, -0.88), (-0.75, -0.88), (-0.95, 0.02)], 0.15, 0.16),
        ])
        nodes_spec.append(("BottomMetal", bm_piv, bm_raw, ([], [], [])))

        bolt_piv = (-rec_len * 0.55, 0.0, 0.0)
        bolt_raw = merge_parts([
            build_cylinder_x(-rec_len * 0.85, -0.25, rec_r * 0.55, rec_r * 0.55, 16),
            build_box(-rec_len * 0.55, 0.05, rec_r * 1.05, 0.24, 0.18, 1.05),
            build_sphere(-rec_len * 0.55, -0.05, rec_r * 1.62, 0.24, 8, 12),
        ])
        nodes_spec.append(("Bolt", bolt_piv, ([], [], []), translate_mesh(bolt_raw, -bolt_piv[0], -bolt_piv[1], 0.0)))

        trig_piv = (tg_x, -1.78, 0.0)
        trig_raw = build_box(0.0, -0.34, 0.0, 0.18, 0.62, 0.12)
        nodes_spec.append(("Trigger", trig_piv, ([], [], []), trig_raw))

    elif family == "ag42b":
        tg_x = rear_x + 1.35
        receiver_steel.extend([
            build_box(-rec_len * 0.5, 0.0, 0.0, rec_len, rec_r * 2.1, rec_r * 1.95),
            build_box(-rec_len * 0.5, rec_r * 1.12, 0.0, rec_len * 0.85, 0.24, 0.82),
            build_box(9.2, 0.35, 0.0, 1.1, 1.15, 0.85),
            build_box(mag_cx, -1.35, 0.0, mag_len, 1.95, mag_w),
        ])
        nodes_spec.append(("Receiver", (0.0, 0.0, 0.0), merge_parts(receiver_steel), ([], [], [])))

        bm_piv = (tg_x, -1.88, 0.0)
        bm_raw = merge_parts([
            build_box(0.0, 0.04, 0.0, 2.65, 0.16, 0.78),
            build_loop_xy([(0.95, 0.02), (0.75, -0.94), (-0.85, -0.94), (-1.05, 0.02)], 0.16, 0.18),
        ])
        nodes_spec.append(("BottomMetal", bm_piv, bm_raw, ([], [], [])))

        bolt_piv = (-rec_len * 0.55, 0.0, 0.0)
        bolt_raw = merge_parts([
            build_cylinder_x(-rec_len * 0.78, -0.4, rec_r * 0.58, rec_r * 0.58, 16),
            build_box(-rec_len * 0.35, 0.12, rec_r * 1.18, 0.28, 0.20, 0.95),
        ])
        nodes_spec.append(("Bolt", bolt_piv, ([], [], []), translate_mesh(bolt_raw, -bolt_piv[0], -bolt_piv[1], 0.0)))

        trig_piv = (tg_x, -1.88, 0.0)
        if fp_id == "STEYR_M95":
            # Authentic #507990 Z-Trigger: forward-facing concave bow
            z_pts = [(-0.10, 0.04), (0.16, 0.04), (0.06, -0.26), (0.18, -0.56), (0.26, -0.70), (0.10, -0.74), (-0.06, -0.54), (-0.12, -0.24)]
            trig_raw = build_extrude_xy(z_pts, None, 0.12)
        else:
            sp_pts = [(-0.08, 0.0), (0.08, 0.0), (0.02, -0.30), (0.12, -0.56), (0.18, -0.68), (0.06, -0.72), (-0.08, -0.54), (-0.10, -0.26)]
            trig_raw = build_extrude_xy(sp_pts, None, 0.12)
        nodes_spec.append(("Trigger", trig_piv, ([], [], []), trig_raw))

    elif fp_id == "STEYR_M95":
        # Authentic Steyr-Mannlicher M95M Straight-Pull assembly (open-top split bridge + right bolt-handle slot)
        tg_x = rear_x + 1.10
        receiver_steel.extend([
            build_cylinder_x(-1.60, 0.0, rec_r, rec_r, 28),          # 32mm front receiver ring
            build_box(-3.90, -0.08, -0.45, 4.70, 0.96, 0.22),         # Left receiver wall
            build_box(-3.90, -0.18, 0.45, 4.70, 0.72, 0.22),          # Right receiver wall (lowers for bolt-handle track)
            build_box(-4.95, 0.34, -0.34, 1.05, 0.36, 0.24),          # Split rear bridge left rail
            build_box(-4.95, 0.14, 0.34, 1.05, 0.22, 0.22),           # Split rear bridge right rail (below handle)
            build_box(-6.90, -0.18, 0.0, 1.75, 0.28, 0.62),           # Rear tang
            build_box(0.0, -lug_d * 0.5, 0.0, lug_t, lug_d + rec_r, lug_w),
            build_box(mag_cx, -1.05, 0.0, mag_len, 1.65, mag_w),
        ])
        nodes_spec.append(("Receiver", (0.0, 0.0, 0.0), merge_parts(receiver_steel), ([], [], [])))

        bm_piv = (tg_x, -1.88, 0.0)
        bm_raw = merge_parts([
            build_box(mag_cx - tg_x, 0.05, 0.0, mag_len + 1.1, 0.16, mag_w + 0.18),
            build_box(0.0, 0.05, 0.0, 2.65, 0.16, 0.72),
            build_loop_xy([(1.0, 0.02), (0.8, -0.96), (-0.8, -0.96), (-1.0, 0.02)], 0.18, 0.18),
        ])
        nodes_spec.append(("BottomMetal", bm_piv, bm_raw, ([], [], [])))

        # Straight-pull bolt: handle positioned BEHIND split rear bridge (-5.85") so straight -X pull never clips
        bolt_piv = (-3.25, 0.0, 0.0)
        bolt_raw = merge_parts([
            build_cylinder_x(-6.20, -0.35, rec_r * 0.56, rec_r * 0.56, 20),
            build_box(-3.80, rec_r * 0.54, 0.0, 4.20, 0.14, 0.24),    # Top guide rib
            build_box(-5.85, -0.02, rec_r * 1.18, 0.26, 0.20, 1.26),  # Straight 90-deg bolt handle
            build_sphere(-5.85, -0.04, rec_r * 1.88, 0.28, 8, 12),    # Bolt knob
        ])
        nodes_spec.append(("Bolt", bolt_piv, ([], [], []), translate_mesh(bolt_raw, -bolt_piv[0], -bolt_piv[1], 0.0)))

        trig_piv = (tg_x, -1.88, 0.0)
        z_pts = [(-0.10, 0.04), (0.16, 0.04), (0.06, -0.26), (0.18, -0.56), (0.26, -0.70), (0.10, -0.74), (-0.06, -0.54), (-0.12, -0.24)]
        trig_raw = build_extrude_xy(z_pts, None, 0.12)
        nodes_spec.append(("Trigger", trig_piv, ([], [], []), trig_raw))

    else:
        tg_x = rear_x + 1.10
        receiver_steel.extend([
            build_cylinder_x(-rec_len, 0.0, rec_r, rec_r, 28),
            build_box(-0.75, rec_r * 0.82, 0.0, 1.35, 0.42, rec_r * 1.55),
            build_box(-rec_len + 1.2, rec_r * 0.80, 0.0, 1.45, 0.42, rec_r * 1.50),
            build_box(-rec_len - 0.55, rec_r * 0.18, 0.0, 1.35, 0.32, rec_r * 0.95),
            build_box(0.0, -lug_d * 0.5, 0.0, lug_t, lug_d + rec_r, lug_w),
            build_box(mag_cx, -1.05, 0.0, mag_len, 1.65, mag_w),
        ])
        nodes_spec.append(("Receiver", (0.0, 0.0, 0.0), merge_parts(receiver_steel), ([], [], [])))

        bm_piv = (tg_x, -1.88, 0.0)
        bm_raw = merge_parts([
            build_box(mag_cx - tg_x, 0.05, 0.0, mag_len + 1.1, 0.16, mag_w + 0.18),
            build_box(0.0, 0.05, 0.0, 2.65, 0.16, 0.72),
            build_loop_xy([(1.0, 0.02), (0.8, -0.96), (-0.8, -0.96), (-1.0, 0.02)], 0.18, 0.18),
        ])
        nodes_spec.append(("BottomMetal", bm_piv, bm_raw, ([], [], [])))

        bolt_piv = (-rec_len * 0.65, 0.0, 0.0)
        bolt_raw = merge_parts([
            build_cylinder_x(-rec_len * 0.95, -0.35, rec_r * 0.58, rec_r * 0.58, 20),
            build_box(-rec_len * 0.72, 0.02, rec_r * 1.15, 0.26, 0.22, 1.32),
            build_sphere(-rec_len * 0.72, -0.14, rec_r * 1.88, 0.30, 8, 12),
        ])
        nodes_spec.append(("Bolt", bolt_piv, ([], [], []), translate_mesh(bolt_raw, -bolt_piv[0], -bolt_piv[1], 0.0)))

        trig_piv = (tg_x, -1.88, 0.0)
        trig_raw = build_box(0.0, -0.36, 0.0, 0.18, 0.68, 0.14)
        nodes_spec.append(("Trigger", trig_piv, ([], [], []), trig_raw))

    # Merge any verified PART_CONTOURS entries mapped to this footprint (for non-VL63 footprints;
    # VL63 already embeds its full diagram-exact contours above)
    if fp_contours and fp_id != "SAKO_VL63":
        extra_steel, extra_bolt = [], []
        for ck, comp in fp_contours:
            # Skip redundant lathe barrel/receiver duplicates if already built, keep #bottom_metal, #tang, #507990, etc.
            m = compile_contour_component(comp)
            if not m[0]:
                continue
            mat_name = comp.get("material", "blued_steel")
            if mat_name in ("bolt_steel", "stainless"):
                extra_bolt.append(m)
            else:
                extra_steel.append(m)
        if extra_steel or extra_bolt:
            r_name, r_piv, r_st, r_bt = nodes_spec[0]
            nodes_spec[0] = (
                r_name,
                r_piv,
                merge_parts([r_st] + extra_steel),
                merge_parts([r_bt] + extra_bolt),
            )

    return nodes_spec


def main():
    base_dir = os.path.dirname(__file__)
    fp_path = os.path.join(base_dir, "..", "data", "footprints.json")
    idx_path = os.path.join(base_dir, "..", "data", "index.json")
    pc_path = os.path.join(base_dir, "..", "data", "part_contours.json")
    out_dir = os.path.join(base_dir, "..", "assets", "glb")
    os.makedirs(out_dir, exist_ok=True)

    with open(fp_path, "r", encoding="utf-8") as f:
        fps = json.load(f).get("footprints", {})
    with open(idx_path, "r", encoding="utf-8") as f:
        models_raw = json.load(f).get("models", {})
    with open(pc_path, "r", encoding="utf-8") as f:
        comps = json.load(f).get("components", {})

    if isinstance(models_raw, list):
        model_to_fp = {m["id"]: m.get("footprintId") for m in models_raw if "id" in m}
        primary_by_fp = {}
        for m in models_raw:
            fid = m.get("footprintId")
            if fid and fid not in primary_by_fp:
                primary_by_fp[fid] = m
    else:
        model_to_fp = {mid: m.get("footprintId") for mid, m in models_raw.items()}
        primary_by_fp = {}
        for mid, m in models_raw.items():
            fid = m.get("footprintId")
            if fid and fid not in primary_by_fp:
                primary_by_fp[fid] = m

    contours_by_fp = {}
    for ck, c in comps.items():
        prefix = ck.split(":")[0]
        fp_match = model_to_fp.get(prefix)
        if fp_match:
            contours_by_fp.setdefault(fp_match, []).append((ck, c))

    total_bytes = 0
    count = 0
    for fp_id, fp_data in sorted(fps.items()):
        fname = f"{fp_id.lower()}.glb"
        out_path = os.path.join(out_dir, fname)
        nodes_spec = build_footprint_nodes(fp_id, fp_data, contours_by_fp.get(fp_id, []), primary_by_fp.get(fp_id))
        write_glb_articulated(out_path, fp_id, nodes_spec)
        total_bytes += os.path.getsize(out_path)
        count += 1

    steyr_src = os.path.join(out_dir, "steyr_m95.glb")
    steyr_alias = os.path.join(out_dir, "steyr_m95m.glb")
    if os.path.exists(steyr_src):
        with open(steyr_src, "rb") as s, open(steyr_alias, "wb") as d:
            d.write(s.read())
        total_bytes += os.path.getsize(steyr_alias)
        count += 1

    print(f"Generated {count} silhouette-first .glb files in {out_dir} ({total_bytes / (1024 * 1024):.2f} MB total)")


if __name__ == "__main__":
    main()
