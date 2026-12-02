"""Pack brak's (broekzak) HerculeX whole-scroll sheet of PHerc. 1545 (made with adam's HerculeX tool; data CC BY-NC 4.0,
Hugging Face datasets/broekzak/herculex_sheets, PHerc1545/PHerc1545-hx6-20250821151648) into one small file for the
workbench's sheet viewer (apps/workbench/herculex.html, same format as tools/gilman_pack.py).

Usage: python3 -I tools/herculex_pack.py <folder with x.tif y.tif z.tif meta.json segment.json> <out folder> [row_step col_step pieces]
The tifxyz grids are raw float32 (1646 rows x 74328 columns, -1 = no point); read by memory map, no tifffile needed.
Rows run up the scroll, columns along the sheet. The sheet is cut into <pieces> stretches along its length (default 120)
so the viewer can show, pick and colour them like the Gilmans' windings. Writes <out>/surfaces.b64.txt + surfaces.json."""
import base64, json, os, sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
rs, cs, NP = (int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (8, 12, 120)
os.makedirs(out, exist_ok=True)
MAXEDGE = 2.5                                                         # a mesh side longer than 2.5 grid steps is a gap, not papyrus
Image.MAX_IMAGE_PIXELS = None
im = Image.open(os.path.join(src, "x.tif")); W, H = im.size; t = im.tile[0]
assert t[0] == "raw" and t[3][0] == "F;32F", t                       # uncompressed little-endian float32, one strip
g = [np.array(np.memmap(os.path.join(src, a + ".tif"), dtype="<f4", mode="r", offset=t[2], shape=(H, W))[::rs, ::cs])
     for a in "xyz"]
seg = json.load(open(os.path.join(src, "segment.json")))
vox_cm = seg["voxel_um"] * 1e-4
bad = (g[0] <= 0) | (g[1] <= 0) | (g[2] <= 0)
xyz = np.stack(g, -1)
q = np.clip(np.rint(xyz), 0, 65534).astype(np.uint16); q[bad] = 65535
R, K = q.shape[:2]
edges = np.linspace(0, K - 1, NP + 1).round().astype(int)
chunks, wins, off = [], [], 0
for i in range(NP):
    a, b = edges[i], edges[i + 1] + 1                                 # one shared column so stretches meet
    p = q[:, a:b]; P = xyz[:, a:b]; ok = ~bad[:, a:b]
    # area from the thinned grid (two triangles per cell where all corners exist)
    c = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    u = P[1:, :-1] - P[:-1, :-1]; v = P[:-1, 1:] - P[:-1, :-1]; w_ = P[1:, 1:] - P[:-1, :-1]
    # neighbours in the grid can come from different pieces of the mosaic, far apart: skip cells with a long side
    lim = MAXEDGE * 16 * max(rs, cs)
    c &= (np.linalg.norm(u, axis=-1) < lim) & (np.linalg.norm(v, axis=-1) < lim) & (np.linalg.norm(w_, axis=-1) < lim * 1.5)
    ar = 0.5 * (np.linalg.norm(np.cross(u, w_), axis=-1) + np.linalg.norm(np.cross(w_, v), axis=-1))
    zz = P[..., 2][ok]
    chunks.append(p.reshape(-1, 3))
    wins.append({"id": "s%03d" % (i + 1), "rows": int(R), "cols": int(b - a), "at": off, "c0": int(a),
                 "area_cm2": round(float(ar[c].sum()) * vox_cm ** 2, 2),
                 "z": [int(zz.min()), int(zz.max())] if len(zz) else None,
                 "along_cm": [round(a * cs / W * seg["geometry"]["width_cm"], 1), round((b - 1) * cs / W * seg["geometry"]["width_cm"], 1)],
                 "filled": round(float(ok.mean()), 3)})
    off += p.shape[0] * p.shape[1]
# Where the sheet is innermost: radius from a local centre (median x, y of the sheet in each 1,000-voxel height band),
# median per column, smoothed. The radius falls from column 0 to a minimum and rises again, so the sheet runs in from
# both ends; the viewer unrolls from both outer ends towards this column.
X, Y, Z = (np.where(bad, np.nan, a) for a in g)
cx = np.full_like(Z, np.nan); cy = np.full_like(Z, np.nan)
for z0 in range(0, 21000, 1000):
    m = ~bad & (Z >= z0) & (Z < z0 + 1000)
    if m.sum() > 100: cx[m] = np.median(X[m]); cy[m] = np.median(Y[m])
with np.errstate(all="ignore"):
    rad = np.nanmedian(np.hypot(X - cx, Y - cy), axis=0)
rad = np.where(np.isnan(rad), np.nanmax(rad), rad)
sm = np.convolve(rad, np.ones(201) / 201, mode="same")
inner_col = int(np.argmin(sm[200:-200]) + 200)
allp = np.concatenate(chunks).astype("<u2")
with open(os.path.join(out, "surfaces.b64.txt"), "w") as f:
    f.write(base64.b64encode(allp.tobytes()).decode())
okp = xyz[~bad]
json.dump({"format": "gilman-surfaces/1", "kind": "herculex-sheet", "scroll": "PHerc. 1545", "scan": "20250821151648 (9.362 um)",
           "sheet": seg["id"], "area_cm2": round(seg["geometry"]["area_cm2"], 1), "width_cm": seg["geometry"]["width_cm"],
           "z_range": [round(v) for v in seg["geometry"]["z_range"]], "turns": seg["provenance"].get("turns"),
           "herculex_commit": seg["provenance"].get("herculex_commit"),
           "source": "huggingface.co/datasets/broekzak/herculex_sheets, PHerc1545/PHerc1545-hx6-20250821151648/tifxyz",
           "credit": "brak (broekzak), made with adam's HerculeX tool (github.com/adambetka2/HerculeX)", "licence": "data CC BY-NC 4.0, tool MIT",
           "grid": [H, W], "grid_step_vx": 16, "inner_col": inner_col,
           "radius_by_col": [int(v) for v in sm[::max(1, K // 200)]], "step": [rs, cs], "max_edge_vx": round(MAXEDGE * 16 * max(rs, cs)), "points": int(off), "bounds": [okp.min(0).round(1).tolist(), okp.max(0).round(1).tolist()],
           "windings": wins}, open(os.path.join(out, "surfaces.json"), "w"), indent=0)
print(NP, "stretches,", off, "points,", os.path.getsize(os.path.join(out, "surfaces.b64.txt")) // 1024, "KB,",
      "area from thinned grid", round(sum(w["area_cm2"] for w in wins)), "cm2")
