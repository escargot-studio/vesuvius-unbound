"""Paint the real scan onto one small piece of the HerculeX sheet of PHerc. 1545, for the workbench's sheet viewer.

Usage: python3 -I tools/herculex_patch.py <folder with x.tif y.tif z.tif> <out folder> <row0> <col0> [rows cols level]
Takes the grid window rows row0..row0+rows, cols col0..col0+cols (defaults 64 x 128 grid cells = 1,024 x 2,048 voxels),
fills it in between the grid points (bilinear, 16 voxels per grid step), and reads the scan along it from the open
Vesuvius Challenge zarr (scan 20250821151648, level <level>, default 1 = 2 voxels a pixel), as the mean of 5 layers along
the sheet's normal (-2..+2 pixels). Writes patch.jpg and patch.json (window, size, scan level, credit, and every 4th grid point of the window so the
viewer can drape the picture on the sheet)."""
import concurrent.futures as cf, json, os, sys, urllib.request
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
r0, c0 = int(sys.argv[3]), int(sys.argv[4])
R, K, LV = (int(sys.argv[5]), int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 7 else (64, 128, 1)
URL = "https://vesuvius-challenge-open-data.s3.us-east-1.amazonaws.com/PHerc1545/volumes/20250821151648-9.362um-1.2m-113keV-masked.zarr"
os.makedirs(out, exist_ok=True)
Image.MAX_IMAGE_PIXELS = None
im = Image.open(os.path.join(src, "x.tif")); W, H = im.size; off = im.tile[0][2]
G = np.stack([np.array(np.memmap(os.path.join(src, a + ".tif"), dtype="<f4", mode="r", offset=off, shape=(H, W))[r0:r0 + R + 1, c0:c0 + K + 1])
              for a in "xyz"], -1).astype(np.float64)
ok = (G > 0).all(-1)
S = 16 // (2 ** LV)                                   # samples per grid step at this level
# bilinear fill between grid points
fr = np.arange(R * S) / S; fc = np.arange(K * S) / S
i0 = np.floor(fr).astype(int); j0 = np.floor(fc).astype(int); a = (fr - i0)[:, None, None]; b = (fc - j0)[None, :, None]
P = (G[i0][:, j0] * (1 - a) * (1 - b) + G[i0 + 1][:, j0] * a * (1 - b) + G[i0][:, j0 + 1] * (1 - a) * b + G[i0 + 1][:, j0 + 1] * a * b)
good = ok[i0][:, j0] & ok[i0 + 1][:, j0] & ok[i0][:, j0 + 1] & ok[i0 + 1][:, j0 + 1]
du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
n = np.cross(du, dv); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
P = P / (2 ** LV)                                    # level-0 voxels -> this level's voxels (x, y, z)
meta = json.load(urllib.request.urlopen(URL + "/%d/.zarray" % LV)); CH = meta["chunks"][0]; SH = meta["shape"]
cache = {}
def chunk(k):
    cz, cy, cx = k
    try:
        raw = urllib.request.urlopen(URL + "/%d/%d/%d/%d" % (LV, cz, cy, cx), timeout=60).read()
        return k, np.frombuffer(raw, np.uint8).reshape(CH, CH, CH)
    except Exception:
        return k, np.zeros((CH, CH, CH), np.uint8)
samples = [P + n * d for d in (-2, -1, 0, 1, 2)]
need = set()
for Q in samples:
    q = np.rint(Q[good]).astype(int)
    need |= set(map(tuple, np.unique(np.stack([q[:, 2] // CH, q[:, 1] // CH, q[:, 0] // CH], 1), axis=0)))
print(len(need), "chunks of", CH, "cubed at level", LV)
with cf.ThreadPoolExecutor(16) as ex:
    for k, arr in ex.map(chunk, sorted(need)):
        cache[k] = arr
acc = np.zeros(P.shape[:2]); cnt = np.zeros(P.shape[:2])
for Q in samples:
    q = np.rint(Q).astype(int)
    qz, qy, qx = q[..., 2], q[..., 1], q[..., 0]
    val = np.zeros(P.shape[:2])
    for k, arr in cache.items():
        m = good & (qz // CH == k[0]) & (qy // CH == k[1]) & (qx // CH == k[2])
        if m.any():
            val[m] = arr[qz[m] % CH, qy[m] % CH, qx[m] % CH]
    acc += val; cnt += good
img = np.where(good, acc / np.maximum(cnt, 1), 0)
v = img[good]; lo, hi = np.percentile(v, 1), np.percentile(v, 99.5)
img8 = np.clip((img - lo) / max(1, hi - lo) * 255, 0, 255).astype(np.uint8); img8[~good] = 0
Image.fromarray(img8).save(os.path.join(out, "patch.jpg"), quality=88)
json.dump({"grid_window": {"row0": r0, "col0": c0, "rows": R, "cols": K}, "px": [int(img8.shape[1]), int(img8.shape[0])],
           "scan_level": LV, "um_per_px": round(9.362 * 2 ** LV, 2), "layers": "mean of 5 along the normal, -2..+2 px",
           "z_range": [int(G[ok][:, 2].min()), int(G[ok][:, 2].max())],
           "grid_step": 4, "grid_xyz": np.round(G[::4, ::4]).astype(int).tolist(),   # every 4th grid point, for the viewer's textured piece
           "credit": "sheet: brak (broekzak), HerculeX (adam); scan: Vesuvius Challenge open data (CC BY-NC 4.0)"},
          open(os.path.join(out, "patch.json"), "w"), indent=1)
print("patch", img8.shape, "good", round(float(good.mean()), 3))
