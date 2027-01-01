# Carbon-on-carbon holotomography for ink detection on the Herculaneum scrolls

[Overview](README.md) · [Interactive report with detector diagram](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/) · [Worked example](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/saved-comparisons.zip)

Sannya Dang · [Manuscript v1.1 (PDF, 24 pages)](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/carbon-on-carbon-holotomography-v1.1.pdf)

## Abstract

The Vesuvius Challenge aims to read the Herculaneum scrolls without physically unrolling them. Heat from the eruption of Mount Vesuvius left the papyrus fragile and carbonised. Even when X-ray scans reveal individual sheets, carbon ink absorbs X-rays much like the charred fibres beneath it. We asked whether combining scans taken at different detector distances could make possible writing stand out more clearly.

For scroll PHerc. 175A, we aligned 133 keV X-ray projections acquired at 0.9, 3, 6 and 10 m. We used a fixed phase-to-absorption ratio to reconstruct the same sheet region from all four distances and from 6 m alone.

Viewed nearly edge-on, part of one candidate showed stronger contrast than all ten comparison patches in both halves of the scan. We chose the angle and depth after inspecting the candidate. The contrast varied along the proposed stroke, and a second candidate did not consistently stand out from nearby papyrus.

The four-distance and 6 m reconstructions agreed on all 20 edge-on classifications along the first candidate. These preliminary results show no clear advantage from combining distances under this model. Further work with verified ink strokes and bare papyrus is needed to establish whether the contrast is reproducible and specific to ink.

The candidate ink locations were selected from the predictions of an existing texture-based ink detection workflow as the most promising areas in which to test our hypothesis. None has been independently confirmed as ink.

## 1. Introduction

### 1.1 Finding the writing inside a closed scroll

Imagine tracing a single sheet of papyrus through hundreds of tightly wound layers, then laying it flat on a computer screen. You can follow the grain of the fibres and see where the sheet has split. Where are the letters?

