"""Pack the HerculeX sheet points per block (hx-blocks.json from the fibres thread, format hx-blocks/1) for the
workbench block view. The page may hold only 511 files, so all blocks go into two files:

  <out>.json     index: {format, source, scale, blocks: {id: {at, n, stretches: [[row0, col0, count], ...]}}}
  <out>.b64.txt  gzip of little-endian int16, 5 per point: t, n, z (voxels x scale), row - row0, col - col0,
                 points grouped by block, then by stretch (claude.ai serves no binary, hence base64 text)

Usage: python -I tools/pack_hx_blocks.py <out prefix, e.g. apps/workbench/blk/hx-all> <hx-blocks.json> [more hx-blocks files ...] [--layers hx-layers.json]
--layers adds HerculeX's whole-sheet layer number per point (hx-layers/1, from the thread "Match sheet layers across blocks
with HerculeX"): index field "gl" per block, base64 of gzip of one byte per point in packed order, layer + 2 (so -1 is 1,
0 is 2); 0 = no number, or its piece's confidence under 0.3. Same number = same pass of the sheet in every block.
(later files add blocks; block 1 (b0) came from a second run of hx_blocks.py on blk/b0/block.json)
"""
import base64, gzip, json, sys
import numpy as np

SCALE = 10


def main(out, srcs, layers=None):
    L = json.load(open(layers)) if layers else None
    d = None
    for src in srcs:
        x = json.load(open(src))
        assert x.get("format") == "hx-blocks/1", x.get("format")
        if d is None: d = x
        else: d["blocks"].update(x["blocks"])
    idx, parts, at = {}, [], 0
    for bid in sorted(d["blocks"]):
        p = np.asarray(d["blocks"][bid]["pts"], dtype=np.float64).reshape(-1, 6)
        st, order = [], []
        for s in np.unique(p[:, 5]).astype(int):
            order.append(np.nonzero(p[:, 5] == s)[0])
            q = p[p[:, 5] == s]
            r0, c0 = int(q[:, 3].min()), int(q[:, 4].min())
            a = np.empty((len(q), 5), dtype="<i2")
            a[:, :3] = np.round(q[:, :3] * SCALE)
            dr, dc = q[:, 3] - r0, q[:, 4] - c0
            assert dr.max() < 32768 and dc.max() < 32768, (bid, s)
            a[:, 3], a[:, 4] = dr, dc
            parts.append(a); st.append([r0, c0, len(q)])
        n = sum(x[2] for x in st)
        idx[bid] = {"at": at, "n": n, "stretches": st}; at += n
        lb = L and L["blocks"].get(bid)
        if lb:
            assert len(lb["layer"]) == len(p), (bid, len(lb["layer"]), len(p))
            code = np.zeros(len(p), dtype=np.uint8)
            for k, (l, pc) in enumerate(zip(lb["layer"], lb["piece"])):
                conf = L["pieces"].get(str(pc), {}).get("conf", 0) if pc is not None else 0
                if l is not None and conf >= 0.3: code[k] = l + 2
            code = code[np.concatenate(order)]
            idx[bid]["gl"] = base64.b64encode(gzip.compress(code.tobytes(), 9, mtime=0)).decode()
            own = lb.get("numbering") == "this block only"      # the 10 mm test blocks: numbered on their own, no wrapper layer
            idx[bid]["gl_own"] = own
            idx[bid]["gl_wrap"] = None if own else L.get("wrapper_layer")
    raw = np.concatenate(parts).tobytes()
    json.dump({"format": "hx-pack/1", "source": d.get("source"), "scale": SCALE, "count": at, "blocks": idx,
               "layers": L and {"what": "gl: HerculeX's whole-sheet layer number + 2 per point (0: none or unsure)", "status": L.get("status"), "wrapper_layer": L.get("wrapper_layer")}},
              open(out + ".json", "w"), separators=(",", ":"))
    open(out + ".b64.txt", "w").write(base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode())
    print(len(idx), "blocks,", at, "points,", len(raw), "bytes raw")


if __name__ == "__main__":
    a = sys.argv[2:]
    lay = None
    if "--layers" in a: i = a.index("--layers"); lay = a[i + 1]; a = a[:i] + a[i + 2:]
    main(sys.argv[1], a, lay)
