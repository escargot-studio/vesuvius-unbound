"""Fibre bodies for a workbench block: read a block made by prep_block.py plus the cached scan and write bodies.json.

The fibre set stores only centre-lines. A body here is an ESTIMATE: papyrus voxels near a strand, grown as a flat ribbon
in the sheet and given to the strand that reaches them first. It is not the fibre model's output.

usage: python3 block_grow.py <block_dir> <ct_dir> [preview_dir]
"""
import json, math, os, sys
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
from skimage.graph import MCP_Geometric

BLK, CT_DIR = sys.argv[1:3]
PREV = sys.argv[3] if len(sys.argv) > 3 else None
GROW = int(os.environ.get("GROW", "7")); MC_STEP = int(os.environ.get("MC_STEP", "2"))
D = json.load(open(os.path.join(BLK, "block.json")))
me = D["meta"]; c0 = np.array(me["origin_xyz"], float)
tax, n_out, zax = (np.array(me["axes"][k], float) for k in ("t", "n_out", "z"))
m_loc = np.array(me["sheet_normal"], float)
TH, NOUT, NIN = me["half"], me["n_out"], me["n_in"]
g_t = np.arange(-TH, TH + 1.0); g_n = np.arange(-NIN, NOUT + 1.0); g_z = np.arange(-TH, TH + 1.0)
ORG = np.array([-TH, -NIN, -TH], float)          # local coordinate of grid index (0, 0, 0); grid axes are (t, n, z)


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


corners = np.array([c0 + a * tax + b * n_out + d * zax for a in (-TH, TH) for b in (-NIN, NOUT) for d in (-TH, TH)])
vol, vorg = load_box(corners.min(0), corners.max(0))
TT, NN, ZZ = np.meshgrid(g_t, g_n, g_z, indexing="ij")
W = c0 + TT[..., None] * tax + NN[..., None] * n_out + ZZ[..., None] * zax - vorg
G = ndi.map_coordinates(vol, [W[..., 2], W[..., 1], W[..., 0]], order=1, mode="constant", cval=0.0).astype(np.float32)
del W, TT, NN, ZZ, vol
deep = G[:, : len(g_n) // 2, :]
PAP = float(np.median(deep[deep > 0])); THR = 0.72 * PAP
Gs = ndi.gaussian_filter(G, 0.7)
mask = Gs > THR
print("grid", G.shape, "papyrus median %.0f threshold %.0f papyrus share %.2f" % (PAP, THR, mask.mean()), flush=True)


def gi(q):                        # local (t, n, z) -> grid index (float)
    return np.asarray(q, float) - ORG


def at(q, arr=G):                 # trilinear sample at local points
    i = gi(q).reshape(-1, 3).T
    return ndi.map_coordinates(arr, i, order=1, mode="constant", cval=0.0)


# ---- seeds: every piece drawn into the grid ----
pieces = D["pieces"]
lab = np.zeros(G.shape, np.int32)
P = []
for k, pc in enumerate(pieces):
    p = np.array(pc["p"], float).reshape(-1, 3); P.append(p)
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1); n = np.maximum(np.ceil(seg / 0.5).astype(int), 1)
    dense = np.concatenate([p[i] + (p[i + 1] - p[i]) * np.linspace(0, 1, n[i], endpoint=False)[:, None] for i in range(len(seg))] + [p[-1:]])
    ix = np.round(gi(dense)).astype(int)
    ok = ((ix >= 0) & (ix < np.array(G.shape))).all(axis=1); ix = ix[ok]
    lab[ix[:, 0], ix[:, 1], ix[:, 2]] = k + 1
seed = lab > 0
print("seed voxels", int(seed.sum()), "of them on papyrus %.2f" % mask[seed].mean(), flush=True)
grow_in = mask | seed
cross = ndi.generate_binary_structure(3, 1)
for it in range(GROW):
    dil = ndi.grey_dilation(lab, footprint=cross)
    new = (lab == 0) & grow_in & (dil > 0)
    lab[new] = dil[new]
body = lab > 0
print("body voxels %d, share of papyrus given to a strand %.2f" % (int(body.sum()), (body & mask).sum() / max(mask.sum(), 1)), flush=True)

# sheet normal in the block's own axes
m = m_loc / np.linalg.norm(m_loc)

