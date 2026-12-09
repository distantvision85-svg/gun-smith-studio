#!/usr/bin/env python3
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
def _mask(a):
    if a[:, :, 3].min() < 250: m = a[:, :, 3] > 128
    else:
        rgb = a[:, :, :3].astype(np.float32)
        bd = np.vstack([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
        m = np.linalg.norm(rgb - np.median(bd, axis=0), axis=2) > max(32.0, float(np.mean(np.std(bd, axis=0))) * 2.6 + 18.0)
    p = np.pad(m.astype(np.uint8), 1)
    nb = sum(p[dy:dy+m.shape[0], dx:dx+m.shape[1]] for dy in range(3) for dx in range(3))
    return (m & (nb >= 4)) | (nb >= 6)
def _sm(v):
    o = v.copy()
    for _ in range(2):
        nx = o.copy()
        for i in range(2, len(v) - 2):
            if abs(o[i+1] - 2*o[i] + o[i-1]) < 0.14: nx[i] = 0.25*o[i-1] + 0.5*o[i] + 0.25*o[i+1]
        o = nx
    return o
def extract(path, length_in=31.0, barrel_r=0.42, top_path=None, qa_out=None, n=128):
    im = Image.open(path).convert("RGBA"); m = _mask(np.array(im))
    _, xs = np.where(m); x0, x1 = int(xs.min()), int(xs.max()); L = max(1, x1 - x0)
    lh = np.ptp(np.where(m[:, x0:x0+max(1, L//5)])[0]) if np.any(m[:, x0:x0+max(1, L//5)]) else 0
    rh = np.ptp(np.where(m[:, x1-max(1, L//5):x1+1])[0]) if np.any(m[:, x1-max(1, L//5):x1+1]) else 0
    fl = bool(rh > lh * 1.15)
    if fl:
        im, m = im.transpose(Image.FLIP_LEFT_RIGHT), m[:, ::-1]
        _, xs = np.where(m); x0, x1 = int(xs.min()), int(xs.max()); L = max(1, x1 - x0)
    fx, fy = [], []
    for u in np.linspace(0.64, 0.90, 24):
        c = np.where(m[:, min(m.shape[1]-1, max(0, int(round(x0 + u*L))))])[0]
        if len(c): fx.append(x0 + u*L); fy.append(float(c.min()))
    sl = [(fy[j]-fy[i])/(fx[j]-fx[i]) for i in range(len(fx)) for j in range(i+1, len(fx)) if abs(fx[j]-fx[i]) > 8]
    deg = math.degrees(math.atan(float(np.median(sl)))) if sl else 0.0
    if 0.15 < abs(deg) < 12.0:
        im = im.rotate(deg, resample=Image.BICUBIC, expand=True, fillcolor=(245, 245, 245, 255))
        m = np.array(Image.fromarray(m.astype(np.uint8)*255).rotate(deg, resample=Image.NEAREST, expand=True, fillcolor=0)) > 128
        _, xs = np.where(m); x0, x1 = int(xs.min()), int(xs.max()); L = max(1, x1 - x0)
    us = np.linspace(0.0, 1.0, n); top, bot = np.zeros(n), np.zeros(n)
    for i, u in enumerate(us):
        c = np.where(m[:, min(m.shape[1]-1, max(0, int(round(x0 + u*L))))])[0]
        top[i], bot[i] = (c.min(), c.max()) if len(c) else (top[i-1], bot[i-1])
    f = (us >= 0.64) & (us <= 0.90); ry, ppi = float(np.median(top[f])), L / float(length_in)
    yt, yb = _sm(-(top - ry) / ppi - barrel_r), _sm(-(bot - ry) / ppi - barrel_r)
    zh = None
    if top_path and Path(top_path).exists():
        tm = _mask(np.array(Image.open(top_path).convert("RGBA")))
        _, txs = np.where(tm); tx0, tx1 = int(txs.min()), int(txs.max()); tL = max(1, tx1 - tx0); tppi = tL / float(length_in); zw = np.zeros(n)
        for i, u in enumerate(us):
            c = np.where(tm[:, min(tm.shape[1]-1, max(0, int(round(tx0 + u*tL))))])[0]
            zw[i] = (c.max() - c.min()) * 0.5 / tppi if len(c) else (zw[i-1] if i else 0.85)
        zh = _sm(zw)
    at = lambda u: int(round(u*(n-1))); rec = slice(at(0.50), at(0.62))
    p = {"dropComb": round(float(-np.max(yt[at(0.18):at(0.32)])), 2), "dropHeel": round(float(-yt[at(0.02)]), 2), "buttHeight": round(float(yt[at(0.02)] - yb[at(0.02)]), 2), "wristHeight": round(float(np.min(yt[at(0.34):at(0.44)] - yb[at(0.34):at(0.44)])), 2), "gripDepth": round(max(0.0, float(np.median(yb[rec]) - np.min(yb[at(0.34):at(0.48)]))), 2), "receiverStockDepth": round(float(np.median(yt[rec] - yb[rec])), 2), "forendDepth": round(float(np.median(yt[f] - yb[f])), 2)}
    st = [{"u": round(float(u), 4), "yTop": round(float(yt[i]), 3), "yBot": round(float(yb[i]), 3), **({"zHalf": round(float(zh[i]), 3)} if zh is not None else {})} for i, u in enumerate(us)]
    if qa_out:
        q = im.convert("RGB"); dr = ImageDraw.Draw(q); by = ry - barrel_r * ppi
        dr.line([(x0, by), (x1, by)], fill=(0, 220, 255), width=2)
        for i in range(n - 1):
            px0, px1 = x0 + us[i]*L, x0 + us[i+1]*L
            dr.line([(px0, by - yt[i]*ppi), (px1, by - yt[i+1]*ppi)], fill=(40, 230, 90), width=2)
            dr.line([(px0, by - yb[i]*ppi), (px1, by - yb[i+1]*ppi)], fill=(255, 145, 30), width=2)
        Path(qa_out).parent.mkdir(parents=True, exist_ok=True); q.save(qa_out)
    return {"datum": "bore_centerline_in", "bareStockValid": True, "stockLengthIn": length_in, "deskewDeg": round(deg, 2), "flipped": fl, "epistemic": {"xy": "measured_side_photo", "z": "measured_top_photo" if zh is not None else "inferred_preset"}, "params": p, "stations": st}
if __name__ == "__main__": print(json.dumps(extract(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 31.0), indent=2))
