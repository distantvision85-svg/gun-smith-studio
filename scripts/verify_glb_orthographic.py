#!/usr/bin/env python3
"""
Headless Orthographic .GLB Silhouette Verification Renderer
Reads articulated .glb files and renders XY (side) and XZ (top) projections
with per-node color coding and bore/datum axes for visual verification.
"""
import json
import os
import struct
import sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection


NODE_COLORS = {
    "Receiver": "#2b3a4a",
    "Bolt": "#b0b8c4",
    "Lever": "#c0392b",
    "Trigger": "#d4ac0d",
    "Hammer": "#27ae60",
}


def load_glb_nodes(glb_path: str):
    with open(glb_path, "rb") as f:
        data = f.read()
    jlen, _ = struct.unpack("<2I", data[12:20])
    gltf = json.loads(data[20:20 + jlen].decode("utf-8"))
    bin_off = 20 + jlen + 8
    bin_blob = data[bin_off:]

    bvs = gltf["bufferViews"]
    accs = gltf["accessors"]
    meshes = gltf["meshes"]

    def read_acc(acc_idx):
        acc = accs[acc_idx]
        bv = bvs[acc["bufferView"]]
        start = bv.get("byteOffset", 0)
        end = start + bv["byteLength"]
        raw = bin_blob[start:end]
        if acc["type"] == "VEC3":
            vals = struct.unpack(f"<{acc['count']*3}f", raw)
            return [(vals[i], vals[i+1], vals[i+2]) for i in range(0, len(vals), 3)]
        vals = struct.unpack(f"<{acc['count']}I", raw)
        return list(vals)

    out = []
    for node in gltf["nodes"]:
        if "mesh" not in node:
            continue
        tx, ty, tz = node.get("translation", [0.0, 0.0, 0.0])
        m = meshes[node["mesh"]]
        tris = []
        for prim in m["primitives"]:
            pos = read_acc(prim["attributes"]["POSITION"])
            idx = read_acc(prim["indices"])
            for k in range(0, len(idx), 3):
                p0 = pos[idx[k]]
                p1 = pos[idx[k+1]]
                p2 = pos[idx[k+2]]
                tris.append((
                    (p0[0]+tx, p0[1]+ty, p0[2]+tz),
                    (p1[0]+tx, p1[1]+ty, p1[2]+tz),
                    (p2[0]+tx, p2[1]+ty, p2[2]+tz),
                ))
        out.append((node["name"], tris))
    return out


def render_orthographic(glb_path: str, out_png: str, x_range=(-9.5, 4.0)):
    nodes = load_glb_nodes(glb_path)
    fig, (ax_xy, ax_xz) = plt.subplots(2, 1, figsize=(13, 8), gridspec_kw={"height_ratios": [1.5, 1.0]})

    for nname, tris in nodes:
        col = NODE_COLORS.get(nname, "#555555")
        xy_polys = [[(t[0][0], t[0][1]), (t[1][0], t[1][1]), (t[2][0], t[2][1])] for t in tris]
        xz_polys = [[(t[0][0], t[0][2]), (t[1][0], t[1][2]), (t[2][0], t[2][2])] for t in tris]
        ax_xy.add_collection(PolyCollection(xy_polys, facecolors=col, edgecolors="#111111", linewidths=0.15, alpha=0.82, label=nname))
        ax_xz.add_collection(PolyCollection(xz_polys, facecolors=col, edgecolors="#111111", linewidths=0.15, alpha=0.82))

    # Bore centerline & datum lines
    ax_xy.axhline(0.0, color="#0077cc", linestyle="--", linewidth=0.9, label="Bore Y=0")
    ax_xy.axhline(-2.06, color="#8e5a2b", linestyle=":", linewidth=1.2, label="VL63 Stock Belly yBot~-2.06")
    ax_xy.axvline(0.0, color="#cc4400", linestyle="--", linewidth=0.9, label="Breech/Lug X=0")
    ax_xy.set_xlim(*x_range)
    ax_xy.set_ylim(-4.6, 1.4)
    ax_xy.set_aspect("equal")
    ax_xy.set_title(f"{os.path.basename(glb_path)} — Side View (XY) [Action Region]")
    ax_xy.grid(True, alpha=0.25)
    ax_xy.legend(loc="upper right", fontsize=8, ncol=3)

    ax_xz.axhline(0.0, color="#0077cc", linestyle="--", linewidth=0.9)
    ax_xz.axvline(0.0, color="#cc4400", linestyle="--", linewidth=0.9)
    ax_xz.set_xlim(*x_range)
    ax_xz.set_ylim(-1.4, 1.4)
    ax_xz.set_aspect("equal")
    ax_xz.set_title(f"{os.path.basename(glb_path)} — Top View (XZ)")
    ax_xz.grid(True, alpha=0.25)

    plt.tight_layout()
    plt.savefig(out_png, dpi=160)
    plt.close(fig)
    print(f"Rendered {out_png}")


if __name__ == "__main__":
    glb = sys.argv[1] if len(sys.argv) > 1 else "assets/glb/sako_vl63.glb"
    out = sys.argv[2] if len(sys.argv) > 2 else "../verify_sako_vl63.png"
    render_orthographic(glb, out)
