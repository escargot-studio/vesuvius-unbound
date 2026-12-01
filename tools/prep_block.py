"""Build a workbench block: a small slab of the outer edge of the scroll with every traced strand in it, the joins a plain
linking rule would make, and scan slices to look at them against.

Rule: from a strand end, the nearest end of another strand of the same direction that lies within 40 voxels, inside a
30 degree cone around the end's direction, and points back (tangents within 45 degrees of opposite).

usage: SITE=<workbench_dir> C0=<x,y,z of the block centre> NIN=<x,y pointing into the roll> \
       python3 prep_block.py <band.afv> <ct_cache_dir> <out_dir> <page_dir> <preview_dir> [n_joins]

Writes <workbench_dir>/blk/b0/. Scan chunks are fetched from the Vesuvius Challenge open data bucket into <ct_cache_dir>.
The first part of the script samples joins across the whole band and draws flat views of them into the out, page and
preview folders; the block is built by the part that starts at the 'edge block' comment.
"""
import json, math, os, sqlite3, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests
from PIL import Image, ImageDraw

AFV, CT_DIR, OUT, PAGE, PREV = sys.argv[1:6]
NJ = int(sys.argv[6]) if len(sys.argv) > 6 else 60
for d in (CT_DIR, OUT, os.path.join(PAGE, "img"), PREV):
    os.makedirs(d, exist_ok=True)
CT_URL = ("https://vesuvius-challenge-open-data.s3.us-east-1.amazonaws.com/PHerc1545/volumes/"
          "20250821151648-9.362um-1.2m-113keV-masked.zarr")
UA = "research-script/0.1 (personal non-commercial study; python-requests)"
BAND_Z = (1280, 1792); Z_MARGIN = 80; TANGENT_ARC = 8.0; MIN_LEN = 12.0; LONG = 100.0
GAP_MAX = 40.0; CONE_DEG = 30.0; FACING_DEG = 45.0
SEED = 20261202
SCALE = float(os.environ.get('SCALE','4')); HALF = int(os.environ.get('HALF','60')); OFFS = (-4, -2, 0, 2, 4); SLAB = {"side": 2.5, "face": 3.5}; UM = 9.362
SHAPE = (20961, 7506, 7506)

con = sqlite3.connect(f"file:{AFV}?mode=ro", uri=True)
fib = con.execute("select id,family,point_count,length from fibers order by id").fetchall()
ids = np.array([f[0] for f in fib]); fam = np.array([f[1] for f in fib]); length = np.array([f[3] for f in fib])
pos = {int(i): k for k, i in enumerate(ids)}
pts = [None] * len(ids)
for fid, first, blob in con.execute("select fiber_id,first_segment,points from blocks order by fiber_id,first_segment"):
    p = np.frombuffer(blob, "<f8").reshape(-1, 3); k = pos[fid]
    pts[k] = [p] if pts[k] is None else pts[k] + [p[1:]]
pts = [np.concatenate(p) for p in pts]
lo = np.array([p.min(axis=0) for p in pts]); hi = np.array([p.max(axis=0) for p in pts])


def end_tangent(p, at_start):
    q = p if not at_start else p[::-1]
    seg = np.linalg.norm(np.diff(q, axis=0), axis=1)
    back = np.cumsum(seg[::-1])
    j = min(int(np.searchsorted(back, TANGENT_ARC)), len(seg) - 1)
    v = q[-1] - q[len(q) - 2 - j]; n = np.linalg.norm(v)
    return v / n if n > 0 else np.array([0.0, 0.0, 1.0])


E = np.zeros((2 * len(ids), 3)); T = np.zeros_like(E)
for k, p in enumerate(pts):
    E[2 * k], T[2 * k] = p[0], end_tangent(p, True)
    E[2 * k + 1], T[2 * k + 1] = p[-1], end_tangent(p, False)
efib = np.repeat(np.arange(len(ids)), 2); efam = fam[efib]; elen = length[efib]

