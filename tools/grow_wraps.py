"""Coarse "real" fibre bodies for EVERY strand of a workbench block, one file per wrap, for loading on demand.

tools/block_grow.py grows fine bodies only inside the yellow audit box (bodies.json). This script grows the same kind of
body (each strand swept sideways within the sheet through bright papyrus voxels, then thickened a little across it) over the
whole block, meshes each body at a coarser step, and writes one file per wrap so the page fetches only what is asked for:

  blk/<block>/wraps/index.json      which wrap file holds which strand, and file sizes
  blk/<block>/wraps/w<N>.json       bodies of the strands on automatic wrap N (w0 = strands with no wrap)

Wraps come from blk/<block>/sheets.json (automatic, disputed strands included under their automatic wrap). The file format
is the bodies.json format (delta-deflate-1), so v3d.js decodes both the same way. A body is an ESTIMATE grown from the scan.

usage: python3 -I grow_wraps.py <block_dir> <ct_dir>
env:   MC_STEP (default 2: coarse), RIB_IN (10), RIB_ACROSS (1), BTHR (0.85 of the papyrus median)
"""
import base64, json, os, sys, zlib
import numpy as np
from scipy import ndimage as ndi
from skimage import measure

BLK, CT_DIR = sys.argv[1:3]
MC_STEP = int(os.environ.get("MC_STEP", "2"))
RIB_IN = int(os.environ.get("RIB_IN", "10")); RIB_ACROSS = int(os.environ.get("RIB_ACROSS", "1"))
D = json.load(open(os.path.join(BLK, "block.json"))); me = D["meta"]
SH = json.load(open(os.path.join(BLK, "sheets.json")))
wrap_of = {s["id"]: (s["wrap"] or 0) for s in SH["strands"]}
c0 = np.array(me["origin_xyz"], float)
tax, n_out, zax = (np.array(me["axes"][k], float) for k in ("t", "n_out", "z"))
TH, NOUT, NIN = me["half"], me["n_out"], me["n_in"]
ORG = np.array([-TH, -NIN, -TH], float)          # local (t, n, z) of grid index (0, 0, 0)
g_t = np.arange(-TH, TH + 1.0); g_n = np.arange(-NIN, NOUT + 1.0); g_z = np.arange(-TH, TH + 1.0)


