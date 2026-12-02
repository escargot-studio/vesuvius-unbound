"""Download the raw scan chunks (128-voxel cubes, uncompressed uint8, zarr v2) that cover a whole workbench block,
for tools/grow_wraps.py. Chunks already in the cache are skipped.

usage: python3 -I fetch_block_scan.py <block_dir> <ct_dir>
"""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests

BLK, CT_DIR = sys.argv[1:3]
os.makedirs(CT_DIR, exist_ok=True)
CT_URL = ("https://vesuvius-challenge-open-data.s3.us-east-1.amazonaws.com/PHerc1545/volumes/"
          "20250821151648-9.362um-1.2m-113keV-masked.zarr")
UA = "research-script/0.1 (personal non-commercial study; python-requests)"
SHAPE = (20961, 7506, 7506)                      # z, y, x
me = json.load(open(os.path.join(BLK, "block.json")))["meta"]
c0 = np.array(me["origin_xyz"], float)
tax, n_out, zax = (np.array(me["axes"][k], float) for k in ("t", "n_out", "z"))
TH, NOUT, NIN = me["half"], me["n_out"], me["n_in"]
corners = np.array([c0 + a * tax + b * n_out + d * zax for a in (-TH, TH) for b in (-NIN, NOUT) for d in (-TH, TH)])
lo = np.floor(corners.min(0)).astype(int) - 3; hi = np.ceil(corners.max(0)).astype(int) + 3
need = [(cz, cy, cx) for cz in range(max(lo[2], 0) // 128, min(hi[2], SHAPE[0] - 1) // 128 + 1)
        for cy in range(max(lo[1], 0) // 128, min(hi[1], SHAPE[1] - 1) // 128 + 1)
        for cx in range(max(lo[0], 0) // 128, min(hi[0], SHAPE[2] - 1) // 128 + 1)]
print("chunks", len(need), flush=True)
sess = requests.Session(); sess.headers["User-Agent"] = UA


def fetch(ch):
    path = os.path.join(CT_DIR, f"0_{ch[0]}_{ch[1]}_{ch[2]}.raw")
    if os.path.exists(path) and os.path.getsize(path) in (2097152, 1):
        return "cached"
    err = None
    for _ in range(4):
        try:
            r = sess.get(f"{CT_URL}/0/{ch[0]}/{ch[1]}/{ch[2]}", timeout=60)
            if r.status_code == 404:
                open(path, "wb").write(b"\0"); return "absent"
            r.raise_for_status()
            if len(r.content) != 2097152:
                raise IOError(f"size {len(r.content)}")
            open(path + ".part", "wb").write(r.content); os.replace(path + ".part", path); return "ok"
        except Exception as ex:  # noqa: BLE001
            err = ex
    return f"failed {err}"


with ThreadPoolExecutor(4) as pool:
    out = list(pool.map(fetch, need))
print({k: out.count(k) for k in set(out)}, flush=True)