cell = np.floor(E / GAP_MAX).astype(np.int64)
key = (cell[:, 0] << 42) + (cell[:, 1] << 21) + cell[:, 2]
order = np.argsort(key, kind="stable"); ks = key[order]
uniq, start = np.unique(ks, return_index=True); stop = np.r_[start[1:], len(ks)]
bucket = {int(u): order[s:e] for u, s, e in zip(uniq, start, stop)}
cos_cone = math.cos(math.radians(CONE_DEG)); cos_face = math.cos(math.radians(FACING_DEG))
best_gap = np.full(len(E), np.inf); best_j = np.full(len(E), -1); n_partner = np.zeros(len(E), int)
second_gap = np.full(len(E), np.inf)
offs = [(a << 42) + (b << 21) + c for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)]
for u, mine in bucket.items():
    near = np.concatenate([bucket[u + o] for o in offs if (u + o) in bucket])
    d = E[near][None] - E[mine][:, None]
    dist = np.linalg.norm(d, axis=2)
    ok = (dist <= GAP_MAX) & (efib[near][None] != efib[mine][:, None]) & (efam[near][None] == efam[mine][:, None])
    along = np.einsum("ijk,ik->ij", d, T[mine])
    with np.errstate(invalid="ignore", divide="ignore"):
        cosang = np.where(dist > 0, along / dist, 1.0)
    cand = ok & ((cosang >= cos_cone) | (dist < 3.0)) & ((T[mine] @ T[near].T) <= -cos_face)
    n_partner[mine] = cand.sum(axis=1)
    dd = np.where(cand, dist, np.inf)
    srt = np.sort(dd, axis=1)
    j = dd.argmin(axis=1); g = dd[np.arange(len(mine)), j]
    best_gap[mine] = g; best_j[mine] = np.where(np.isfinite(g), near[j], -1)
    second_gap[mine] = srt[:, 1] if srt.shape[1] > 1 else np.inf

inside = (E[:, 2] >= BAND_Z[0] + Z_MARGIN) & (E[:, 2] <= BAND_Z[1] - Z_MARGIN)
usable = inside & (elen >= MIN_LEN)
has = usable & np.isfinite(best_gap)
mutual = np.zeros(len(E), bool)
ok = best_j >= 0
mutual[ok] = best_j[best_j[ok]] == np.flatnonzero(ok)
print("usable ends", int(usable.sum()), "with a join", int(has.sum()), "%.1f%%" % (100 * has.sum() / usable.sum()),
      "mutual among joins %.1f%%" % (100 * mutual[has].mean()))

rng = np.random.default_rng(SEED)
pool = rng.permutation(np.flatnonzero(has))
chosen, seen = [], set()
for e in pool:
    pr = frozenset((int(efib[e]), int(efib[best_j[e]])))
    if pr in seen:
        continue
    seen.add(pr); chosen.append(int(e))
    if len(chosen) == NJ:
        break
order_ = rng.permutation(len(chosen))   # page order independent of anything measured


