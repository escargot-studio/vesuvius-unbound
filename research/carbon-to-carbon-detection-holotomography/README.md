# Carbon-on-carbon holotomography for ink detection on the Herculaneum scrolls

[**Read the full research report**](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/) · [Read on GitHub](./study.md) · [Original report PDF](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/carbon-on-carbon-holotomography.pdf)

Sannya Dang · 31 December 2026 · [DOI 10.5281/zenodo.25851610](https://doi.org/10.5281/zenodo.25851610)

[**Download the revised manuscript v1.1**](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/carbon-on-carbon-holotomography-v1.1.pdf) · 24 pages · 1 January 2027

This edition clarifies how we selected candidate ink locations and places the tutorial after the references. The measurements and conclusions are unchanged.

## Introduction

How do you spot carbon ink on a sheet of papyrus that has itself turned to carbon? [Texture recognition](https://www.nature.com/articles/s41598-026-58467-1) can reveal writing inside a rolled scroll, but coarser scans lose some of the fine detail it relies on.

We tried another approach on the Herculaneum scroll [**PHerc. 175A**](https://scrollprize.org/data_browser/PHerc0175A). As X-rays travel beyond the scroll, details can grow sharper or fade. Could combining images recorded at [**0.9, 3, 6 and 10 metres**](https://scrollprize.org/pdf/main-v2.pdf#page=40) reveal a stroke that a single distance misses?

**Preliminary finding.** One possible stroke stood out when viewed nearly edge-on. Combining all four distances showed no clear advantage over 6 m alone.

## Can we follow this C in the X-rays?

A texture reader spotted a possible C on one winding of the scroll. We traced its shape in ten sections and asked whether each one stood out from the paper beside it.

![Ten sections of the C compared at two depths using all angles and edge-on views. Section 8 stays blue in every panel.](figures/c-curve.png)

*The grey background shows the reader’s prediction. The coloured strips show our X-ray measurements. Orange means consistently stronger contrast than nearby paper, blue means weaker, and grey means mixed.*

Start at **1** and follow the curve to **10**. The upper arm (1–2) stays orange in all four panels. At the lower bend, **8** stays blue. Even when we looked along the sheet at two different depths (right), the signal broke up.

**One arm stood out. We couldn’t trace the whole C or confirm that it was ink.**

**What does “sideways” mean?**

<a href="figures/viewing-angle.svg"><img align="left" width="420" src="figures/viewing-angle.svg" alt="Face-on and edge-on X-rays at a papyrus surface. The 85° beam is 5° above the paper."></a>

The dashed teal line points straight out of the papyrus at the spot we measured. We call it the **normal**. A face-on beam follows that line (0°). An edge-on or “sideways” beam runs almost along the sheet (80–90° from the normal, or 0–10° from the surface).

The drawing holds one small patch still. In the scanner the scroll rotated. Because the sheet curves, different parts of the C came into edge-on view at different times.

<br clear="left">

## Comparing the C with unmarked papyrus

We compared the upper arm with ten patches on the same winding where we saw no obvious writing. We viewed each patch nearly edge-on and repeated the comparison using two separate halves of the scan. The first panel in each row shows the upper arm. Compare the **black strip** with the **two cyan strips** beside it. Red means stronger contrast than the nearby paper. Blue means weaker.

**Blank · Five possible without-ink patches**

![A red band crosses the upper arm of the C, compared with five quiet patches on the same winding](figures/blank.png)

**Blank Difficult · Five patches with ridges, cracks or crossing fibres**

![The same upper arm beside five difficult patches on the same colour scale. A strong blue band crosses D4.](figures/blank-difficult.png)

The upper arm had the strongest positive contrast in both halves of the scan. At the selected depth, it scored **+343.7** against **+49.5** for the strongest quiet patch and **+44.1** for the strongest difficult patch. But the red band extends beyond the black outline, so the signal may come from a larger feature in the paper.

**Did the extra distances help?** The 6 m scan alone scored **+353.8** on the same arm. Combining four distances showed no clear advantage in this test.

<details>
<summary>Compare all ten patches and see how the scores change with depth</summary>

![Upper-arm contrast compared with ten patches at the chosen depth and each patch’s strongest depth](comparison.png)

</details>

## Did the pattern hold up elsewhere?

![Four possible letters at the same scale, from left to right C, Λ, Π and Τ](figures/candidates.png)

*The four shapes we selected from the texture reader, shown at the same scale. Each square spans 5.24 mm. The white bars represent about 1 mm.*

- **Λ** did not consistently stand out more than quiet papyrus.
- **Π** lacked the edge-on views we used for the C.
- **Τ** had a repeatable upper band, but the scan missed much of the stem.

We chose the angle and depth after inspecting the C. None of the four shapes has independently confirmed ink, and neither comparison set is known to be blank. These results tell us where contrast appeared. We still need a way to distinguish ink from fibres, folds and neighbouring sheets.

## What would help next?

### Essential · A way to verify ink

We need to pair **independently confirmed ink strokes and nearby bare papyrus** with X-rays of the same area taken at several detector distances. Either of the following would let us run that test.

#### 1. Confirmed writing in the four-distance band of PHerc. 175A

Our first choice is a set of labelled patches within the overlap of these [133 keV acquisitions](https://scrollprize.org/data_browser/PHerc0175A).

| Detector distance | Run ID | Recorded pixel spacing |
| --- | --- | --- |
| 0.9 m | `20250511224320` | 8.654 µm |
| 3 m | `20250511231215` | 8.552 µm |
| 6 m | `20250511234117` | 8.414 µm |
| 10 m | `20250512001041` | 8.232 µm |

Either of these formats would let us locate the marks in the scan.

- Stroke outlines or points in **(x, y, z)** voxel coordinates in the 116 keV reference CT, volume `20250521115057`, level 0, 8.640 µm per voxel.
- An annotated surface image or ink mask with the sheet ID and a mesh or coordinate map linking its pixels to the CT.

For each label, we’d want to know how it was verified and how precisely it can be located. Our first reconstruction used HA detector rows 352–831 inclusive, counting from zero. Those row numbers refer to the detector. We can use CT coordinates to check coverage even for marks outside that first crop.

#### 2. A labelled region on another scroll scanned at multiple distances

A second option is any scroll with confirmed writing in an area imaged at two or more detector distances with matching rotation angles.

- **Location** — scroll ID, acquisition IDs and the annotated region mapped to the scan.
- **Reconstruction inputs** — raw projections, flat and dark frames, recorded angles, beam energy, detector distances, pixel spacing and panel geometry. Links to existing files would suffice.

The most informative examples would include faintly textured strokes and verified bare areas with ridges, cracks or crossing fibres. With either dataset, we could test whether combining distances recovers more confirmed strokes than texture recognition or the best single distance at the same false-alarm rate. We’d keep scan quality comparable and reserve some labelled patches for the final test.

### High priority · Original images and calibration records

- **Unbinned projections, if preserved.** The four runs above carry the label `binmean2`. Frames saved before averaging, at roughly 4.1–4.3 µm per pixel, would let us test what detail was lost by combining neighbouring pixels. We don’t know whether those frames were saved.
- **Sharpness and noise measurements at each distance.** A sharp-edge reference shows how much the imaging system blurs a boundary. Repeated X-rays of the scroll at the same angle, distance and exposure settings show how much the reading varies when the subject stays still.
- **Exposure and beam records.** Exposure times and beam intensity would help us compare four distances with repeated images at one distance for the same total exposure.

These checks would help explain why the four-distance result looked so similar to 6 m alone. Our main test would still compare methods at the scan quality available today.

## Read the study

[Read the full report on GitHub](./study.md) or [open the interactive report](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/). It includes the equations, six figures, limitations, data sources and an offline tutorial.

[Download the example data and Python script](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/saved-comparisons.zip) to reproduce the comparisons from saved measurements. The example does not reconstruct the raw scans.

## References and data

- **Ink texture and scan resolution.** Angelotti et al. (2026), [ink detection from surface topography](https://www.nature.com/articles/s41598-026-58467-1) and [comparison of detector distances for PHerc. 175A](https://scrollprize.org/pdf/main-v2.pdf#page=40).
- **Carbon-on-carbon imaging.** Coindreau, Vignoles and Cloetens (2003), [3D imaging of carbon–carbon composites](https://doi.org/10.1016/S0168-583X(02)01693-2). This materials study inspired the question.
- **Phase retrieval.** Lohse et al. (2020), [a phase-retrieval toolbox for X-ray holography](https://journals.iucr.org/s/issues/2020/03/00/fv5118/index.html). The illustrated report describes our implementation and assumptions.
- **Scan and sheet geometry.** [PHerc. 175A scan catalogue](https://scrollprize.org/data_browser/PHerc0175A) and [ArcheyChen’s first-pass winding maps](https://github.com/ArcheyChen/herculaneum-first-pass-sheets).
- **Carbonised test sample.** Seiler et al. (2026), [model scroll study, §3.4 and Figure 6](https://doi.org/10.1371/journal.pone.0353485) and [associated NIST data](https://doi.org/10.18434/mds2-4227).

## Licence and credits

The original study code and documentation by escargot-studio are licensed under the [MIT License](LICENSE). The scan-derived images and measurements, including the figures embedded in the report and the example tables, remain under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The MIT licence does not cover those materials or third-party content.

Scan credit: Angelotti, Parsons, Johnson et al., [Vesuvius Challenge – CT Scans of Herculaneum Papyri, PHerc. 175A](https://scrollprize.org/data_browser/PHerc0175A). Winding maps: [ArcheyChen, first-pass sheets v1.0.0](https://github.com/ArcheyChen/herculaneum-first-pass-sheets), made with [Sheetwalk](https://github.com/musicowololo-source/sheetwalk) and [SharpMeow’s Lasagna direction fields](https://huggingface.co/datasets/SharpMeow/pherc0175a-lasagna). We aligned and reconstructed the projections, sampled the sheet surfaces and produced the predictions, annotations, heatmaps and comparison scores. The source creators do not endorse these interpretations.
