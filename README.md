# vesuvius-unbound

A little snail solving the Vesuvius Challenge: reading a rolled-up, carbonised Herculaneum scroll from its CT scan without opening it.

This repository starts with one tool, the **Scroll 3D workbench**. More will be added as the work goes on.

![The workbench: traced strands and fibre bodies over the scan, with the outer layers lifted](docs/workbench.jpg)

## Help check fibre joins

**Open the workbench: https://escargot-studio.github.io/vesuvius-unbound/apps/workbench/**

No sign-up is needed to look around. Use **Explore (View only)** to look around, or **Workbench (Audit)** to check joins in 3D, then press **Send through GitHub** at the bottom of the page to send your answers as a GitHub issue. Votes are added up once a night; a join only counts as checked when enough careful voters agree, and nothing changes the data automatically. Guide: [How to use the workbench](https://escargot-studio.github.io/vesuvius-unbound/apps/workbench/howto.html). Rules: [community/README.md](community/README.md). Thank you to everyone in [CONTRIBUTORS](community/CONTRIBUTORS.md).

## The workbench in one paragraph

A model (AFV V2) traced the scan of PHerc. 1545 into short strands, each one a piece of a papyrus fibre. Nobody has yet joined them into long fibres or said which turn of the roll each strand sits on. The workbench shows a small block of the scroll's outer edge in 3D: the strands drawn over the raw scan, a peel that lifts strands from the outer edge inwards, and the joins a simple rule would make (nearest facing end of the same direction within 0.37 mm and a 30 degree cone). A person can check each join against the scan and label strands by turn, working from the edge in. A join between two strands with different turn labels is a jump between sheets.

## Running it

It is a static page. From the repository folder:

```
cd apps/workbench
python3 -m http.server 8000
```

Then open `http://localhost:8000`. The page loads three.js from a public CDN, so it needs an internet connection. Answers, labels and pencil notes are kept in your own browser only.

## What is here

| Path | What it holds |
| --- | --- |
| `apps/workbench/` | The page (`index.html`, `v3d.js`, `block.js`) and the data of edge block 1 in `blk/b0/`: the strands and joins (`block.json`), scan slices (`.jpg`) and fibre bodies (`bodies.json`). |
| `community/` | The nightly vote tally (`tally.py`), its output (`tally.json`), the contributor list, and the maintainer's overrides. |
| `contributions/` | Vote files sent by pull request. |
| `tools/prep_block.py` | Builds a block from the public fibre set and scan. |
| `tools/block_grow.py` | Grows each strand into a "fibre body" through the bright papyrus around it. |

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
  - the fibre set: AFV V2 fibres, `praveenperera/afv-v2-fibers` on Hugging Face, CC BY-NC 4.0.
- **Votes** sent by contributors (issues labelled `votes`, `contributions/`, `community/tally.json`): CC BY-NC 4.0, credited to each contributor's GitHub name.
- Fibre bodies and joins here are our own estimates made from those sources. They are not ground truth.

## Related work

VC3D, in the Vesuvius Challenge's `villa` repository, is the community's desktop tool for viewing and segmenting scroll volumes. This workbench is a small browser page with a narrower job: checking fibre joins and labelling turns on one block at a time.