def unit(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else None


def frame(e):
    a, b = E[e], E[best_j[e]]
    t = unit(T[e])
    u = unit(b - a) if np.linalg.norm(b - a) >= 2 else t
    c = (a + b) / 2
    zax = np.array([0.0, 0.0, 1.0])
    if efam[e] == "H":
        in_sheet = unit(zax - (zax @ u) * u)
    else:
        in_sheet, best = None, None
        for k in np.flatnonzero((hi >= c - 30).all(axis=1) & (lo <= c + 30).all(axis=1)):
            if fam[k] != "H" or len(pts[k]) < 3 or k in (efib[e], efib[best_j[e]]):
                continue
            dd = np.linalg.norm(pts[k] - c, axis=1); i = int(dd.argmin())
            if best is None or dd[i] < best[0]:
                best = (dd[i], pts[k][min(i + 2, len(pts[k]) - 1)] - pts[k][max(i - 2, 0)])
        if best is not None:
            in_sheet = unit(best[1] - (best[1] @ u) * u)
        if in_sheet is None:
            x = np.array([1.0, 0.0, 0.0]); in_sheet = unit(x - (x @ u) * u)
    normal = unit(np.cross(u, in_sheet))
    return c, u, in_sheet, normal


ONLY = [int(x) for x in os.environ['ONLY'].split(',')] if os.environ.get('ONLY') else None
TAG = os.environ.get('TAG', '')
R = HALF * 1.5 + 4
need = set()
for e in ([chosen[order_[w]] for w in ONLY] if ONLY is not None else chosen):
    c = (E[e] + E[best_j[e]]) / 2
    lo_, hi_ = np.floor(c - R).astype(int), np.ceil(c + R).astype(int)
    for cz in range(max(lo_[2], 0) // 128, min(hi_[2], SHAPE[0] - 1) // 128 + 1):
        for cy in range(max(lo_[1], 0) // 128, min(hi_[1], SHAPE[1] - 1) // 128 + 1):
            for cx in range(max(lo_[0], 0) // 128, min(hi_[0], SHAPE[2] - 1) // 128 + 1):
                need.add((cz, cy, cx))
print("chunks", len(need))
sess = requests.Session(); sess.headers["User-Agent"] = UA


def fetch(ch):
    path = os.path.join(CT_DIR, f"0_{ch[0]}_{ch[1]}_{ch[2]}.raw")
    if os.path.exists(path) and os.path.getsize(path) in (2097152, 1):
        return "cached"
    err = None
    for attempt in range(4):
        try:
            r = sess.get(f"{CT_URL}/0/{ch[0]}/{ch[1]}/{ch[2]}", timeout=60)
            if r.status_code == 404:
                open(path, "wb").write(b"\0"); return "absent"
            r.raise_for_status()
            if len(r.content) != 2097152:
                raise IOError(f"size {len(r.content)}")
            open(path + ".part", "wb").write(r.content); os.replace(path + ".part", path); return "ok"
        except Exception as ex:  # noqa: BLE001
            err = ex; time.sleep(2 ** attempt)
    return f"fail {err}"


t0 = time.time()
with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(fetch, sorted(need)))
print("fetch", {s: sum(1 for r in res if r.split()[0] == s) for s in {r.split()[0] for r in res}}, "%.0fs" % (time.time() - t0))


def load_box(c, half):
    a = np.floor(c - half).astype(int); b = np.ceil(c + half).astype(int) + 1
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
    return vol, a.astype(float)


def sample(vol, origin, P):
    q = P - origin; x, y, z = q[..., 0], q[..., 1], q[..., 2]
    x0, y0, z0 = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int)
    fx, fy, fz = x - x0, y - y0, z - z0
    out = np.zeros(x.shape); Z, Y, X = vol.shape
    for dz in (0, 1):
        for dy in (0, 1):
            for dx in (0, 1):
                xi, yi, zi = x0 + dx, y0 + dy, z0 + dz
                okk = (xi >= 0) & (xi < X) & (yi >= 0) & (yi < Y) & (zi >= 0) & (zi < Z)
                w = (fx if dx else 1 - fx) * (fy if dy else 1 - fy) * (fz if dz else 1 - fz)
                v = np.zeros(x.shape); v[okk] = vol[zi[okk], yi[okk], xi[okk]]; out += w * v
    return out


def px(a, b):
    return [round(float((a + HALF) * SCALE), 1), round(float((b + HALF) * SCALE), 1)]


def thin(run):
    keep = [run[0]]
    for q in run[1:-1]:
        if abs(q[0] - keep[-1][0]) + abs(q[1] - keep[-1][1]) >= 4:
            keep.append(q)
    keep.append(run[-1]); return keep


def panel(c, u, v, n, vol, origin, roles, slab, stretch):
    g = np.arange(-HALF, HALF, 1.0 / SCALE) + 0.5 / SCALE
    uu, vv = np.meshgrid(g, g)
    P0 = c[None, None] + uu[..., None] * u + vv[..., None] * v
    lo_s, hi_s = stretch
    frames = []
    for off in OFFS:
        fr = sample(vol, origin, P0 + off * n)
        frames.append(np.clip((fr - lo_s) / max(hi_s - lo_s, 1) * 235, 0, 235).astype(np.uint8))
    mid = np.mean([sample(vol, origin, P0 + o * n) for o in (-1, 0, 1)], axis=0)
    mid = np.clip((mid - lo_s) / max(hi_s - lo_s, 1) * 235, 0, 235).astype(np.uint8)
    lines, dots = [], []
    for k in np.flatnonzero((hi >= c - HALF * 1.5).all(axis=1) & (lo <= c + HALF * 1.5).all(axis=1)):
        p = pts[k] - c; a_, b_, h_ = p @ u, p @ v, p @ n
        role = roles.get(int(k), 0)
        sl = slab * (3 if role else 1)   # the two pieces in question are drawn from a thicker slab
        inside_ = (np.abs(h_) <= sl) & (np.abs(a_) < HALF) & (np.abs(b_) < HALF)
        run = []
        for i in range(len(p) + 1):
            if i < len(p) and inside_[i]:
                run.append(px(a_[i], b_[i])); continue
            if len(run) >= 2:
                lines.append({"f": str(fam[k]), "r": role, "p": thin(run)})
            run = []
        s = np.sign(h_)
        for i in np.flatnonzero(s[:-1] * s[1:] < 0):
            st = p[i + 1] - p[i]; L = np.linalg.norm(st)
            if L == 0 or abs(st @ n) / L < 0.5:
                continue
            t_ = h_[i] / (h_[i] - h_[i + 1])
            x, y = a_[i] + t_ * (a_[i + 1] - a_[i]), b_[i] + t_ * (b_[i + 1] - b_[i])
            if abs(x) < HALF and abs(y) < HALF:
                dots.append({"f": str(fam[k]), "r": role, "p": px(x, y)})
    return np.concatenate(frames, axis=1), mid, lines, dots



# ---- edge block: a slab of the outer edge with every traced piece, every rule join, and scan planes ----
from scipy import ndimage as ndi
SITE = os.environ["SITE"]; BLK = os.environ.get("BLK", "b0")
c0 = np.array([float(x) for x in os.environ["C0"].split(",")])
nin = np.array([float(x) for x in os.environ["NIN"].split(",")] + [0.0]); nin /= np.linalg.norm(nin)
n_out = -nin; zax = np.array([0.0, 0.0, 1.0]); tax = unit(np.cross(zax, n_out))
B = np.array([tax, n_out, zax])            # rows: local axes in volume x,y,z
TH = int(os.environ.get("TH", "171")); AUD = int(os.environ.get("AUD", "107")); NOUT = 70; NINV = 190; DEPTH = (-6.0, float(os.environ.get("DMAX", "54")))
os.makedirs(os.path.join(SITE, "blk", BLK), exist_ok=True)
corners = np.array([c0 + a * tax + b * n_out + d * zax for a in (-TH - 6, TH + 6) for b in (-NINV - 6, NOUT + 6) for d in (-TH - 6, TH + 6)])
blo, bhi = np.floor(corners.min(0)).astype(int), np.ceil(corners.max(0)).astype(int)
need = {(cz, cy, cx) for cz in range(blo[2] // 128, bhi[2] // 128 + 1) for cy in range(blo[1] // 128, bhi[1] // 128 + 1) for cx in range(blo[0] // 128, bhi[0] // 128 + 1)}
with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(fetch, sorted(need)))
print("block chunks", len(need), {s: sum(1 for r in res if r.split()[0] == s) for s in {r.split()[0] for r in res}}, flush=True)
bc = (blo + bhi) / 2.0; vol, origin = load_box(bc, float((bhi - blo).max()) / 2 + 2)
print("vol", vol.shape, flush=True)
volf = vol.astype(np.float32)


def samp(P):
    q = P - origin
    return ndi.map_coordinates(volf, [q[..., 2], q[..., 1], q[..., 0]], order=1, mode="constant", cval=0.0)


# surface height map s(t, z): the n coordinate where papyrus starts, walking inwards
GS = 3
ts = np.arange(-TH, TH + 1, GS, dtype=float); zs = ts.copy(); ns = np.arange(NOUT, -NINV - 1, -1, dtype=float)
TT, ZZ, NN = np.meshgrid(ts, zs, ns, indexing="xy")      # shape (len(zs), len(ts), len(ns))
cube = samp(c0 + TT[..., None] * tax + NN[..., None] * n_out + ZZ[..., None] * zax)
cube = ndi.gaussian_filter(cube, (1.5, 1.5, 2.0))
deep = cube[:, :, len(ns) // 2:]
level = 0.5 * float(np.median(deep[deep > 0]))
above = cube > level
# walking inwards: holder wall (a thin, bright, smooth band), then papyrus. The surface is where papyrus starts behind the wall.
bright = cube > 0.8 * float(np.median(deep[deep > 0]))
wall = np.full(above.shape[:2], np.nan)
for iz in range(above.shape[0]):
    for it in range(above.shape[1]):
        col = bright[iz, it]
        if not col.any():
            continue
        i = int(col.argmax()); below = np.flatnonzero(~col[i:])
        if len(below) and below[0] <= 45:
            wall[iz, it] = i + int(below[0])          # index of the wall's inner face
has_wall = np.isfinite(wall).mean() > 0.2
if has_wall:
    iz_, it_ = np.nonzero(np.isfinite(wall)); A = np.c_[it_, iz_, np.ones(len(it_))]
    w = wall[iz_, it_]
    for _ in range(4):                               # robust plane through the wall's inner face
        coef, *_r = np.linalg.lstsq(A, w, rcond=None); res_ = w - A @ coef
        keep = np.abs(res_) <= max(2.0, 2.5 * np.median(np.abs(res_)))
        A, w = A[keep], w[keep]
    gi, gz = np.meshgrid(np.arange(above.shape[1]), np.arange(above.shape[0]))
    wall_fit = coef[0] * gi + coef[1] * gz + coef[2]
    start = np.clip(np.round(wall_fit).astype(int) + 7, 0, len(ns) - 1)
else:
    start = np.zeros(above.shape[:2], int)
print("holder wall in front:", bool(has_wall), "columns", int(np.isfinite(wall).sum()), "of", wall.size)
hist_gap = [float(cube[iz, it, min(start[iz, it] + 6, len(ns) - 1)]) for iz in range(0, above.shape[0], 5) for it in range(0, above.shape[1], 5)]
print("brightness just behind the wall: median %.0f; papyrus median %.0f" % (np.median(hist_gap), np.median(deep[deep > 0])))
run5 = ndi.uniform_filter1d((cube > 0.72 * float(np.median(deep[deep > 0]))).astype(np.float32), 5, axis=2, origin=-2) > 0.99
first = np.full(above.shape[:2], len(ns) - 1)
for iz in range(above.shape[0]):
    for it in range(above.shape[1]):
        r = np.flatnonzero(run5[iz, it, start[iz, it]:])
        if len(r):
            first[iz, it] = start[iz, it] + int(r[0])
_iz, _it = above.shape[0] // 2, above.shape[1] // 2
print("debug mid column: wall idx", wall[_iz, _it], "fit", round(float(wall_fit[_iz, _it]), 1) if has_wall else None, "start", start[_iz, _it], "first", first[_iz, _it], "n at first", ns[first[_iz, _it]])
print("profile n=", [int(x) for x in ns[::6]]); print("profile v=", [int(x) for x in cube[_iz, _it, ::6]])
print("coef", coef if has_wall else None, "wall idx percentiles", np.nanpercentile(wall, [5, 50, 95]))
surf = ns[first]
valid = first < len(ns) - 1
print("columns with papyrus found", int(valid.sum()), "of", valid.size)
_, (ni, nj) = ndi.distance_transform_edt(~valid, return_indices=True)
surf = surf[ni, nj]                                   # empty columns borrow the nearest found surface
surf = ndi.gaussian_filter(ndi.median_filter(surf, 7), 2.0)
valid = ndi.binary_erosion(valid, iterations=2)
print("level", round(level, 1), "surface n: min %.1f median %.1f max %.1f" % (surf.min(), np.median(surf), surf.max()), flush=True)


def valid_at(q):
    q2 = np.asarray(q, float).reshape(-1, 3)
    it = np.clip(np.round((q2[:, 0] + TH) / GS).astype(int), 0, len(ts) - 1); iz = np.clip(np.round((q2[:, 2] + TH) / GS).astype(int), 0, len(ts) - 1)
    return valid[iz, it]


def depth_of(q):      # q: (..., 3) local (t, n, z)
    q = np.asarray(q, float); q2 = q.reshape(-1, 3)
    s = ndi.map_coordinates(surf, [(q2[:, 2] + TH) / GS, (q2[:, 0] + TH) / GS], order=1, mode="nearest")
    return (s - q2[:, 1]).reshape(q.shape[:-1])


nz = vol[vol > 0]; lo_s, hi_s = np.percentile(nz, 1), np.percentile(nz, 99.5)


def plane_img(cen, ax1, ax2, h1, h2, path, step=0.5, q=72):
    g1 = np.arange(h1[0], h1[1], step) + step / 2; g2 = np.arange(h2[0], h2[1], step) + step / 2
    aa, bb = np.meshgrid(g1, g2)
    fr = samp(cen[None, None] + aa[..., None] * ax1 + bb[..., None] * ax2)
    Image.fromarray(np.clip((fr - lo_s) / max(hi_s - lo_s, 1) * 235, 0, 235).astype(np.uint8)).save(path, "JPEG", quality=q)
    return fr.shape


print("planes", plane_img(c0, tax, n_out, (-TH, TH), (-NINV, NOUT), os.path.join(SITE, "blk", BLK, "p0.jpg")),
      plane_img(c0, zax, n_out, (-TH, TH), (-NINV, NOUT), os.path.join(SITE, "blk", BLK, "p1.jpg")), flush=True)

# check picture: the t-n plane with the detected surface drawn on it
chk = Image.open(os.path.join(SITE, "blk", BLK, "p0.jpg")).convert("RGB"); dchk = ImageDraw.Draw(chk)
mid = surf[len(zs) // 2]
dchk.line([((t + TH) * 2, (s + NINV) * 2) for t, s in zip(ts, mid)], fill=(255, 60, 200), width=2)
dchk.line([((t + TH) * 2, (s - DEPTH[1] + NINV) * 2) for t, s in zip(ts, mid)], fill=(120, 255, 120), width=1)
chk.transpose(Image.FLIP_TOP_BOTTOM).save(os.path.join(PREV, f"{BLK}_surface.jpg"))

# pieces
pieces, in_block = [], {}; n_off = 0; tang = []
sel = np.flatnonzero((hi >= blo).all(axis=1) & (lo <= bhi).all(axis=1))
for k in sel:
    q = (pts[k] - c0) @ B.T
    ins_ = (np.abs(q[:, 0]) < TH) & (np.abs(q[:, 2]) < TH) & (q[:, 1] > -NINV) & (q[:, 1] < NOUT)
    run = []
    for m in range(len(q) + 1):
        if m < len(q) and ins_[m]:
            if not run or m == len(q) - 1 or not ins_[m + 1] or np.linalg.norm(q[m] - run[-1]) >= 2.0:
                run.append(q[m])
            continue
        if len(run) >= 2:
            r = np.array(run); dmean = float(depth_of(r).mean())
            if dmean < -8 or valid_at(r).mean() < 0.5:
                n_off += 1; run = []; continue
            pieces.append({"id": int(ids[k]), "f": str(fam[k]), "ds": round(dmean, 1), "_c": r.mean(0),
                           "p": [round(float(x), 1) for pt in r for x in pt]})
            dd_ = np.diff(r, axis=0); tang.append(dd_ / np.maximum(np.linalg.norm(dd_, axis=1, keepdims=True), 1e-9))
            in_block[int(k)] = True
        run = []
print("pieces", len(pieces), "fibres", len(in_block), "left out (in front of the papyrus surface)", n_off, flush=True)

# sheet normal: every strand lies in its sheet, so the direction the strands avoid is the normal
Tg = np.concatenate(tang); ev, evec = np.linalg.eigh(Tg.T @ Tg / len(Tg))
m_loc = evec[:, 0] * (1 if evec[1, 0] > 0 else -1)      # local (t, n, z), pointing outwards
print("sheet normal (t, n, z)", np.round(m_loc, 3), "eigenvalues", np.round(ev, 3), "tilt from the outward axis %.0f deg" % math.degrees(math.acos(min(1, m_loc[1]))))
for pc in pieces:
    pc["d"] = round(float(pc.pop("_c") @ m_loc), 1)     # outward coordinate along the sheet normal
om = np.array([pc["d"] for pc in pieces]); print("outward coordinate: min %.0f median %.0f max %.0f" % (om.min(), np.median(om), om.max()))

# joins whose gap centre lies in the audit zone
joins, seen2 = [], set()
for e in np.flatnonzero(has | (np.isfinite(best_gap) & inside)):
    j = int(best_j[e])
    if j < 0 or not (usable[e] or usable[j]):
        continue
    pr = frozenset((int(e), j))
    if pr in seen2:
        continue
    qa = (E[e] - c0) @ B.T; qb = (E[j] - c0) @ B.T; qm = (qa + qb) / 2
    if abs(qm[0]) >= AUD or abs(qm[2]) >= AUD:
        continue
    dm = float(depth_of(qm))
    if not (DEPTH[0] <= dm <= DEPTH[1]) or not valid_at(qm)[0]:
        continue
    if not usable[e]:
        continue
    seen2.add(pr)
    ka, kb = int(efib[e]), int(efib[j])
    cj, u, ins, nrm = frame(e)
    joins.append({"e": int(e), "a": int(ids[ka]), "ae": int(e % 2), "b": int(ids[kb]), "be": int(j % 2), "f": str(efam[e]),
                  "gap": round(float(best_gap[e]), 1), "mut": bool(mutual[e]), "dep": round(dm, 1), "om": round(float(qm @ m_loc), 1),
                  "pa": [round(float(x), 1) for x in qa], "pb": [round(float(x), 1) for x in qb],
                  "c": [round(float(x), 1) for x in (cj - c0) @ B.T],
                  "fr": [[round(float(x), 4) for x in B @ v] for v in (u, ins, nrm)],
                  "len": [round(float(length[ka]) * UM / 1000, 2), round(float(length[kb]) * UM / 1000, 2)],
                  "_f": (cj, u, ins, nrm)})
joins.sort(key=lambda r: r["dep"])
JH = 48
for i, r in enumerate(joins):
    cj, u, ins, nrm = r.pop("_f"); r["i"] = i
    plane_img(cj, u, nrm, (-JH, JH), (-JH, JH), os.path.join(SITE, "blk", BLK, f"j{i:04d}s.jpg"), q=70)
    plane_img(cj, u, ins, (-JH, JH), (-JH, JH), os.path.join(SITE, "blk", BLK, f"j{i:04d}f.jpg"), q=70)
print("joins", len(joins), "mutual", sum(r["mut"] for r in joins), "families", {f: sum(r["f"] == f for r in joins) for f in "HV"}, flush=True)
meta = {"block": BLK, "scan": "PHerc1545 volume 20250821151648 (9.362 um, masked)", "fibre_set": "praveenperera/afv-v2-fibers PHerc1545/validation/band_z1280-1792.fibrs.afv",
        "voxel_um": UM, "origin_xyz": [round(float(x), 1) for x in c0], "axes": {"t": [round(float(x), 5) for x in tax], "n_out": [round(float(x), 5) for x in n_out], "z": [0, 0, 1]},
        "sheet_normal": [round(float(x), 4) for x in m_loc], "half": TH, "audit_half": AUD, "n_out": NOUT, "n_in": NINV, "audit_depth": list(DEPTH), "join_half": JH,
        "rule": {"gap_max": GAP_MAX, "cone_deg": CONE_DEG, "facing_deg": FACING_DEG}}
rec = {"meta": meta, "surf": {"step": GS, "n": len(ts), "data": [round(float(x), 1) for x in surf.ravel()]}, "pieces": pieces, "joins": joins}
out = os.path.join(SITE, "blk", BLK, "block.json")
json.dump(rec, open(out, "w"), separators=(",", ":"))
print("wrote", out, os.path.getsize(out), "done block")