# ---- bodies as one mesh, a piece index on every vertex ----
# Papyrus fibres are flat ribbons lying in the sheet, so the bodies are grown in a grid turned to the sheet: up to RIB_IN voxels
# sideways within the sheet, but only RIB_ACROSS voxels across it. Only the audited part of the block gets bodies.
RIB_IN = int(os.environ.get("RIB_IN", "8")); RIB_ACROSS = int(os.environ.get("RIB_ACROSS", "3")); BTHR = float(os.environ.get("BTHR", "0.85")) * PAP
e1 = np.cross(m, [1.0, 0.0, 0.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(m, e1)
R3 = np.array([e1, e2, m])                         # rows: sheet-grid axes in local (t, n, z)
AUD = me["audit_half"]; PADB = int(os.environ.get("PADB", "14"))
sf = D["surf"]; S = np.array(sf["data"], float).reshape(sf["n"], sf["n"])            # S[iz, it]: n where papyrus starts
smin, smax = float(S.min()), float(S.max())
box = np.array([[t, n, z] for t in (-AUD - PADB, AUD + PADB) for z in (-AUD - PADB, AUD + PADB) for n in (smin - me["audit_depth"][1] - PADB - 4, smax + 10)])
lo2 = np.floor((box @ R3.T).min(0)) - 2; hi2 = np.ceil((box @ R3.T).max(0)) + 2
a1, a2, a3 = (np.arange(lo2[k], hi2[k] + 1.0) for k in range(3))
A1, A2, A3 = np.meshgrid(a1, a2, a3, indexing="ij")
L = (A1[..., None] * e1 + A2[..., None] * e2 + A3[..., None] * m).astype(np.float32)        # local (t, n, z) of every sheet-grid voxel
del A1, A2, A3
G2 = ndi.map_coordinates(Gs, [L[..., 0] - ORG[0], L[..., 1] - ORG[1], L[..., 2] - ORG[2]], order=1, mode="constant", cval=0.0)
depth2 = ndi.map_coordinates(S, [(L[..., 2] + TH) / sf["step"], (L[..., 0] + TH) / sf["step"]], order=1, mode="nearest") - L[..., 1]
zone = (np.abs(L[..., 0]) <= AUD + PADB) & (np.abs(L[..., 2]) <= AUD + PADB) & (depth2 >= -8) & (depth2 <= me["audit_depth"][1] + PADB + 2)
del L, depth2
lab2 = np.zeros(G2.shape, np.int32)
for k, p in enumerate(P):
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1); n = np.maximum(np.ceil(seg / 0.5).astype(int), 1)
    dense = np.concatenate([p[i] + (p[i + 1] - p[i]) * np.linspace(0, 1, n[i], endpoint=False)[:, None] for i in range(len(seg))] + [p[-1:]])
    ix = np.round(dense @ R3.T - lo2).astype(int)
    ok = ((ix >= 0) & (ix < np.array(G2.shape))).all(axis=1); ix = ix[ok]
    lab2[ix[:, 0], ix[:, 1], ix[:, 2]] = k + 1
lab2[~zone] = 0
allow = ((G2 > BTHR) | (lab2 > 0)) & zone
flat = np.zeros((3, 3, 3), bool); flat[1, 1, 1] = flat[0, 1, 1] = flat[2, 1, 1] = flat[1, 0, 1] = flat[1, 2, 1] = True      # neighbours within the sheet
across = np.zeros((3, 3, 3), bool); across[1, 1, :] = True                                                           # neighbours across the sheet
steps = ["a" if (i * RIB_ACROSS) // RIB_IN != ((i + 1) * RIB_ACROSS) // RIB_IN else "f" for i in range(RIB_IN)]
for kind in steps:
    for fp in ([flat, across] if kind == "a" else [flat]):
        dil = ndi.grey_dilation(lab2, footprint=fp)
        new = (lab2 == 0) & allow & (dil > 0)
        lab2[new] = dil[new]
body = lab2 > 0
print("ribbon grid", G2.shape, "body voxels", int(body.sum()), "share of the zone's papyrus given to a strand %.2f" % ((body & (G2 > THR)).sum() / max(((G2 > THR) & zone).sum(), 1)), flush=True)
# every body is meshed on its own, as a closed solid, so bodies come apart cleanly when the peel lifts them
VS, FS, LS = [], [], []; nv0 = 0; skipped = 0
for k, sl in enumerate(ndi.find_objects(lab2)):
    if sl is None:
        continue
    pad = 3; lo_ = [max(s_.start - pad, 0) for s_ in sl]; hi_ = [min(s_.stop + pad, n_) for s_, n_ in zip(sl, lab2.shape)]
    crop = np.pad((lab2[lo_[0]:hi_[0], lo_[1]:hi_[1], lo_[2]:hi_[2]] == k + 1).astype(np.float32), 1)       # a zero rim closes bodies cut by the grid edge
    occ = ndi.gaussian_filter(crop, 0.6)
    if occ.max() <= 0.5 or min(occ.shape) < 4:
        skipped += 1; continue
    try:
        v, f, _, _ = measure.marching_cubes(occ, 0.5, step_size=MC_STEP if min(crop.shape) > 3 * MC_STEP + 2 else 1, allow_degenerate=False)
    except (ValueError, RuntimeError):
        skipped += 1; continue
    VS.append(v - 1 + np.array(lo_)); FS.append(f + nv0); LS.append(np.full(len(v), k, np.int64)); nv0 += len(v)
verts = np.concatenate(VS); faces = np.concatenate(FS); vlab = np.concatenate(LS)
print("bodies meshed", len(VS), "too small to mesh", skipped)
vloc = (verts + lo2) @ R3                          # sheet grid -> local (t, n, z)
q = np.clip(np.round((vloc - ORG) * 4), 0, 65535).astype("<u2")
import base64
raw = q.tobytes() + vlab.astype("<u2").tobytes() + faces.astype("<u4").tobytes()      # the page host serves no binary files, so the mesh travels as base64 inside the JSON
json.dump({"b64": base64.b64encode(raw).decode("ascii"), "nv": int(len(verts)), "nf": int(len(faces)), "scale": 0.25, "origin": ORG.tolist(), "grow_in_sheet": RIB_IN, "grow_across_sheet": RIB_ACROSS, "threshold": round(BTHR, 1),
           "note": "b64 decodes to: positions: uint16 x3 per vertex, local (t, n, z) = origin + value * scale; then uint16 piece index per vertex; then uint32 x3 per triangle"},
          open(os.path.join(BLK, "bodies.json"), "w"))
print("mesh vertices", len(verts), "triangles", len(faces), "file MB %.1f" % (os.path.getsize(os.path.join(BLK, "bodies.json")) / 1e6), flush=True)
