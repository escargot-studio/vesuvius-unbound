# vesuvius-unbound

A little snail working on the Vesuvius Challenge: reading a rolled-up, carbonised Herculaneum scroll from its CT scan without opening it.

## Updated recently

### Carbon-on-carbon holotomography for ink detection

Can X-rays taken at different detector distances reveal writing on carbonised papyrus? We combined four scans of PHerc. 175A and traced a possible C in ten sections.

![Ten sections of a possible C at two depths, using all viewing angles and edge-on views](research/carbon-to-carbon-detection-holotomography/figures/c-curve.png)

The upper arm stood out against ten comparison patches when viewed nearly edge-on. The contrast didn’t follow the whole curve, and combining four distances showed no clear advantage over 6 m alone. We still can’t confirm whether the mark contains ink.

[**Explore the illustrated research**](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/) · [Methods, data and tutorial](research/carbon-to-carbon-detection-holotomography/)

## 3D Workbench

![The 3D Workbench: fibre bodies over two scan cuts of PHerc. 1545](docs/explore.jpg)

### Explore 54 blocks in 3D

**Open it: https://escargot-studio.github.io/vesuvius-unbound/apps/workbench/**

Nothing to install and no sign-up. Turn a block, zoom in, switch the scan cuts and colours, and tap a strand to pick it out. Guide: [How to use it](https://escargot-studio.github.io/vesuvius-unbound/apps/workbench/howto.html).

Built on community work: the AFV v2 fibres (Qual's model, praveenperera's fibre set) and the HerculeX whole-scroll sheet (brak's unwrap, made with adam's HerculeX). See [Licences and credits](#licences-and-credits).

## What's new in the Workbench

- **Scroll Overview with the bands** (10 Dec): the whole of PHerc. 1545 in 3D as height bands. Pick a band, and a band we have laid out shows the blocks we plan to cut it into; tap a block, or type its number, to read its size, ring and tags. Colour the blocks by papyrus, ring or tags.
- **New view tools**: Fit, Slide and a Loupe on the 3D view, and the camera's quick views (Whole, Side on, Outside) beside them.
- **54 blocks instead of one.** Step through them with the arrows by the block name in the header (`1 / 54`), or type a number. Block 1 is the first; the rest follow from the outer surface inwards. Your view settings come with you from block to block.
- **HerculeX layers.** A whole-scroll sheet made by others is laid over the fibres in every block, and Minority Report mode now peels by its layers.
- **Slice viewer on every block**, with the HerculeX layers drawn on the cut.
- **HerculeX whole sheet**: a new page that unrolls the whole sheet of PHerc. 1545, with the traced fibres riding along on one piece.
- **The wrapper**: where the HerculeX sheet follows the thin sleeve around the scroll (not papyrus), it is labelled "wrapper", drawn pale and left out of the peel. "Hide the wrapper" takes it out of the view.

## What you are looking at

A model (AFV v2) traced the scan of PHerc. 1545 into short strands, each one a piece of a papyrus fibre. The page shows small blocks, about 2 x 2 mm each, from the outer part of the roll: every traced strand in a block, a "fibre body" grown around each strand from the bright papyrus in the scan, and two cuts through the raw scan to check them against.

Joining these strands into long fibres, and saying which turn of the roll each one sits on, is what it takes to unroll the scroll on a computer. The blocks are a place to look closely at that problem, next to the community's automatic answer to it (the HerculeX sheet).

## Minority Report mode

![Minority Report mode: the outer layers lifted off the block](docs/peel.jpg)

Flip the switch on the right and the block peels open from the outer edge inwards, one layer at a time, so you can see the sheets underneath. The Peel and Spread sliders take over from there.

### HerculeX layers

![HerculeX layers in Minority Report mode: the outer layers lifted, the HerculeX sheet see-through over the fibres](docs/herculex-layers.jpg)

When you switch Minority Report mode on, the page loads the **HerculeX sheet** for that block and shows it see-through over the fibres. The HerculeX sheet is one surface that follows the papyrus through every wrap of the scroll, made automatically by brak with adam's open tool HerculeX. Each time it passes through the block is one **HerculeX layer**; layer 1 is the outermost.

Inside the Peel box:

- **Peel outer layers** (`-` and `+`) lifts whole HerculeX layers, the outermost first. Each strand goes with the layer it lies on.
- **Show HerculeX layers** turns the see-through sheet on or off, with its own opacity slider. Its (i) button explains the layers and gives the credit.
- **Hide the wrapper** takes the wrapper (the sleeve around the scroll, not papyrus) and the strands traced on it out of the view.
- **Real bodies for peeled layers** (block 1 only for now) shows coarse bodies grown from the scan for the strands you peel. Tap a strand to load its real body and its neighbours'.

Colours "by HerculeX layer" gives each layer its own colour. The HerculeX sheet is an automatic estimate, rough in places: its own notes say the wrap order is exact inside one height part and only approximate where height parts join. A strand's layer here is a best guess.

## Slice viewer

The **Slice viewer** tab steps through the raw scan of the yellow box slice by slice, like a CT viewer, on every block. It shows the box as a solid you can cut and sweep, the way the official renders sweep a cut through a scroll. The cut face shows the scan at full detail (one pixel per 9.4 µm voxel), and a flat view shows the cut as a plain picture. Look for the textures seen in the scrolls that have been read: fibres, voids, mineral specks, cracks, crackle.

![Slice viewer: the scan of one block cut away, with the HerculeX layers as lines on the flat view](docs/slice.jpg)

Tick **Show HerculeX layers** to draw each HerculeX layer as a coloured line where the sheet crosses the cut, in 3D and on the flat view, with a key. Move the cut and check the lines against the papyrus you can see in the scan.

## HerculeX whole sheet

The **HerculeX whole sheet** tab shows brak's HerculeX sheet of the whole of PHerc. 1545: about 10,400 cm² of papyrus, about 11 m long if laid flat. ![The HerculeX sheet half unrolled: the long end on top, the short end in its own strip below](docs/unroll.jpg)

Press **Unroll** (or drag the slider) to watch it come off the roll. The sheet is like a long ribbon folded in half and rolled up from the fold, so two ends come off at once: the long one (about 8 m) on top, the short one (about 3 m) in its own strip below.

One piece of about 19 x 10 mm has the real scan painted on, and the AFV v2 fibres that lie on it ride along as the sheet unrolls (yellow: horizontal fibres, blue: vertical). **Go to it** takes you there. You can also step along the sheet's 120 stretches, show only some of them, and cut it at a height to see the spiral from above. What is drawn is thinned for the browser (about one point every 1.2 x 1.8 mm).

## Scroll Overview

The **Scroll Overview** tab shows the whole scroll as faint outlines, one per height band. Pick a band in the list or tap its outline. The band at heights 5,700 to 6,700 (scan slices) is laid out by our fibre-flow method: rings that follow the papyrus layers, cut into pieces of about the same volume, with corner blocks where the sheet folds. Tap a block, or type its number, to light it up and read its size, ring and tags; **See inside** hides the rings outside it. **Earlier pilots** shows the older view with the 54 blocks at the tip and the first test slices. The address keeps your choice, for example `blocks.html?band=z5700-6700&block=68`.

## Mock audit mode

![Mock audit mode: one join, five answers](docs/audit.jpg)

The **Audit joins (Mock)** tab is a preview of a planned feature. It walks you through the places where two traced strands could join, and asks whether they are the same fibre. Try it out: your answers stay in your own browser and are not sent anywhere.

## More to come

Loading a block or fibre set of your own to view in 3D, and a working audit mode, as the work goes on. If you would like to look at a block of your own choosing, say so in an issue.

## Running it on your own computer

It is a static page. From the repository folder:

```
cd apps/workbench
python3 -m http.server 8000
```

Then open `http://localhost:8000`. The page loads three.js from a public CDN, and every block but block 1 from the Hugging Face dataset [sannya1803/vesuvius-unbound-blocks](https://huggingface.co/datasets/sannya1803/vesuvius-unbound-blocks), so it needs an internet connection. Mock audit answers are kept in your own browser only.

## What is here

| Path | What it holds |
| --- | --- |
| `apps/workbench/` | The page (`index.html`, `v3d.js`, `block.js`, `nav.js`, plus one file per feature: `blocks.js` the block stepper, `sheets.js` the layer peel, `hxsheet.js` the HerculeX layers, `scan3d.js` the Slice viewer, `blocks.html` with `scrollview.js` the Scroll Overview and its data in `scroll/`), the guide (`howto.html`), and the data of block 1 in `blk/b0/`: the strands (`block.json`), scan slices (`.jpg`), fibre bodies (`bodies.json`), real bodies (`wraps/`) and the scan of the yellow box (`scan3d.jpg`). The other 53 blocks are in the [Hugging Face dataset](https://huggingface.co/datasets/sannya1803/vesuvius-unbound-blocks). |
| `apps/workbench/blk/hx-all.*` | The HerculeX sheet cut to each of the 54 blocks (packed, gzip in base64). |
| `apps/workbench/herculex.html`, `herculex/` | The HerculeX whole sheet page and its data: the sheet thinned into 120 stretches, the scan-painted piece and the fibres on it. |
| `tools/prep_block.py` | Builds a block from the public fibre set and scan. |
| `tools/block_grow.py` | Grows each strand into a fibre body through the bright papyrus around it. |
| `tools/fetch_block_scan.py` | Downloads the scan around a whole block. |
| `tools/grow_wraps.py` | Grows coarse real bodies for every strand, one file per wrap (`blk/b0/wraps/`). Reads the automatic sheet labels in `sheets.json`. |
| `tools/prep_scan3d.py` | Cuts the scan of the yellow box for the Slice viewer tab (`scan3d.jpg`, `scan3d.json`). |
| `tools/hx_blocks.py`, `tools/pack_hx_blocks.py` | Cut the HerculeX sheet to each block and pack it for the page. |
| `tools/herculex_pack.py`, `tools/herculex_patch.py` | Thin the HerculeX sheet for the whole sheet page, and paint the scan onto one piece of it. |

## Rebuilding block 1

You need Python with `numpy`, `scipy`, `scikit-image`, `pillow` and `requests`, and the band file `PHerc1545/validation/band_z1280-1792.fibrs.afv` from the fibre set.

```
SITE=apps/workbench C0=5008,2096,1600 NIN=-0.65,0.76 \
  python3 tools/prep_block.py band_z1280-1792.fibrs.afv ct_cache out page preview 60
python3 tools/block_grow.py apps/workbench/blk/b0 ct_cache
```

`C0` is the block centre in scan voxels and `NIN` points from the edge into the roll. The scripts are working research code: they do the job, and they are not tidy.

## Licences and credits

- **Carbon-on-carbon study** — [MIT](research/carbon-to-carbon-detection-holotomography/LICENSE) for original code and documentation. The scan-derived figures and measurements remain [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). See [study credits](research/carbon-to-carbon-detection-holotomography/#licence-and-credits).
- **Workbench code** (the page and the scripts): CC BY-NC 4.0, see `LICENSE`. Non-commercial use only, with credit to escargot-studio. Versions published under MIT before 23 December 2026 stay under MIT.
- **Data and pictures derived from the scan, the fibre set or the HerculeX sheet** (everything in `blk/`, `herculex/` and `docs/`, and the block dataset): CC BY-NC 4.0, the licence of their sources. Non-commercial use only, with credit to:
  - the scan: Vesuvius Challenge, PHerc. 1545, volume 20250821151648 (9.362 µm), CC BY-NC 4.0;
  - the fibres: AFV v2, Qual's fibre model, run by praveenperera (`praveenperera/afv-v2-fibers` on Hugging Face), CC BY-NC 4.0;
  - the HerculeX sheet: brak's whole-scroll unwrap of PHerc. 1545 ([`broekzak/herculex_sheets`](https://huggingface.co/datasets/broekzak/herculex_sheets) on Hugging Face, `PHerc1545-hx6-20250821151648`), CC BY-NC 4.0, made with adam's open tool [HerculeX](https://github.com/adambetka2/HerculeX) (MIT). It is shown here cut to our blocks and thinned; the sheet and the method are theirs, not ours.
- Fibre bodies and real bodies here are our own estimates made from those sources. They are not ground truth.

## Related work

VC3D, in the Vesuvius Challenge's `villa` repository, is the community's desktop tool for viewing and segmenting scroll volumes. HerculeX is a whole-scroll unwrapper and ink reader. This page is a small browser view with a narrower job: looking closely at the traced fibres in small blocks, next to the HerculeX sheet.
