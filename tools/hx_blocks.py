"""For each workbench block: the HerculeX (tifxyz) grid points inside the block's box, in the block's own axes.
usage: python3 -I hx_blocks.py <tifxyz_dir> <blocks_dir (blk/<id>/block.json)> <out.json>
Per block: pts = flat list [t, n, z, row, col, stretch] per point (block axes, voxels; row/col = full-grid units;
stretch = id of the connected stretch of sheet inside the box, joined through grid neighbours closer than 2.5 steps)."""
import sys, json, glob, os, numpy as np
HX, BLK, OUT = sys.argv[1:4]; STEP = 16.0
sh = (1646, 74328)
mm = lambda n: np.memmap(f"{HX}/{n}.tif", dtype="<f4", mode="r", offset=272, shape=sh)
Z = np.asarray(mm("z"))
metas = {os.path.basename(os.path.dirname(f)): json.load(open(f))["meta"] for f in sorted(glob.glob(f"{BLK}/*/block.json"))}
zlo = min(m["origin_xyz"][2] for m in metas.values()) - 200; zhi = max(m["origin_xyz"][2] for m in metas.values()) + 200
R, C = np.nonzero((Z > zlo) & (Z < zhi)); P = np.stack([np.asarray(mm("x"))[R, C], np.asarray(mm("y"))[R, C], Z[R, C]], 1).astype(float)
out = {"format": "hx-blocks/1", "source": "huggingface.co/datasets/broekzak/herculex_sheets PHerc1545/PHerc1545-hx6-20250821151648 (brak, made with adam's HerculeX; CC BY-NC 4.0)",
       "grid": list(sh), "grid_step_vx": 16, "fields": ["t", "n", "z", "row", "col", "stretch"], "blocks": {}}
for name, m in metas.items():
    o = np.array(m["origin_xyz"]); t = np.array(m["axes"]["t"]); n = np.array(m["axes"]["n_out"])
    d = P - o; a, b, c = d @ t, d @ n, d[:, 2]; h = m.get("half", 171)
    ins = (np.abs(a) <= h) & (np.abs(c) <= h) & (b >= -m.get("n_in", 190)) & (b <= m.get("n_out", 70))
    idx = np.flatnonzero(ins)
    if len(idx) == 0: out["blocks"][name] = {"count": 0, "stretches": 0, "pts": []}; continue
    r, cc, p = R[idx], C[idx], P[idx]
    key = {(int(i), int(j)): k for k, (i, j) in enumerate(zip(r, cc))}
    par = list(range(len(idx)))
    def find(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for (i, j), k in key.items():
        for q in ((i + 1, j), (i, j + 1)):
            k2 = key.get(q)
            if k2 is not None and np.linalg.norm(p[k] - p[k2]) < 2.5 * STEP: par[find(k)] = find(k2)
    roots = {}; lab = [roots.setdefault(find(k), len(roots)) for k in range(len(idx))]
    pts = []
    for k in range(len(idx)):
        pts += [round(float(a[idx[k]]), 1), round(float(b[idx[k]]), 1), round(float(c[idx[k]]), 1), int(r[k]), int(cc[k]), lab[k]]
    out["blocks"][name] = {"count": len(idx), "stretches": len(roots), "pts": pts}
out["count"] = sum(b["count"] for b in out["blocks"].values())
json.dump(out, open(OUT, "w"), separators=(",", ":"))
print("blocks", len(out["blocks"]), "points", out["count"], "bytes", os.path.getsize(OUT))
for k, v in list(out["blocks"].items())[:6]: print(k, v["count"], v["stretches"])
