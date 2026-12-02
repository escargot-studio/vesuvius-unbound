"""Cut a small 3D piece of the scan for the workbench's texture view (scan3d.js).

Reads the block card (blk/<block>/block.json) for the block's centre and axes, fetches the raw scan cubes around it from
the open data store, resamples the scan onto the block's own grid (t along the edge, n outwards, z up the scroll) and
writes two files: blk/<block>/scan3d.jpg, every z slice (t across, n down) laid side by side in one greyscale JPEG
(a mosaic, COLS slices per row), and blk/<block>/scan3d.json, the card that says how to read it. A JPEG mosaic is about
a third of the size of the same voxels squeezed losslessly (3.5 MB against 9 MB for block 1's yellow box), and the
browser decodes it fast. scan3d.js unpacks it into a 3D texture on the graphics card.

usage: SITE=apps/workbench BLK=b0 STEP=1 python3 -I tools/prep_scan3d.py <ct_cache_dir>
  STEP: voxels of the scan per voxel of the output (1 = full detail, 2 = half detail, an eighth of the size)
  HALF: half-width of the cut along t and z in scan voxels (default: the block's audit half, the yellow box)
"""
import io, json, os, sys, time
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests
from scipy import ndimage as ndi

CT_DIR = sys.argv[1]
SITE = os.environ.get("SITE", "apps/workbench"); BLK = os.environ.get("BLK", "b0"); STEP = float(os.environ.get("STEP", "1")); Q = int(os.environ.get("Q", "90"))
CT_URL = ("https://vesuvius-challenge-open-data.s3.us-east-1.amazonaws.com/PHerc1545/volumes/"
          "20250821151648-9.362um-1.2m-113keV-masked.zarr")
UA = "research-script/0.1 (personal non-commercial study; python-requests)"
SHAPE = (20961, 7506, 7506)
os.makedirs(CT_DIR, exist_ok=True)
card = json.load(open(os.path.join(SITE, "blk", BLK, "block.json")))["meta"]
c0 = np.array(card["origin_xyz"], float); ax = card["axes"]
tax, nax, zax = (np.array(ax[k], float) for k in ("t", "n_out", "z"))
TH = int(os.environ.get("HALF", card["audit_half"])); NOUT = card["n_out"]; NIN = card["n_in"]

corners = np.array([c0 + a * tax + b * nax + d * zax for a in (-TH - 2, TH + 2) for b in (-NIN - 2, NOUT + 2) for d in (-TH - 2, TH + 2)])
blo, bhi = np.floor(corners.min(0)).astype(int), np.ceil(corners.max(0)).astype(int)
need = sorted({(cz, cy, cx) for cz in range(blo[2] // 128, bhi[2] // 128 + 1)
               for cy in range(blo[1] // 128, bhi[1] // 128 + 1) for cx in range(blo[0] // 128, bhi[0] // 128 + 1)})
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
    res = list(ex.map(fetch, need))
print("chunks", len(need), {s: res.count(s) for s in set(res)}, "%.0fs" % (time.time() - t0), flush=True)

vol = np.zeros((bhi[2] - blo[2] + 1, bhi[1] - blo[1] + 1, bhi[0] - blo[0] + 1), np.uint8)
for cz, cy, cx in need:
    path = os.path.join(CT_DIR, f"0_{cz}_{cy}_{cx}.raw")
    if os.path.getsize(path) != 2097152:
        continue
    ch = np.fromfile(path, np.uint8).reshape(128, 128, 128)
    z0, y0, x0 = cz * 128, cy * 128, cx * 128
    zs, ys, xs = max(z0, blo[2]), max(y0, blo[1]), max(x0, blo[0])
    ze, ye, xe = min(z0 + 128, bhi[2] + 1), min(y0 + 128, bhi[1] + 1), min(x0 + 128, bhi[0] + 1)
    vol[zs - blo[2]:ze - blo[2], ys - blo[1]:ye - blo[1], xs - blo[0]:xe - blo[0]] = ch[zs - z0:ze - z0, ys - y0:ye - y0, xs - x0:xe - x0]
volf = vol.astype(np.float32)
if STEP > 1:          # soften before thinning out, so half detail is an average, not every other voxel
    volf = ndi.gaussian_filter(volf, 0.42 * STEP)

ts = np.arange(-TH, TH + 1e-6, STEP); ns = np.arange(-NIN, NOUT + 1e-6, STEP); zs_ = np.arange(-TH, TH + 1e-6, STEP)
ZZ, NN, TT = np.meshgrid(zs_, ns, ts, indexing="ij")      # shape (z, n, t): t is the fastest axis in memory
P = c0 + TT[..., None] * tax + NN[..., None] * nax + ZZ[..., None] * zax - blo
cube = ndi.map_coordinates(volf, [P[..., 2], P[..., 1], P[..., 0]], order=1, mode="constant", cval=0.0)
nz = vol[vol > 0]; lo_s, hi_s = np.percentile(nz, 1), np.percentile(nz, 99.5)
out = np.clip((cube - lo_s) / max(hi_s - lo_s, 1) * 255, 0, 255).astype(np.uint8)
out[cube <= 0.5] = 0                                       # outside the scan's mask stays pure black
Z, N, T = out.shape
COLS = max(1, int(round((Z * N / T) ** 0.5)))       # a near-square mosaic; stays under 16.7 million pixels for iPad Safari
ROWS = (Z + COLS - 1) // COLS
assert COLS * T * ROWS * N <= 16_700_000, "mosaic too big for iPad Safari; use a larger STEP or a smaller HALF"
mos = np.zeros((ROWS * N, COLS * T), np.uint8)
for k in range(Z):
    r, c = divmod(k, COLS); mos[r * N:(r + 1) * N, c * T:(c + 1) * T] = out[k]
head = {"format": "scan3d/1", "block": card["block"], "scan": card["scan"], "size": [T, N, Z], "cols": COLS,
        "layout": "slice k (z) at row k // cols, column k % cols; inside a slice t runs across, n runs down",
        "t": [float(ts[0]), float(ts[-1])], "n": [float(ns[0]), float(ns[-1])], "z": [float(zs_[0]), float(zs_[-1])],
        "step": STEP, "levels": [round(float(lo_s), 1), round(float(hi_s), 1)], "jpeg_quality": Q,
        "credit": "Scan: Vesuvius Challenge open data (PHerc. 1545), CC BY-NC 4.0"}
base = os.path.join(SITE, "blk", BLK, "scan3d")
Image.fromarray(mos).save(base + ".jpg", "JPEG", quality=Q, optimize=True)
json.dump(head, open(base + ".json", "w"), indent=1)
back = np.asarray(Image.open(base + ".jpg"), np.float32)
err = np.abs(back - mos.astype(np.float32)).mean()
print("wrote", base + ".jpg", head["size"], "mosaic", mos.shape[::-1], "%.2f MB, mean JPEG error %.1f of 255" % (os.path.getsize(base + ".jpg") / 1e6, err))