That question lies at the heart of the [Vesuvius Challenge](https://scrollprize.org/faq). In AD 79, the eruption of Mount Vesuvius carbonised the papyrus scrolls at Herculaneum. The heat preserved the rolls in a form so fragile that opening them by hand can destroy the writing. X-ray computed tomography (CT) lets us follow the sheets inside a sealed roll and virtually unroll them. Finding the ink is a separate problem.

A scribe writing with soot ink left carbon-rich strokes on a sheet that would itself become rich in carbon. The ink and the charred papyrus can absorb X-rays so similarly that a line of writing almost disappears against the sheet.

![A closed scroll, one layer outlined in a CT slice and the flattened sheet](figures/unwrapping.svg)

*Virtual unwrapping (schematic). A CT slice cuts across the roll at the dashed line. Software follows the highlighted arc through successive slices. Each arc becomes a row of the flat map, preserving the order of points along the sheet.*

| A · Papyrus texture from CT | B · Ink reader prediction |
| --- | --- |
| ![Crossed papyrus fibres](figures/papyrus-ct.png) | ![The reader highlights a possible stroke in the same patch](figures/reader-prediction.png) |

*Same patch of PHerc. 175A, winding 85. In A, look just left of centre among the vertical fibres. In B, a texture-based reader highlights a curved mark there. Brightness in B represents the reader’s prediction. Whether the mark is ink remains unknown. These images guided site selection before the four-distance experiment.*

### 1.2 What texture reveals, and what gets lost

One successful approach is to [recognise how ink changes the texture](https://scrollprize.org/tutorial5) of the papyrus. On parts of PHerc. Paris. 4, also known as Scroll 1, dried ink forms a slightly raised network of fine cracks that resembles dried mud. A machine-learning model can learn to recognise this pattern and subtler changes in the fibres by comparing small patches of a CT scan with known examples of writing.

[Two scans of Paris 4](https://scrollprize.org/pdf/main-v2.pdf#page=11) show why the level of detail matters. The 2023 Grand Prize team recovered text from a scan with a pixel size of 7.91 µm. In a later scan at 2.4 µm, some deposits are clear enough to trace directly in three dimensions. The two studies also used different imaging and analysis methods, so the comparison cannot isolate the effect of pixel size alone.

Consider a surface feature 20 µm across. At 2.4 µm per pixel, it spans about eight pixels. At 8 µm per pixel, it spans only two or three. A fine crack and the raised material on either side may blend together. At the [7–9 µm sampling](https://scrollprize.org/from_ash_to_text) found in many scroll scans, a broad stroke can remain detectable even as the texture that helps identify it becomes harder to distinguish from a papyrus fibre.

### 1.3 Looking for another signal in the X-rays

Our search for a way to see carbon on carbon led us to a problem in aerospace materials. NASA used [reinforced carbon–carbon](https://ntrs.nasa.gov/api/citations/20020041495/downloads/20020041495.pdf#page=6) on the Space Shuttle’s nose cap and the leading edges of its wings. In this family of materials, carbon surrounds and binds carbon fibres. How can an X-ray show where the fibre ends and the surrounding carbon begins?

In 2003, O. [Coindreau and colleagues](https://www.sciencedirect.com/science/article/abs/pii/S0168583X02016932) used X-ray holotomography to map differences in density inside a carbon–carbon composite. In some cross-sections they could see a denser coating around individual fibres. The thinnest deposit escaped detection. Their images sampled the material at 0.7 µm per pixel, more than ten times finer than our scroll images.

The analogy gave us a question. Soot ink was already rich in carbon when the scribe wrote. Heat from the eruption then carbonised the papyrus fibres. Could the way soot settled on those fibres leave a density pattern that we can still see?

### 1.3.1 What survived on the carbonised papyrus?

[High-resolution images of a Herculaneum fragment](https://scrollprize.org/from_ash_to_text) show plant cells with walls surrounding hollow spaces. Even after carbonisation, a single fibre can present the X-ray beam with several sharp changes in density. A bright edge could come from the papyrus itself.

Does ink at least sit above the fibres? Researchers [mapped the surface](https://www.nature.com/articles/s41598-026-58467-1) of three opened Herculaneum papyri with an optical microscope. Across 14 areas, the median surface height was higher on the ink in nine and lower in five. These differences describe the uneven surface. They cannot tell us how thick the ink was.

That leaves us with a practical question. If we follow a possible pen stroke across several fibres, does the X-ray signal follow the stroke or keep running along the fibres?

### 1.3.2 What four distances can tell us

As X-rays pass through a sheet, some parts of the wave fall slightly behind others. This is called a phase shift. As the wave travels beyond the sheet, the shifted parts interfere, creating bright and dark fringes. Moving the detector changes those fringes.

Multi-distance X-ray holotomography uses those changes to estimate the phase shift from each viewing angle. Combining the angles gives us a three-dimensional map of how densely electrons are packed in the material.

We chose a band of [PHerc. 175A](https://scrollprize.org/data_browser/PHerc0175A) scanned at four detector distances of approximately 0.9, 3, 6 and 10 metres. The four scans have pixel sizes between 8.232 and 8.654 µm. This gives us a way to ask whether changes across distances reveal a trace of deposited material where fine texture is hard to resolve.

A fibre, a fold or contact with the next sheet can also produce a strong, repeatable signal. The question is whether combining distances helps us distinguish writing from these ordinary features more reliably than a single distance can. That question remains open.

![Four detector positions at 0.9, 3, 6 and 10 metres, with 6 metres highlighted](figures/detector-positions.svg)

*Four detector positions, shown schematically. The highlighted position is 6 m.* [Change the detector distance](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/#detector)

## 2. Research question

The Vesuvius Challenge organisers caution that “[more phase contrast isn&#x27;t always better](https://scrollprize.org/from_ash_to_text).” Their [published comparison](https://scrollprize.org/pdf/main-v2.pdf#page=40) shows the same slice of PHerc. 175A reconstructed separately at four detector distances. At 133 keV, with the same phase-retrieval setting, the layers become harder to distinguish as the detector moves farther away.

That comparison asks which distance gives the clearest image. We ask a different question. If a feature fades in one view but changes predictably in the others, can those changes help us separate a possible stroke from the sheet beneath it?

Our method aligns the four X-rays taken at each rotation angle and combines them before reconstructing the sheet. The [published comparison](https://scrollprize.org/pdf/main-v2.pdf#page=40) does not report that joint calculation.

We looked for three effects. First, a suspected stroke should differ from nearby papyrus in both halves of the scan. Second, the difference might depend on the angle between the beam and the local sheet. Third, combining distances should help distinguish the stroke from ordinary sheet features more reliably than a single distance. Each claim needs its own test.

## 3. Acquisition and candidate selection

### 3.1 Locating the sheet with CT and measuring contrast at four distances

The [public PHerc. 175A data](https://scrollprize.org/data_browser/PHerc0175A) include a conventional 116 keV CT volume and a series of 133 keV projections covering a narrow band of the roll. We used the CT to locate the winding and estimate its orientation. We measured contrast from the projections. A match to the CT can help us find a sheet, but cannot tell us whether the sheet carries ink.

The four acquisitions share nearly identical rotation angles. We retained 1,375 opposing pairs per distance for the main comparison. Two views taken half a turn apart cover complementary portions of the roll. Joining them gives 1,375 projection inputs per distance from 2,750 views. A local patch can use fewer pairs if it falls outside the detector or we restrict the viewing direction.

The published figure reports 4.1–4.3 µm sampling. The projection files we used record about twice that spacing, consistent with averaging neighbouring detector pixels in pairs along each axis. We used the recorded values and resampled onto the 6 m grid at 8.414 µm. This is the spacing between samples. Blur and limited angles can make the smallest distinguishable feature considerably larger.

### 3.2 How we chose the sites

We had no independent map of surviving ink on PHerc. 175A. We used our project’s texture-based reader to screen flattened surfaces from 125 windings of the reference CT band. We looked for recognisable shapes in its predictions, then checked which fell inside the four-distance scan. The candidate guide shows the four sites we selected.

We chose four promising patches. We started with the C-like curve on winding w085, where we could trace an upper arm, a curved back and a lower return. We also chose Λ on w044, Π on w076 and Τ on w053. The first three came from a visual shortlist. The T-like mark came from an earlier reading. Detector coverage limited how much of each patch we could test.

![Four reader predictions at the same physical scale](figures/candidates.png)

*Candidate guide. Each panel spans 5.24 mm. The white bar represents about 1 mm. Bright areas are predictions from the texture reader. We estimated each shape’s width and height by outlining connected pixels at or above 140 on the reader’s 8-bit scale. Changing this threshold can change the outline. The sizes describe predicted shapes, not verified letters.*

Our working assumption was that a clear, letter-like prediction gave us a better chance of sampling real ink than a randomly chosen patch. None of the four marks is confirmed ink. A fibre or fold could fool both methods. We used the reader to choose where to measure, so agreement with its prediction cannot independently validate ink detection.

We compared the C’s upper arm with two sets of patches on the same winding. A separate visual search selected low-response patches (Blank) and patches with ridges, fissures or crossing fibres (Blank Difficult) without seeing our directional scores. We kept the original screening numbers so that readers can match patches across the figures and data files.

Five patches in each set had room for the test strip and both flanks in the edge-on views. Blank 5 and 6 lacked lateral coverage. Blank 8 and D3, D7 and D8 extended beyond the usable height. D2 and D4 may show parts of the same defect.

The control names describe how the patches were selected. We have no independent proof that any patch is free of ink. The reader helped select both the target and the quiet areas, so the comparison favours visually different examples.

## 4. Reconstruction and contrast measurement

### 4.1 From carbon composites to a papyrus sheet

Coindreau and colleagues combined measurements from several distances to distinguish a carbon coating from the underlying fibre (reference 3). Their paper relates phase to density but leaves the numerical inversion unspecified. We adapted that sequence to a scroll. First we combined projections at each rotation angle, then reconstructed local profiles through the sheet. The table distinguishes the three software implementations used during development.

| Implementation | Measurement | Role in this study |
| --- | --- | --- |
| Noise-weighted model (Claude Fable 5.2) | Linked phase and absorption using a fixed ratio and estimated the noise at each distance. | Implemented the single-material approximation and designed the planted-signal test. |
| Main reconstruction (GPT-6.3 Astra) | Tested separate phase and absorption estimates, then implemented the single-material calculation with equal noise weights. | Produced the reconstructions and the comparisons across angles, depths and control patches in Section 5. |
| Reference detector (Google Gemini Carbon) | Alternative surface and texture detector. | Reference code only. No detector scores enter the reported results. |


We first tried to estimate two effects separately at each angle. Absorption weakens the transmitted beam. A phase shift changes the position of the wave crests. We used the weak-object equations described in references 7 and 8. On the first patch, neither estimate agreed reliably between the two groups of views.

For the main experiment we used a standard simplification. We assumed that, at 133 keV, soot and charred papyrus share the same ratio between phase shift and absorption. This leaves one quantity to estimate at each point. A deposit might still stand out because it adds material, but this model cannot tell soot from a dense papyrus wall. Ink containing appreciable amounts of heavier elements could violate the assumption.

The single-material assumption is established in phase-contrast imaging. Our implementation choices were how to model blur, weight the distances and measure contrast on the sheet. Section 4.3 gives the equations used for the results in Section 5.

### 4.2 Correct and align the projections

For each detector position we subtracted an estimate of the dark signal and divided by a similarly corrected open-beam reference. This gives transmission T = (I − D)/(F − D), where I is the measured intensity, D the dark reference and F the flat reference. We used median reference images and checked the denominator and transmission before taking logarithms.

We corrected the physical pixel scale, matched corresponding structure to the 6 m reference and applied the saved horizontal and vertical shifts for each view. We joined opposite projections across an eight-pixel transition and calculated g = −ln T. A shift that looks negligible to the eye can change a narrow fringe, especially near a strong fibre edge. We kept the same alignment in the single- and four-distance comparisons.

### 4.3 How we combined the four distances

We used a Fourier transform to separate each projection into patterns of different spacing. A broad band and a fine line can gain or lose contrast at different rates as the detector moves. For each spacing, we asked which single estimate best explains the four observations.

The contrast transfer function Hⱼ predicts how much of a pattern at a given spatial frequency reaches the detector at distance j. The cosine and sine terms describe absorption and phase contrast. We tied them together with the ratio γ = δ/β. References 15 and 17 give published comparisons for the numerator. We added the denominator to model the observed loss of fine detail.

    χⱼ = π λ zⱼ f²

    Hⱼ = [cos(χⱼ) + γ sin(χⱼ)] / [1 + (λ zⱼ f / ξ)ᵖ]

    Q₄ = Σⱼ Hⱼ Gⱼ / Σⱼ Hⱼ²                  Q₆ = G₆ / H₆

Gⱼ is the two-dimensional Fourier transform of the negative log transmission. The radial spatial frequency is f = √(fₓ² + fᵧ²) in cycles per metre. The wavelength λ and effective distance zⱼ are in metres. We obtained zⱼ by dividing the detector distance by the geometric magnification. Both Q₄ and Q₆ estimate projected optical depth under the same single-material assumption.

The initial implementation used the 6 m image for coarse structure. It combined finer detail using noise estimates from open-beam images and a stabilising term estimated from the 6 m image. Noise behind the scroll can differ from open-beam noise.

In the main comparison, Q₄ combined all four distances across the frequencies retained by the reconstruction filter. We used equal noise weights and omitted the extra stabilising term. The responses Hⱼ still varied with distance and feature size. We compared Q₄ with Q₆ because 6 m was the existing alignment and reconstruction reference. We used identical views and the same final filter in both cases.

Division by H₆ is well defined in this model. The horizontal filter cuts off at 0.40 cycles per sample. The vertical limit is 0.50. At 8.414 µm sampling these bounds give χ below 1 radian at 6 m and below 1.61 radians even at the longest effective distance. The first zero of cos χ + 1,127 sin χ is near π. Thus no transfer function crosses zero in the retained range.

At 133 keV the wavelength is approximately 9.32 pm. We used γ = 1,127, estimated for pure carbon from the Klein–Nishina scattering cross-section with a 1.6% allowance for other interactions. The allowance was approximate. A subsequent check using the [NIST carbon table](https://physics.nist.gov/PhysRefData/XrayMassCoef/ElemTab/z06.html) gave about 1,133, a difference of roughly 0.5%. We retained the original value.

We fixed the blur scale ξ at 0.6 µm and the exponent p at 1.35. We chose the exponent after examining six areas of this scroll. It describes how rapidly fine detail faded in those measurements. The physical cause of that loss remains uncertain, so the fit cannot establish the structure or size of ink particles.

### 4.4 Locate a sheet and sample it in depth

We used [first-pass winding maps](https://github.com/ArcheyChen/herculaneum-first-pass-sheets) to find points on the sheet in the reference CT. For each point we estimated a local normal, the line perpendicular to the sheet. We transformed these points into the scan coordinates and projected them into each view. We applied the same tapered ramp filter to both estimates and accumulated their contributions at those positions by filtered backprojection.

We sampled nine positions from −69.12 to +69.12 µm along each normal, separated by two CT voxels (17.28 µm). Zero is the mapped surface. The sign follows the mesh orientation. A peak at +34.56 µm does not imply a 34.56 µm layer of ink or even establish which face carries the writing.

### 4.5 Change the viewing direction

[Adjust the viewing angle in the interactive report](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/#view-angle)

<a href="figures/viewing-angle.svg"><img align="left" width="420" src="figures/viewing-angle.svg" alt="Face-on and edge-on X-rays at a papyrus surface. The 85° beam is 5° above the paper."></a>

The dashed teal line points straight out of the papyrus at the spot we measured. We call it the **normal**. A face-on beam follows that line (0°). An edge-on or “sideways” beam runs almost along the sheet (80–90° from the normal, or 0–10° from the surface).

The drawing holds one small patch still. In the scanner the scroll rotated. Because the sheet curves, different parts of the C came into edge-on view at different times.

<br clear="left">

We measured the acute angle between the beam and the local normal. At 0° the beam looks straight through the sheet. At 90° it travels along the sheet. We sampled four ranges, 0–10°, 25–35°, 55–65° and 80–90°. Within each range we sorted eligible pairs by incidence angle and selected up to 140 evenly spaced ranks.

Alternating pairs formed two groups, A and B. For the edge-on comparison each group contained 70 pairs. Each centre strip and its flanks used identical views. The angular selection could change as the sheet curved. These partial reconstructions emphasise some directions and can produce streaks.

### 4.6 Measure contrast against the paper

We measured each strip relative to two parallel strips on either side. One pixel in the saved reader image spans 18.724 µm. We transferred the strip outlines to the 8.414 µm reconstruction grid before sampling. The upper-arm strip spans 40 reader pixels horizontally and rises 11 pixels, giving a length of about 0.78 mm. It extends four reader pixels above and below its centre line. We placed the flanking strips 26 reader pixels (0.49 mm) above and below it and used the same geometry on every control.

We averaged the contributions from the selected projection pairs at each point. The score compares the spatial means of those averages inside the three strips.

    S = π × 10⁶ × [mean(centre) − (mean(left) + mean(right))/2]

A positive score means the centre was stronger than the average of its neighbours. The units are scaled reconstruction contrast. Zero marks equal means, and the score carries no direct conversion to ink mass or probability.

We divided the proposed curve into ten pieces. Pieces 1–2 form the upper arm, 5–6 the back and 9–10 the lower arm. Pieces 3–4 and 7–8 connect them. We used eight-reader-pixel strips (about 0.15 mm) with flanks displaced by 15, 22 and 26 reader pixels (0.28, 0.41 and 0.49 mm). We called a piece stronger only if all six comparisons were positive across the three spacings and two scan halves. Six negative differences meant weaker. Otherwise we marked it mixed.

### 4.7 Check the calculation with planted signals

We added simulated deposits to already aligned measurements from a different winding, w086. We varied their position, depth, sign, strength and assumed blur. One detector looked for a known shape. A second measured local variation without a template. Supplement C defines both scores. We kept the same sites and rules at 2,750, 3,500 and 5,000 views per distance.

This checks whether the calculation can recover a known perturbation on real background texture. Adding it after alignment leaves out any damage that alignment might cause to a real stroke. The simulation also shares assumptions with the reconstruction. We therefore report it separately from the observations on the scroll.

## 5. Results

### 5.1 How small a planted signal could we recover?

At all three view counts the detector with a shape template recovered all three planted examples at 1.6 mg/cm² and at every higher tested mass. Without the template it took 3.2 mg/cm². One step below each value, two of the three examples passed. No detector flagged any of the 15 blank readings per condition.

Combining distances changed individual scores but left every pass or fail decision unchanged relative to 6 m alone. Increasing the view count also left the decisions unchanged. Because the simulated masses doubled between steps, the experiment could miss smaller gains. We used 2,750 views for the measured patches as the least costly of the three tested settings.

### 5.2 Repeatable structure in the first patch

We first asked whether two interleaved groups of views showed the same texture. At the mapped surface we subtracted a broadly smoothed image from a lightly smoothed one. The Gaussian widths were 16 and 1.4 reader pixels (standard deviations of about 300 and 26 µm). In a central window of 142 × 71 reconstruction samples, the Pearson correlation between halves was 0.919 with four distances and 0.920 at 6 m.

We then summed the squared filtered values in that window and kept the largest sum across nine depths. Four of eight nearby comparison areas exceeded the candidate in both reconstructions. The comparison windows could shift by up to 20 reader pixels horizontally and three vertically. The candidate window stayed fixed. This gave the comparison areas more chances to produce a high score.

![Surface reconstructions from interleaved views](figures/c-detail.png)

*Figure 1. The small C patch at the mapped surface (0 µm offset). Each panel covers 2.03 × 1.27 mm. The bottom middle and right panels show filtered reconstructions from alternating views. The correlation uses the central 1.19 × 0.60 mm window. The reader prediction at top left supplied the location.*

Across the full C crop at the mapped surface, before the extra smoothing and subtraction described above, the two halves correlated at 0.774 jointly and 0.777 at 6 m. The joint and 6 m maps correlated at 0.998. The small-patch and full-crop correlations measure different areas with different filtering.

### 5.3 One arm stood out when viewed edge-on

At +34.56 µm the upper arm of the C changed from +3.0 near face-on to −13.0 at 25–35°, +86.7 at 55–65° and +343.7 at 80–90°. At that last angle the two halves gave +313.8 and +373.6. We selected the angle and offset after examining this candidate, so the comparison is exploratory.

At the selected angle and offset, the C’s upper arm gave the largest positive score in both halves. With the halves combined, the highest scores were +49.5 in Blank and +44.1 in Blank Difficult. Allowing each control to take its most positive score across nine offsets raised those values to +199.1 for Blank 1 at 0 µm and +202.8 for D2 at −69.12 µm, the edge of our search.

![Edge-on contrast against five quiet patches](figures/blank.png)

*Figure 2a. The upper arm and five Blank patches. Each panel spans approximately 1.02 × 1.35 mm. The black outline encloses the test strip. Cyan outlines mark the two flanks. Both heatmaps use the scaled contrast units of Section 4.6, with colours capped at ±350. Warm colours indicate values above the local flank average.*

#### Challenging the upper arm with ridges and cracks

The controls also showed strong or variable contrast. D4 was consistently darker than its flanks (−178.2 overall, −105 and −252 in the halves). Blank 2 changed sign, from +117 to −210. These examples show why a large contrast alone cannot establish that a strip contains ink.

![Edge-on contrast against five difficult patches](figures/blank-difficult.png)

*Figure 2b. The same upper arm and five Blank Difficult patches at the same scale and offset as Figure 2a. The red band extends beyond the proposed upper arm. In D4, a broad blue band crosses the test strip.*

The bright band continued beyond the proposed stroke. We checked whether the centre and side strips followed comparable papyrus surfaces in the reference CT. All three fell short of the coverage required for that check. We can report a contrast difference at a fixed offset. We cannot tell how much of it came from sampling a ridge at different heights.

#### How much did the depth of the measurement matter?

![Upper arm versus ten comparison patches](comparison.png)

*Figure 2c. Bars give contrast at +34.56 µm in the units of Section 4.6. The last column gives the most positive score across nine offsets, even when all nine were negative. The highest control scores occurred at 0 µm for Blank 1 and −69.12 µm for D2.*

At the selected offset, the strongest quiet patch scored +49.5 and the strongest difficult patch +44.1. When we allowed each patch to choose its strongest offset, those values rose to +199.1 and +202.8. A comparison at one fixed depth can understate the contrast of ordinary papyrus.

### 5.4 Did the signal follow the whole curve?

The upper arm peaked at +34.56 µm. The back and lower arm peaked one sample closer to the mapped surface, at +17.28 µm. The three parts failed our requirement for a common peak. Surface relief or an error of one depth step could account for the difference.

![Ten segments along the proposed curve at two depths](figures/c-curve.png)

*Figure 3. Each panel spans approximately 2.68 × 3.31 mm. Pieces 1–2 cover the upper arm tested in Figure 2. The grey background is the reader prediction. Orange indicates stronger contrast in all six checks, blue weaker and grey mixed. The two right panels use 140 locally selected edge-on pairs per piece. Adjacent pieces can use different views.*

Using all angles, seven of ten pieces were stronger at each offset. Using edge-on views, seven were stronger at +17.28 µm and six at +34.56 µm. Pieces 5 and 6 became more consistent, while 3 and 4 lost consistency. Piece 8 stayed weaker throughout. A strong upper arm did not extend into a continuous C.

### 5.5 Did the pattern carry over to other shapes?

For Λ we used 140 edge-on pairs per piece. Pieces 4–6 near the apex lacked complete comparison strips, so we omitted them from all four patches. At each offset, two of the seven remaining pieces were consistently stronger on Λ. One quiet patch had four such pieces at both offsets.

We repeated the comparison with 125 pairs in each of seven ranges, 25–35°, 35–45°, 45–55°, 55–65°, 65–75°, 75–85° and 80–90°. The final two ranges overlap. No range gave Λ a higher count than all three quiet patches at both offsets.

For Π the complete crop retained 732 pairs, reaching only 48.13° from the mean normal. We could not repeat the edge-on test. For Τ only 46.4% of the crop had coverage. Its upper band repeated strongly in grazing views, but the missing lower stem prevented a whole-shape comparison. Neither preview had a matched quiet-patch test.

### 5.6 What did the extra distances add?

We tested 6 m alone as the single-distance baseline. It scored +353.8 on the upper arm, compared with +343.7 jointly. At the selected offset the two methods differed by less than six contrast units for every control in Figures 2a and 2b. They agreed on all 20 edge-on classifications along the C, the initial Λ classifications and the planted-signal decisions.

We found no advantage for this four-distance calculation over 6 m alone on these tests. We did not compare the full set of results with 0.9, 3 or 10 m individually.

## 6. Discussion and limitations

Viewing the upper arm edge-on amplified its contrast. It also made the response of some other parts of the C less consistent. We had fewer face-on views for the quiet controls and tested the difficult controls only edge-on. The data therefore cannot establish an optimal angle for ink detection. A fibre, fold or neighbouring sheet could also produce a strong band, and a narrow range of angles can stretch it into a streak.

The two halves share the same sheet model, detector corrections and candidate selection. Agreement shows that a feature survives a change of views. It cannot establish what the feature is made of. Ten visually selected controls on one winding also cannot establish a false-positive rate for other scrolls. Without a confirmed ink location, a weak response has two possible explanations. The method may have missed ink, or the proposed stroke may never have been ink.

The four-distance estimate includes the 6 m measurements. Under our model the 6 m response never falls to zero within the sampled frequency range (Section 4.3). That leaves no completely missing frequency for another distance to fill. Other distances could still improve noisy or weak measurements. Blur, alignment error and the fixed material ratio could all limit that gain. We cannot tell which effect accounts for the close agreement between the maps.

One question remains about how we combined the distances. We assumed equal noise at each distance. Comparing that choice with weights based on measured noise, using identical views and independently labelled patches, would show whether weighting improves discrimination.

## 7. Validation and data requirements

We have two questions. Did the bright band on the upper arm come from ink? Did the other three distances tell us anything we could not learn from 6 m alone? The first needs independently verified writing. We can start investigating the second with the scans we already have.

### 7.1 Essential · Confirmed writing in the four-distance band of PHerc. 175A

Either of the two datasets below would allow a first test. Our first choice would be a few independently confirmed strokes and nearby bare papyrus on the same face of a sheet. Any location covered by all four [133 keV acquisitions](https://scrollprize.org/data_browser/PHerc0175A) would be useful. The marks do not need to coincide with our four candidates.

| Detector distance | Run ID | Recorded pixel spacing |
| --- | --- | --- |
| 0.9 m | 20250511224320 | 8.654 µm |
| 3 m | 20250511231215 | 8.552 µm |
| 6 m | 20250511234117 | 8.414 µm |
| 10 m | 20250512001041 | 8.232 µm |


We could locate each stroke from points or outlines in (x, y, z) voxel coordinates in the 116 keV reference CT, volume 20250521115057, level 0, at 8.640 µm per voxel. An annotated image or ink mask would work equally well with a sheet ID and a mesh linking its pixels to that volume. For each label we need the evidence behind it and its location uncertainty. A prediction from the reader that selected the patch cannot independently confirm it.

Our first reconstruction used HA detector rows 352–831 inclusive, counting from zero. These rows describe the detector. A point in the CT must be projected into each view to check whether the stroke and the paper on both sides are visible. A mark outside our original crop may still lie within the recorded frames.

### 7.2 Alternative · A labelled region on another scroll

A second option is a scroll with known writing imaged at two or more detector distances over the same area at matching rotation angles. The essentials are the scroll and acquisition IDs, labels mapped to the scan, raw projections, flat and dark frames, recorded angles, beam energy, detector distances, pixel spacing and panel geometry. A two-distance dataset could test the principle, though it would not reproduce the four-distance comparison exactly.

For either dataset, the most informative cases would include strokes with little visible texture and verified bare areas containing ridges, cracks, crossing fibres and sheet contacts. Reporting these groups separately would show where the extra distances help and where they cause false alarms.

A useful precedent is [Seiler et al., Figure 6](https://doi.org/10.1371/journal.pone.0353485.g006). Photographs document the writing before and after carbonisation. The top two lines, written without added lead, were invisible in a contact X-ray. The associated [NIST release](https://doi.org/10.18434/mds2-4227) describes reconstructed volumes of a lead-containing scroll. Its catalogue does not list multi-distance projections of those two lines. The distinction matters because recovering lead-rich text would leave our carbon-on-carbon question open.

### 7.3 High priority · Original images and calibration records

<strong>Original projections before pixel averaging.</strong> The acquisition paths for both detector positions contain <code>binmean2</code>. At 6 m the nominal 4.207 µm spacing in the path doubles to 8.414 µm in the stored sample metadata. The same factor of two appears at all four distances, consistent with averaging each block of 2 × 2 pixels. The headers do not establish whether the original frames survive.

If preserved, the 4.1–4.3 µm frames and the binning settings would let us compare the same exposures before and after averaging. We would test each method at both sampling levels. Finer sampling might also help texture recognition. The primary comparison therefore stays at the existing scan quality.

<strong>Sharpness and noise.</strong> At each distance, a sharp-edge reference or a measured detector response would show how much fine detail the instrument blurs. The source size, source-to-sample distance and energy bandwidth would help us estimate how much blur to expect before attributing any remaining loss of contrast to the papyrus. The available flat and dark frames help correct illumination and detector background. They cannot measure noise behind the scroll by themselves.

<strong>Repeated exposures.</strong> Ideally we would have separate X-rays of the same patch with the scroll stationary at one angle and the detector fixed, using identical exposure settings. Differences between repeats would help estimate noise and reveal drift. Exposure times and incident beam intensity would let us compare combining four distances with averaging repeats at one distance for the same total exposure.

### 7.4 What we can check with the existing scans

<strong>Compare each distance separately.</strong> The full C maps from four distances and 6 m alone correlated at 0.998. Both calculations estimate the same underlying quantity and share the 6 m images. To see whether the extra measurements help, reconstruct each distance alone, an aligned average, all four together and the three excluding 6 m. Use the same angles, crop, effective sharpness and surface coordinates. Compare the differences across separate groups of angles and vary the alignment within its measured uncertainty.

<strong>Check whether a ridge explains the stroke.</strong> Trace the sheet from surrounding fibres in the reference CT without using the suspected stroke to guide the trace. Follow the ridge past both ends of the upper arm and check the neighbouring windings. If a shifted surface or a nearby layer explains the band equally well, leave the feature unclassified.

### 7.5 What would count as an improvement?

On labelled development patches, choose the best single distance and fix the alignment, angles, depth selection and detection thresholds. Set aside different physical regions for the final comparison. Test texture recognition alone, texture with the best single distance, and texture with the four-distance reconstruction. Also compare the X-ray methods on their own. Keep scan quality and the area examined the same.

The useful result would be more verified strokes recovered at the same false-alarm rate on bare papyrus, without assigning more marks to the wrong sheet. A few labels would support a first check. A claim of improved detection would need the gain to recur across independent regions. If a single distance or simple averaging does just as well, the evidence would favour the simpler method. We could still investigate viewing angle separately.

## 8. Conclusion

The upper arm of a possible C stood out against ten comparison patches when viewed nearly edge-on. The contrast did not follow the whole curve consistently. A second candidate, Λ, did not consistently outperform quiet papyrus. Limited coverage prevented equivalent tests on Π and Τ.

Combining four distances showed no clear advantage over 6 m alone in these tests. The next step is to establish whether the extra views reveal anything beyond ordinary sheet structure and whether that information helps recover independently confirmed writing at the scan quality already available.

## Data and archive availability

This manuscript revises the presentation of the [original research report archived on Zenodo](https://doi.org/10.5281/zenodo.25851610) (DOI 10.5281/zenodo.25851610, 31 December 2026). The measurements, comparisons and conclusions are unchanged. The [interactive edition](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/) includes the viewing-angle illustration.

The [Vesuvius Challenge catalogue](https://scrollprize.org/data_browser/PHerc0175A) provides the projections and reference volume. The [first-pass winding maps](https://github.com/ArcheyChen/herculaneum-first-pass-sheets) supply sheet coordinates. Supplement D lists acquisition identifiers, sources, credits and licensing terms.

The [companion archive](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/saved-comparisons.zip) contains saved measurements and a Python script to recompute the reported comparisons. It excludes the raw reconstruction pipeline and calibration files.

### Supplementary material

After the references, Supplement A gives instructions for reproducing the scores. Supplement B works through the calculations for two candidates. Supplement C describes checks for an independent repeat. Supplement D identifies the source data.

## References

1. Vesuvius Challenge (accessed 31 December 2026). [Open problems in reading the Herculaneum scrolls](https://scrollprize.org/from_ash_to_text). See the discussion of sample-to-detector distance and the images of hollow papyrus cells.

2. Angelotti et al. (2026), preprint, arXiv:2606.29085. [Complete virtual unwrapping and reading of a rolled Herculaneum papyrus](https://scrollprize.org/pdf/main-v2.pdf#page=40). Extended Data Fig. 2b compares the four distances. Supplementary Table 1 describes the acquisition settings.

3. Coindreau, Vignoles and Cloetens (2003). [Direct 3D microscale imaging of carbon–carbon composites with computed holotomography](https://doi.org/10.1016/S0168-583X(02)01693-2). Nuclear Instruments and Methods in Physics Research B, 200. Equations 1–3 describe wave transmission and the relation between refractive index and density.

4. Angelotti et al. (2026), Scientific Reports 16, 27835. [Ink detection from surface topography of the Herculaneum papyri](https://www.nature.com/articles/s41598-026-58467-1). Table 2 reports the height differences on opened papyri.

5. PyPhase documentation. [Multi-distance contrast transfer function example](https://pythonphase.readthedocs.io/en/latest/ipynb/ctf.html). This illustrates the general method. Section 4.3 specifies the empirical blur term and weights used in our implementation.

6. [PHerc. 175A public data catalogue](https://scrollprize.org/data_browser/PHerc0175A) and [first-pass winding maps](https://github.com/ArcheyChen/herculaneum-first-pass-sheets). The acquisition identifiers and sampling used in this study appear in Supplement A. See Supplement D for download links.

### Sources for the calculation

7. Lohse et al. (2020), Journal of Synchrotron Radiation 27. [A phase-retrieval toolbox for X-ray holography and tomography](https://journals.iucr.org/s/issues/2020/03/00/fv5118/index.html). Section 2, equations 1–2, gives the propagation and weak-object framework used in the original two-field calculation.

8. Krenkel et al. (2017), Acta Crystallographica Section A 73. [Three-dimensional single-cell imaging with X-ray waveguides in the holographic regime](https://journals.iucr.org/a/issues/2017/04/00/ib5053/index.html). We used the spatial-frequency and Fresnel phase conventions in the initial calculation.

9. Weber et al. (2018). [Registration of phase-contrast images in propagation-based X-ray phase tomography](https://www.creatis.insa-lyon.fr/~srit/biblio/weber2018.pdf). Background on alignment across distances.

### How the six materials studies informed the experiment

The six materials studies informed our design and interpretation. Reference 3 supplied the carbon-coating precedent, reference 12 described a limitation of that experiment and reference 14 illustrated a fixed-ratio reconstruction in another material. The initial implementation used summaries of references 10, 11 and 13 to consider porosity, boundaries and sampling. None of the six provided the numerical solver used in Section 5.

10. Coindreau and Vignoles (2005). [Assessment of geometrical and transport properties of a fibrous C/C composite preform using X-ray computerized micro-tomography, Part I](https://doi.org/10.1557/jmr.2005.0311). The distinction between empty space and solid material helped us interpret porosity and mixed pixels. The study grouped the fibre and its coating together.

11. Martín-Herrero and Germain (2007). [Microstructure reconstruction of fibrous C/C composites from X-ray microtomography](https://doi.org/10.1016/j.carbon.2007.01.021). Paired boundaries can reveal fibres even where brightness overlaps. This is a reason to check whether a signal follows a fibre edge.

12. Vignoles et al. [Benefits of X-ray CMT for the modelling of C/C composites](https://www.jeanlachaud.com/research/Vignoles2009_3DIMS_preprint.pdf) (2009 preprint). The authors revisit the earlier composite results and describe blur that depends on fibre direction. We treated this as a warning when interpreting grazing views.

13. Sharma et al. (2013). [X-ray tomographical observations of cracks and voids in 3D carbon/carbon composites](https://www.sciencedirect.com/science/article/pii/S0008622313003424). Coarser sampling obscured some cracks and widened others. This motivated including fissures among the difficult controls.

14. Vanpeene et al. ([2025 preprint](https://arxiv.org/abs/2508.06413), published in 2026). 4D operando X-ray nano-holo-tomography reveals multiscale chemomechanics in Silicon-Graphite anode. A precedent for using one fixed ratio with four distances. Its ratio of 2,744 at 29.4 keV applies to a different experiment.

### Checks and comparisons made after implementation

15. Gureyev and Nesterets (2015). [Linear algorithms for phase retrieval in the Fresnel region: validity conditions](https://arxiv.org/pdf/1503.06949#page=7). Equation 11 was used to check the signs and factors in the weak-object model. Our projected intensity attenuation corresponds to twice the authors’ amplitude attenuation μ.

16. NIST. [X-ray mass attenuation coefficients for carbon](https://physics.nist.gov/PhysRefData/XrayMassCoef/ElemTab/z06.html). The tabulated values bracket 133 keV. The ratio quoted in Section 4.3 is an approximate calculation using those values, rather than a direct table entry.

17. Lucht et al. (2024 preprint). [Phase retrieval beyond the homogeneous object assumption for X-ray in-line holographic imaging](https://arxiv.org/html/2403.00461v1). We identified this comparison during manuscript preparation. Equations 7–8 describe regularised least squares and equation 10 gives the single-material response. Their γ is β/δ, the reciprocal of our convention. Our empirical blur correction is specific to this study.

### Reference specimen

18. Seiler et al. (2026). [A model carbonized papyrus scroll opens a novel path to identifying readable scrolls of the Herculaneum Library](https://doi.org/10.1371/journal.pone.0353485). PLOS ONE, §3.4 and Figure 6. [Associated NIST dataset](https://doi.org/10.18434/mds2-4227).

## Supplement A. Reproduce the saved measurements

[Download the saved measurements and Python example](https://escargot-studio.github.io/vesuvius-unbound/research/carbon-to-carbon-detection-holotomography/saved-comparisons.zip)

### A1. Start with the small example

The companion archive saved-comparisons.zip lets readers recompute the comparisons in Figures 2 and 3 and the Λ counts from saved measurements. The script runs offline with Python 3.9 or later and the standard library. It needs no GPU or raw scans. Sections A2–A3 document the original reconstruction for readers who want to go further. The archive does not include the raw-data pipeline or its calibration files.

Unpack the archive. The saved-comparisons folder contains read.py, SHA256SUMS, expected.txt, README.md and five data files. The strip scores are in blank.csv and difficult.csv, the two versions of the curve in all-angles.csv and curve.csv, and the second shape in lambda.csv. Open a terminal in the parent folder and run the commands below. On Windows, use py -3 in place of python3.

    cd saved-comparisons

    python3 read.py

The script first verifies the five data files against SHA256SUMS. If a checksum differs, restore the original file. Compare the output with expected.txt. The first six lines show both reconstructions for all pairs and for groups A and B. The remaining lines give the signs along the C and counts for Λ.

### A2. Identify the raw inputs

To reconstruct instead of checking saved scores, start at the [PHerc. 175A projections index](https://vesuvius-challenge-open-data.s3.amazonaws.com/?list-type=2&delimiter=%2F&prefix=PHerc0175A%2Fprojections%2F). The following identifiers describe the HA detector position used in this comparison. Each line gives the run, nominal distance, recorded sample pitch and effective propagation distance used in the filter.

    20250511224320     0.9 m     8.654 µm     0.89547 m

    20250511231215       3 m     8.552 µm     2.95028 m

    20250511234117       6 m     8.414 µm     5.80435 m

    20250512001041      10 m     8.232 µm     9.46808 m

Match each run’s metadata, encoder angles, dark frames, flat frames and projection files. Use zero-based rows 352 to 831 inclusive for the 480-row strip. Keep columns in detector order. The full records contain 15,000 views. Pair index k with k + 7,500 using the saved selection and check the recorded angles. Taking the first 2,750 consecutive frames would give a different experiment.

The reference CT is volume 20250521115057 at 8.640 µm per voxel. Each winding map stores (x, y, z) coordinates while the CT array is indexed [z, y, x]. Use original winding coordinates before display flips. Reject missing nodes and patches without support on both flanks.

### A3. How the original reconstruction used the inputs

The research implementation ran on CPU. The difficult-control job requested four cores and 10 GB of RAM, with the projections already staged. This is a resource allocation for one job. It does not estimate total disk space or a minimum machine specification.

In inputs.py, inventory selects the staged files and verifies their receipts. refs computes detector references and shadow loads the saved registration. Check the four pitches and the matching view identifiers before proceeding. The alignment estimates and join calibration must correspond to the selected frames.

In model.py, join places the paired views on a 4,320-column grid. From the 480 staged rows it samples rows 24–455 in strip coordinates, with the calibrated vertical offset for the opposing view. This leaves 432 rows. Repeating the outermost rows 16 times at each end gives 464 rows for the two-dimensional Fourier transform. The filters function applies a horizontal ramp with a cosine taper to zero at 0.40 cycles per sample to both estimates.

In direction.py, masks defines the centre and side strips. In compare.py, setup5 selects views by the local sheet normal. The reconstruction accumulates each group separately. Check that each eligible edge-on patch has 140 pairs, split 70 and 70, before reading its score. Leave unsupported areas missing.

An independent reconstruction from projections still requires the frame inventory, per-view alignment, join calibration, CT pose, surface grids and candidate masks. The original scripts use project-specific paths. The public scan files and score archive alone do not reproduce these steps.

## Supplement B. Work through the C by hand

### B1. Check the upper-arm score

In difficult.csv, select region = C upper arm, angle = 80–90°, channel = joint and offset_um = 34.56. In the subset column find A and B. Both rows contain 70 pairs, so average their contrast values with equal weights.

    (313.78113 + 373.64978) / 2 = 343.715455

The all row rounds to +343.7. Select the same depth and angle for every other region in difficult.csv. The largest is D1 at +44.1. Repeat in blank.csv for the quieter set. Its largest value is +49.5. The C appears in both files as a consistency check. Count it once.

Switch the channel to 6m and leave the other selections fixed. The C now reads +353.8. This is the key comparison for the multi-distance hypothesis. A large positive contrast in the joint image alone would miss this result.

### B2. Read the curve

In curve.csv filter to channel = joint, depth_um = 17.28 and segment = 1. Read columns A and B for each spacing (15, 22 and 26). Assign + if all six scores are positive, − if all are negative and ? otherwise. Repeat for segments 2–10 and then for depth_um = 34.56. The script uses a hyphen for a negative sign.

    +17.28 µm    ++??+++-++     7 of 10 stronger

    +34.56 µm    ++??++?-++     6 of 10 stronger

The symbol in position 8 is negative in both lines. A negative reading can result from unusually bright papyrus on one side. It does not show that a piece is ink-free. The all-angles.csv file gives the corresponding comparison without the angle restriction.

### B3. Check transfer to a second shape

In lambda.csv select channel = joint. Panel 0 is Λ and panels 1–3 are the quiet patches. These are the 140-pair edge-on readings. Exclude pieces 4–6 from every panel because the Λ apex lacked complete flanks. For each remaining piece, check whether A15, A22, A26, B15, B22 and B26 are all positive. The counts should be 2, 1, 4, 3 at +17.28 µm and 2, 2, 4, 2 at +34.56 µm. The separate 125-pair angle sweep is described in Section 5.5.

## Supplement C. Checks for an independent repeat

Compare Q₄ (all four distances) with Q₆ (6 m alone) on exactly the same usable frames. Keep the path, flanks, incidence ranges and filters fixed. Save the two half scores and their combined value. Record any change to the registration, grid, depth convention or angle selection.

For the planted test we used an upright bar, a crossbar and a partial ring in a 64 × 32 reader-pixel window. At each of nine depths we subtracted two Gaussian-smoothed images as in Section 5.2. The template score was the absolute dot product of the filtered window and the expected signal divided by the template’s Euclidean norm. The shape-free score was the sum of squared filtered values. For each detector we kept the maximum over depth.

For the planted test use mass magnitudes of 0.1, 0.2, 0.4, 0.8, 1.6, 3.2 and 6.4 mg/cm². The original simulation varied blur lengths across 0.2, 0.6 and 1.4 µm and used an exponent of 1 for the planted perturbation. Recovery used 0.6 µm and an exponent of 1.35. The template detector returned 0, 0, 1, 2, 3, 3, 3 hits out of three. The detector without a template returned 0, 0, 0, 1, 2, 3, 3.

For each simulated image we compared each candidate’s score with the largest score at the internal blank sites, including shifts of up to 20 reader pixels horizontally and three vertically. A candidate had to exceed that maximum. A site that triggered in an empty run was ineligible. We required at least two eligible placements, success at every eligible placement at the reported mass and above, and at most one false-positive site overall. No empty-run site triggered. The planting key was already known, so a new blind evaluation would need a separate key and fresh sites.

## Supplement D. Data sources and downloads

The [PHerc. 175A catalogue](https://scrollprize.org/data_browser/PHerc0175A) lists the scan data under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Credit the source, identify changes and observe the noncommercial restriction. The links below distinguish the original measurements from the files our analysis produced.

### D1. Four 133 keV projection series

Each run link opens the public S3 directory for the HA position. The directory listing is XML. To list the files with the AWS command-line tool, replace RUN in the following command with the linked number. Download the relevant objects with aws s3 cp --no-sign-request, using the full object path followed by a local destination.

    aws s3 ls --no-sign-request s3://vesuvius-challenge-open-data/PHerc0175A/projections/RUN/HA/ --recursive

0.9 m  ·  [20250511224320](https://vesuvius-challenge-open-data.s3.amazonaws.com/?list-type=2&delimiter=%2F&prefix=PHerc0175A%2Fprojections%2F20250511224320%2FHA%2F)  ·  8.654 µm recorded sample pitch

3 m  ·  [20250511231215](https://vesuvius-challenge-open-data.s3.amazonaws.com/?list-type=2&delimiter=%2F&prefix=PHerc0175A%2Fprojections%2F20250511231215%2FHA%2F)  ·  8.552 µm recorded sample pitch

6 m  ·  [20250511234117](https://vesuvius-challenge-open-data.s3.amazonaws.com/?list-type=2&delimiter=%2F&prefix=PHerc0175A%2Fprojections%2F20250511234117%2FHA%2F)  ·  8.414 µm recorded sample pitch

10 m  ·  [20250512001041](https://vesuvius-challenge-open-data.s3.amazonaws.com/?list-type=2&delimiter=%2F&prefix=PHerc0175A%2Fprojections%2F20250512001041%2FHA%2F)  ·  8.232 µm recorded sample pitch

For each series retain the 0001.h5 metadata, dark frames from scan 0002, flat frames from 0003 and projections from 0004. The acquisition directory names give half the pitch stored in the binned metadata. See Supplement A for row selection and geometry. The earlier panel calibration also used the [TA directories](https://vesuvius-challenge-open-data.s3.amazonaws.com/?list-type=2&delimiter=%2F&prefix=PHerc0175A%2Fprojections%2F) under the same run IDs.

### D2. Reference CT and winding geometry

Reference CT. In the [public volumes directory](https://vesuvius-challenge-open-data.s3.amazonaws.com/?list-type=2&delimiter=%2F&prefix=PHerc0175A%2Fvolumes%2F) select 20250521115057-8.640um-1.2m-116keV-masked-fast-q1-c64-v0.3.2.vcd3d.zarr. The level 0 array contains the full-resolution CT. Read the necessary chunks rather than loading the whole roll into memory.

Winding geometry. Download [PHerc0175A-windings.tar.xz](https://github.com/ArcheyChen/herculaneum-first-pass-sheets/releases/download/v1.0.0/PHerc0175A-windings.tar.xz) from the ArcheyChen first-pass sheets release v1.0.0. The archive contains 132 windings. We used the band spanning CT slices 5,500–7,296 and screened 125 windings. See the [repository](https://github.com/ArcheyChen/herculaneum-first-pass-sheets) for file conventions and limitations. The scan data and software have separate terms.

### D3. Project-derived data

Our project generated the texture-reader predictions, masks, candidate paths, presumed blanks, registration files and planted signals. These are absent from the public scan catalogue. The companion archive in Supplement A contains the downstream score tables for the C and Λ comparisons. It contains no independently verified ink labels.

## Licence and credits

The original study code and documentation by escargot-studio are licensed under the [MIT License](LICENSE). The scan-derived images and measurements, including the figures embedded in the report and the example tables, remain under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The MIT licence does not cover those materials or third-party content.

Scan credit: Angelotti, Parsons, Johnson et al., [Vesuvius Challenge – CT Scans of Herculaneum Papyri, PHerc. 175A](https://scrollprize.org/data_browser/PHerc0175A). Winding maps: [ArcheyChen, first-pass sheets v1.0.0](https://github.com/ArcheyChen/herculaneum-first-pass-sheets), made with [Sheetwalk](https://github.com/musicowololo-source/sheetwalk) and [SharpMeow’s Lasagna direction fields](https://huggingface.co/datasets/SharpMeow/pherc0175a-lasagna). We aligned and reconstructed the projections, sampled the sheet surfaces and produced the predictions, annotations, heatmaps and comparison scores. The source creators do not endorse these interpretations.
