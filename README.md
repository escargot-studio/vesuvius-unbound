# vesuvius-unbound

A little snail working on the Vesuvius Challenge: reading a rolled-up, carbonised Herculaneum scroll from its CT scan without opening it.

This repository starts with one tool, the **3D Workbench**. More will come as the work goes on.

![The 3D Workbench: fibre bodies over two scan cuts of PHerc. 1545](docs/explore.jpg)

## Explore this block in 3D

**Open it: https://escargot-studio.github.io/vesuvius-unbound/apps/workbench/**

Nothing to install and no sign-up. Turn the block, zoom in, switch the scan cuts and colours, and tap a strand to pick it out. Guide: [How to use it](https://escargot-studio.github.io/vesuvius-unbound/apps/workbench/howto.html).

Built on the community AFV v2 fibres (Qual's model, praveenperera's fibre set).

## What you are looking at

A model (AFV v2) traced the scan of PHerc. 1545 into short strands, each one a piece of a papyrus fibre. The page shows one small block, about 2 x 2 mm, from the outer edge of the roll: every traced strand in it, a "fibre body" grown around each strand from the bright papyrus in the scan, and two cuts through the raw scan to check them against.

Nobody has yet joined these strands into long fibres, or said which turn of the roll each one sits on. Doing that across the whole scroll is what it takes to unroll it on a computer. This block is a place to look closely at the problem.

## Minority Report mode

![Minority Report mode: the outer layers lifted off the block](docs/peel.jpg)

Flip the switch on the right and the block peels open from the outer edge inwards, one layer at a time, so you can see the sheets underneath. The Peel and Spread sliders take over from there.

### Peel by sheet

Inside the Peel box, "Peel outer layers" lifts whole wraps of the roll, the outermost first, instead of lifting by depth. Each strand's wrap comes from an automatic sheet labelling of our own. It is unchecked, and about 6 in 10 strands are marked disputed, meaning the labelling was not sure of their wrap (the (i) button gives the counts). The layers you peel show their **real bodies**: coarse bodies grown from the scan for every strand in the block, loaded only when you ask and kept in your browser's cache. Tap a strand to load its real body and its neighbours'.

## Scan textures

The **Scan textures** tab shows the raw scan of the yellow box as a solid you can cut and sweep, the way the official renders sweep a cut through a scroll. The cut face shows the scan at full detail (one pixel per 9.4 µm voxel), and a flat view shows the cut as a plain picture. Look for the textures seen in the scrolls that have been read: fibres, voids, mineral specks, cracks, crackle.

## Mock audit mode

![Mock audit mode: one join, five answers](docs/audit.jpg)

The **Audit joins (Mock)** tab is a preview of a planned feature. It walks you through the places where two traced strands could join, and asks whether they are the same fibre. Try it out: your answers stay in your own browser and are not sent anywhere.

## More to come

More blocks, loading a fibre set of your own to view in 3D, and a working audit mode, as the work goes on. If you would like to look at a block of your own choosing, say so in an issue.

## Running it on your own computer

It is a static page. From the repository folder:

```
cd apps/workbench
python3 -m http.server 8000
```

Then open `http://localhost:8000`. The page loads three.js from a public CDN, so it needs an internet connection. Mock audit answers are kept in your own browser only.

## What is here

| Path | What it holds |
| --- | --- |
| `apps/workbench/` | The page (`index.html`, `v3d.js`, `block.js`, `nav.js`), the guide (`howto.html`), and the data of edge block 1 in `blk/b0/`: the strands (`block.json`), scan slices (`.jpg`), fibre bodies (`bodies.json`), automatic sheet labels (`sheets.json`), real bodies per wrap (`wraps/`) and the scan of the yellow box (`scan3d.jpg`). |
| `tools/prep_block.py` | Builds a block from the public fibre set and scan. |
| `tools/block_grow.py` | Grows each strand into a fibre body through the bright papyrus around it. |
| `tools/fetch_block_scan.py` | Downloads the scan around a whole block. |
| `tools/grow_wraps.py` | Grows coarse real bodies for every strand, one file per wrap (`blk/b0/wraps/`). Reads the automatic sheet labels in `sheets.json`. |
| `tools/prep_scan3d.py` | Cuts the scan of the yellow box for the Scan textures tab (`scan3d.jpg`, `scan3d.json`). |

## Rebuilding block 1

You need Python with `numpy`, `scipy`, `scikit-image`, `pillow` and `requests`, and the band file `PHerc1545/validation/band_z1280-1792.fibrs.afv` from the fibre set.

```
SITE=apps/workbench C0=5008,2096,1600 NIN=-0.65,0.76 \
  python3 tools/prep_block.py band_z1280-1792.fibrs.afv ct_cache out page preview 60
python3 tools/block_grow.py apps/workbench/blk/b0 ct_cache
```

`C0` is the block centre in scan voxels and `NIN` points from the edge into the roll. The scripts are working research code: they do the job, and they are not tidy.

## Licences and credits

- **Code** (the page and the scripts): MIT, see `LICENSE`.
- **Data and pictures derived from the scan or the fibre set** (everything in `blk/` folders and `docs/`): CC BY-NC 4.0, the licence of their sources. Non-commercial use only, with credit to:
  - the scan: Vesuvius Challenge, PHerc. 1545, volume 20250821151648 (9.362 µm), CC BY-NC 4.0;
  - the fibres: AFV v2, Qual's fibre model, run by praveenperera (`praveenperera/afv-v2-fibers` on Hugging Face), CC BY-NC 4.0.
- Fibre bodies, real bodies and sheet labels here are our own estimates made from those sources. They are not ground truth.

## Related work

VC3D, in the Vesuvius Challenge's `villa` repository, is the community's desktop tool for viewing and segmenting scroll volumes. This page is a small browser view with a narrower job: looking closely at the traced fibres in one block.