def load_box(lo, hi):
    a = np.floor(lo).astype(int) - 2; b = np.ceil(hi).astype(int) + 3
    vol = np.zeros((b[2] - a[2], b[1] - a[1], b[0] - a[0]), np.uint8)
    for cz in range(a[2] // 128, (b[2] - 1) // 128 + 1):
        for cy in range(a[1] // 128, (b[1] - 1) // 128 + 1):
            for cx in range(a[0] // 128, (b[0] - 1) // 128 + 1):
                path = os.path.join(CT_DIR, f"0_{cz}_{cy}_{cx}.raw")
                if not os.path.exists(path) or os.path.getsize(path) != 2097152:
                    continue
                ch = np.fromfile(path, np.uint8).reshape(128, 128, 128)
                z0, y0, x0 = cz * 128, cy * 128, cx * 128
                zs, ys, xs = max(z0, a[2]), max(y0, a[1]), max(x0, a[0])
                ze, ye, xe = min(z0 + 128, b[2]), min(y0 + 128, b[1]), min(x0 + 128, b[0])
                vol[zs - a[2]:ze - a[2], ys - a[1]:ye - a[1], xs - a[0]:xe - a[0]] = ch[zs - z0:ze - z0, ys - y0:ye - y0, xs - x0:xe - x0]
    return vol.astype(np.float32), a.astype(float)


# ---- the scan in the block's own grid (t, n, z), as block_grow.py does ----
corners = np.array([c0 + a * tax + b * n_out + d * zax for a in (-TH, TH) for b in (-NIN, NOUT) for d in (-TH, TH)])
vol, vorg = load_box(corners.min(0), corners.max(0))
TT, NN, ZZ = np.meshgrid(g_t, g_n, g_z, indexing="ij")
W = c0 + TT[..., None] * tax + NN[..., None] * n_out + ZZ[..., None] * zax - vorg
G = ndi.map_coordinates(vol, [W[..., 2], W[..., 1], W[..., 0]], order=1, mode="constant", cval=0.0).astype(np.float32)
del W, TT, NN, ZZ, vol
deep = G[:, : len(g_n) // 2, :]
PAP = float(np.median(deep[deep > 0])); BTHR = float(os.environ.get("BTHR", "0.85")) * PAP
Gs = ndi.gaussian_filter(G, 0.7); del G
print("grid", Gs.shape, "papyrus median %.0f" % PAP, flush=True)

# ---- a grid turned to the sheet: axes e1, e2 within the sheet, m across it ----
m = np.array(me["sheet_normal"], float); m /= np.linalg.norm(m)
e1 = np.cross(m, [1.0, 0.0, 0.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(m, e1)
R3 = np.array([e1, e2, m])
box = np.array([[t, n, z] for t in (-TH, TH) for n in (-NIN, NOUT) for z in (-TH, TH)], float)
lo2 = np.floor((box @ R3.T).min(0)) - 2; hi2 = np.ceil((box @ R3.T).max(0)) + 2
a1, a2, a3 = (np.arange(lo2[k], hi2[k] + 1.0) for k in range(3))
G2 = np.zeros((len(a1), len(a2), len(a3)), np.float32); zone = np.zeros(G2.shape, bool)
for i in range(0, len(a1), 32):              # in slabs, to keep memory low
    A1, A2, A3 = np.meshgrid(a1[i:i + 32], a2, a3, indexing="ij")
    L = (A1[..., None] * e1 + A2[..., None] * e2 + A3[..., None] * m).astype(np.float32)
    G2[i:i + 32] = ndi.map_coordinates(Gs, [L[..., 0] - ORG[0], L[..., 1] - ORG[1], L[..., 2] - ORG[2]], order=1, mode="constant", cval=0.0)
    zone[i:i + 32] = (np.abs(L[..., 0]) <= TH) & (np.abs(L[..., 2]) <= TH) & (L[..., 1] >= -NIN) & (L[..., 1] <= NOUT)
del Gs, A1, A2, A3, L
print("sheet grid", G2.shape, flush=True)

# ---- sweep every strand sideways within the sheet (block_grow.py, without the audit-box limit) ----
pieces = D["pieces"]; GP, WD, KK = [], [], []
for k, pc in enumerate(pieces):
    p = np.array(pc["p"], float).reshape(-1, 3)
    if len(p) < 2:
        continue
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1); n = np.maximum(np.ceil(seg / 0.5).astype(int), 1)
    dense = np.concatenate([p[i] + (p[i + 1] - p[i]) * np.linspace(0, 1, n[i], endpoint=False)[:, None] for i in range(len(seg))] + [p[-1:]])
    g = dense @ R3.T - lo2
    i = np.arange(len(g)); t = g[np.minimum(i + 8, len(g) - 1)] - g[np.maximum(i - 8, 0)]; t[:, 2] = 0
    nt = np.linalg.norm(t, axis=1); w = np.zeros_like(t); ok = nt > 1e-6
    w[ok, 0] = -t[ok, 1] / nt[ok]; w[ok, 1] = t[ok, 0] / nt[ok]
    GP.append(g); WD.append(w); KK.append(np.full(len(g), k + 1, np.int32))
GP = np.concatenate(GP); WD = np.concatenate(WD); KK = np.concatenate(KK); SHP = np.array(G2.shape)


def cell(q):
    ix = np.round(q).astype(int); return ix, ((ix >= 0) & (ix < SHP)).all(axis=1)


ix0, in0 = cell(GP); in0[in0] = zone[ix0[in0, 0], ix0[in0, 1], ix0[in0, 2]]
seed2 = np.zeros(G2.shape, bool); seed2[ix0[in0, 0], ix0[in0, 1], ix0[in0, 2]] = True
allow = ((G2 > BTHR) | seed2) & zone; del G2, seed2, zone
near = np.full(allow.shape, np.inf, np.float32); own = np.zeros(allow.shape, np.int32); lab2 = np.zeros(allow.shape, np.int32)
near[ix0[in0, 0], ix0[in0, 1], ix0[in0, 2]] = 0; own[ix0[in0, 0], ix0[in0, 1], ix0[in0, 2]] = KK[in0]
SIDE = np.arange(0.5, RIB_IN + 0.01, 0.5)
for final in (False, True):
    if final:
        lab2[ix0[in0, 0], ix0[in0, 1], ix0[in0, 2]] = own[ix0[in0, 0], ix0[in0, 1], ix0[in0, 2]]
    for sgn in (1.0, -1.0):
        alive = in0.copy()
        for sd in SIDE:
            ix, ok = cell(GP + sgn * sd * WD); alive &= ok
            a = np.flatnonzero(alive); c = ix[a]
            keep = allow[c[:, 0], c[:, 1], c[:, 2]]
            if final:
                keep &= own[c[:, 0], c[:, 1], c[:, 2]] == KK[a]
            alive[a[~keep]] = False; a = a[keep]; c = c[keep]
            if final:
                lab2[c[:, 0], c[:, 1], c[:, 2]] = KK[a]
            else:
                b = sd < near[c[:, 0], c[:, 1], c[:, 2]]; c = c[b]
                near[c[:, 0], c[:, 1], c[:, 2]] = sd; own[c[:, 0], c[:, 1], c[:, 2]] = KK[a[b]]
del near, own
flat = np.zeros((3, 3, 3), bool); flat[1, 1, 1] = flat[0, 1, 1] = flat[2, 1, 1] = flat[1, 0, 1] = flat[1, 2, 1] = True
across = np.zeros((3, 3, 3), bool); across[1, 1, :] = True
for fp in [flat] + [across] * RIB_ACROSS:
    dil = ndi.grey_dilation(lab2, footprint=fp)
    new = (lab2 == 0) & allow & (dil > 0)
    lab2[new] = dil[new]
del allow, dil, new
print("body voxels", int((lab2 > 0).sum()), flush=True)

# ---- mesh each body on its own, group by wrap ----
per = {}                                         # wrap -> lists of (verts, faces, piece index)
for k, sl in enumerate(ndi.find_objects(lab2)):
    if sl is None:
        continue
    pad = 3; lo_ = [max(s_.start - pad, 0) for s_ in sl]; hi_ = [min(s_.stop + pad, n_) for s_, n_ in zip(sl, lab2.shape)]
    crop = np.pad((lab2[lo_[0]:hi_[0], lo_[1]:hi_[1], lo_[2]:hi_[2]] == k + 1).astype(np.float32), 1)
    occ = ndi.gaussian_filter(crop, 0.8)
    if occ.max() <= 0.5 or min(occ.shape) < 4:
        continue
    try:
        st = MC_STEP if min(crop.shape) > 3 * MC_STEP + 2 else 1
        v, f, _, _ = measure.marching_cubes(occ, 0.5, step_size=st, allow_degenerate=False)
    except (ValueError, RuntimeError):
        continue
    w = wrap_of.get(pieces[k]["id"], 0)
    per.setdefault(w, []).append((v - 1 + np.array(lo_), f, k))

out_dir = os.path.join(BLK, "wraps"); os.makedirs(out_dir, exist_ok=True)
index = {"block": me["block"], "format": "delta-deflate-1", "made_by": "tools/grow_wraps.py", "mc_step": MC_STEP,
         "note": "Coarse bodies grown from the scan for every strand, one file per automatic wrap (w0 = no wrap). Estimates, not ground truth.",
         "files": {}, "strand_wrap": {}}
for w in sorted(per):
    VS, FS, LS, nv0 = [], [], [], 0
    for v, f, k in per[w]:
        VS.append(v); FS.append(f + nv0); LS.append(np.full(len(v), k, np.int64)); nv0 += len(v)
        index["strand_wrap"][str(pieces[k]["id"])] = w
    verts = np.concatenate(VS); faces = np.concatenate(FS); vlab = np.concatenate(LS)
    vloc = (verts + lo2) @ R3
    q = np.clip(np.round((vloc - ORG) * 4), 0, 65535).astype("<u2")
    dq = np.diff(q.astype(np.int64), axis=0, prepend=0).astype("<u2")
    df = np.diff(faces.reshape(-1).astype(np.int64), prepend=0).astype("<i4")
    raw = np.ascontiguousarray(dq.T).tobytes() + vlab.astype("<u2").tobytes() + df.tobytes()
    name = f"w{w}.json"
    json.dump({"b64": base64.b64encode(zlib.compress(raw, 9)).decode("ascii"), "enc": "delta-deflate-1", "nv": int(len(verts)), "nf": int(len(faces)),
               "scale": 0.25, "origin": ORG.tolist(), "wrap": w, "strands": len(per[w])}, open(os.path.join(out_dir, name), "w"))
    mb = os.path.getsize(os.path.join(out_dir, name)) / 1e6
    index["files"][str(w)] = {"file": name, "strands": len(per[w]), "triangles": int(len(faces)), "mb": round(mb, 2)}
    print("wrap", w, "strands", len(per[w]), "triangles", len(faces), "MB %.2f" % mb, flush=True)
json.dump(index, open(os.path.join(out_dir, "index.json"), "w"))
print("total MB %.1f" % sum(x["mb"] for x in index["files"].values()), flush=True)
