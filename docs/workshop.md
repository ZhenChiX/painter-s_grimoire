# Workshop sample trial

[Open Workshop on the preview branch](https://highlighted-demo-painters-grimoire.techdemo.workers.dev/#workshop). Start with the lantern knight in Copper Tide colors. Switch between Original, Repaint and Paint map. Tap a patch to see its paint, or select a swatch to highlight all matching patches. Tap again to clear. Choose any of 80 palettes by name, step through the deck or shuffle independently. The source picker has ten illustrations. There is no user photo input or manual mask editing in this trial.

## What worked

The browser rendered 800 combinations and another 800 with grayscale inputs. Each source produced five populated zones and distinct sampled pixel signatures for all 80 destinations. At 512 × 512 in headless Chromium, analysis took 135–243 ms. Across those 20 runs, the 95th percentile for rendering one palette was 11–19 ms. These timings exclude decoding, worker messaging, painting to the display and network time. Older phone performance remains unmeasured.

The comparison sheet shows the original, Copper Tide paint map, Copper Tide repaint, Mushroom Mage repaint and Swan Galley repaint, left to right. Each pair of rows covers one subject in the table below.

![Ten original illustrations with their computed masks and three recolorings](workshop-trial.jpg)

### Does the palette land in the intended place?

For each original with its own palette, count which assigned swatch covers the most pixels in each existing spotlight, weighted by mask opacity. The expected paint won 27 of 50 comparisons. This measures agreement with selected painted details. It cannot measure whole-object recognition. The app never reads the spotlight masks during analysis. The test reads them afterwards. These same samples guided tuning, so this is a development benchmark.

| Subject | Fantasy matches | Grimdark matches | What to look for |
| --- | --- | --- | --- |
| Characters | Sentinel 4/5 | Courier 3/5 | The lantern separates from the knight. Armor and masonry can merge. |
| Creatures | Mossbound 1/5 | Acid Brood 1/5 | Foliage and bark overlap. Glowing eggs share tones with the creature. |
| Terrain | Old Mill 2/5 | Furnace Dam 4/5 | The molten streams separate well. Roof and vegetation are harder. |
| Vehicles | Swan Galley 4/5 | Iron Battalion 1/5 | The sails are distinct. Weathered tank armor fragments into small patches. |
| Objects | Lion Shield 2/5 | Copper Tide 5/5 | The helmet has distinct hue families. Gold reflections cross material boundaries. |

### Implementation on this branch

- The tab dynamically loads `workshop/ui.mjs` and CSS. A single module worker runs `engine.mjs` per active source. Superseding a source or leaving the tab terminates the worker. No runtime library, model download, CDN or image service is required.
- One square sample is analyzed at up to 768 px, or 512 px on narrow displays. Browsers without Worker support use 384 px. Worker startup failures use the same engine on the main thread.
- Edge-aware smoothing at two scales precedes deterministic five-center clustering in OKLab. The closest cluster defines the paint map. Four-way connected components distinguish disjoint patches. The palette assignment scores lightness rank, hue, chroma and area. Grayscale sources and tonal studies prioritize lightness order. Soft weights and precomputed ramps retain shading around transitions.
- The scene is recolored as a whole. A patch can include several materials or only a small highlight. The engine has no object names, depth or reliable foreground separation.
- Run `node --test tests/*.mjs` and `python tests/workshop.py --full` with Playwright and Chromium installed. Run the interaction tests with `--browser webkit` or `--browser firefox`. Browser tests cover rapid changes, navigation, keyboard, touch, ten languages, the fallback and deck state.

### Separate local foreground experiment

Tested [U²-NetP](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) on the ten originals with locally installed ONNX Runtime Web 1.31.1 and single-threaded WASM. The model used 320 × 320 RGB input, scaled to 0–1 and normalized with ImageNet means and standard deviations. The sheet shows raw foreground scores, lighter for higher confidence. Read left to right across both rows in the same order as the comparison sheet above.

![Foreground probabilities for the ten sample images](foreground-trial.png)

The ship, tank and shield have useful silhouettes. At a 0.5 threshold the model kept less than 10% of each creature and less than 1% of each terrain scene. It even missed the knight's lantern. Inference took roughly 1.6–2.0 seconds here. Shipping the 4.6 MB weights plus the roughly 15 MB uncompressed WASM binary would add cost while discarding important parts of these scenes. Neither the model nor its predictions feed the Workshop. Revisit on actual photos against cluttered backgrounds before choosing a cutout model.

---

# Follow-up design for personal photos

The remaining sections describe the broader plan, including editing and photo input that the sample trial leaves out.

## First experience

Add **Workshop** after **Favorites** using the existing hash navigation (`#workshop`). Keep Favorites accessible. On small screens keep four touch targets at least 44 px high, with accessible names and a visible active state. Check translated labels before choosing compact icons.

1. Start with an example already selected. Offer ten local illustrations in a sample picker. A sample is the source image. A separate control chooses any of the 80 destination palettes.
2. Show an automatic first pass with five swatches. **Shuffle** keeps the image and changes the palette without affecting deck history. **Original** and **Grayscale** let the painter check the result without losing edits.
3. To correct an area, pick a swatch and tap a region. Offer **Restore original**, **Undo** and **Reset**. Keep region boundaries and manual assignments when switching palettes. Indicate which swatch is selected with a marker and a label.
4. After the trial, add **Choose photo** through the same image pipeline. Accept one still image at a time. Explain unsupported formats and preserve the current image if decoding its replacement fails. Never require the user to classify an image.

## Test images

Use the original WebPs in `art/`. The two genres cover all five subject categories. These images already contain color, so repeat the tests with grayscale inputs to check reliance on color cues.

| Subject | Fantasy | Grimdark | Inspect |
| --- | --- | --- | --- |
| Characters | 01 The Last Sentinel | 18 Midnight Protocol | Armor edges, silhouette, small lights |
| Creatures | 03 Mossbound | 32 Acid Brood | Similar tones, organic texture, bright accents |
| Terrain | 09 The Old Mill | 73 Furnace Dam | Thin boundaries, depth, cast light |
| Vehicles | 54 Swan Galley | 13 Iron Battalion | Repeated panels, rigging, small details |
| Objects | 50 Lion Shield | 14 Copper Tide | Highlights, patina, reflected light |

## Processing and design

Use native JavaScript, Canvas 2D, typed arrays and one Web Worker. Load the Workshop only when opened. Start without AI, third-party runtime packages or a build step. A static web server can serve the same files locally. Keep every dependency and asset local, including worker scripts. Never load libraries or models from a CDN.

1. **Prepare once.** Decode with orientation correction, preserve transparency and downsample early. Keep an immutable working image. Compute perceptual lightness from linearized sRGB and a gently smoothed edge map for grouping. Preserve the original high-frequency detail for rendering.
2. **Find regions.** Start with connected patches separated by strong boundaries. Merge adjacent patches using edge strength, lightness and color similarity. Preserve small contrasting details where practical. Estimate background conservatively from connected, consistent border areas. Offer a whole-image option for landscapes and uncertain backgrounds.
3. **Assign paint.** Map many patches to up to five paint roles. Reuse roles across disconnected regions. Avoid forcing a fifth area on a flat image. Prefer larger coherent areas for dominant colors and small contrasting regions for accents. Keep background and transparency separate. These estimates cannot reliably identify armor, cloth or metal.
4. **Render.** Use the selected card's five target swatches from `deck.js`. Preserve local light and shade around each assigned paint. For weak boundaries or tonal cards, interpolate between swatches ordered by lightness. A flat image should get a stable simple tint. Offer **Surfaces** and **Values** as overrides. Treat the result as a color study. A single photograph cannot predict physical paint coverage or reconstruct hidden geometry.
5. **Reuse.** Retain compact region labels, shading and a region-to-slot table. Store undo as assignment changes. Render each new palette from the original, avoiding cumulative color drift. Discard stale worker results and release old buffers when replacing a sample.

Read the harmony and studies as guidance. Add card-specific overrides only where needed. For example, Mossbound suits tonal mapping, while Copper Tide uses several paints on one surface. Do not assume array position implies a universal material. Existing spotlight masks mark selected examples and would give an unfair advantage if used to segment test images. Use them only as visual references during review.

## Configuration and privacy

| Setting | Initial proposal |
| --- | --- |
| Source IDs | 1, 3, 9, 13, 14, 18, 32, 50, 54, 73 |
| Palette IDs | 1–80, read from the existing deck |
| Working image, longest edge | 768 px on constrained devices, 1024 px by default, up to 1536 px after benchmarking |
| Analysis, longest edge | 384–512 px on constrained devices, 640–768 px otherwise |
| Fallback | Reduce resolution and process in small batches if a worker is unavailable |
| Storage | Session memory only, no automatic persistence |
| Hosting | Add the future Workshop assets to `.assetsignore`'s allowlist. Keep docs and tests excluded |

Keep image processing isolated from the site's analytics. For real photo input, use a local-only Workshop document with no beacon or third-party scripts, loaded from the tab. Restrict network connections with a document-level Content Security Policy, including `connect-src 'none'`, and permit only locally bundled resources and temporary image URLs as needed. Never include filenames, metadata, pixels, selections or derived data in URLs, logs or analytics. After loading the required assets, verify all editing works with the network disconnected.

Consider optional local AI only if real-photo trials show persistent selection problems. Benchmark one maintained stable package against the native baseline. Pin its version and lockfile, check weight redistribution rights, package its model and runtime files locally and disable remote fetching. Require a measurable reduction in corrections while preserving the lightweight fallback.

## Verification before photo input

- Run all 80 palettes on each of the ten samples sequentially, one source at a time. Check deterministic results, unchanged originals, valid slot indices and repeatable undo. Inspect results by subject and compare **Surfaces** with **Values**.
- Check blank, transparent, noisy and low-contrast inputs, rapid shuffling, cancellation and repeated source changes. Check that leaving Workshop frees resources and preserves favorites and draw history.
- Test keyboard, mouse and touch in Chromium, Firefox and WebKit, including a 320 px wide viewport. Measure on an older phone before making device claims. Initial targets are under five seconds for first analysis and under 200 ms per palette switch on the slower device.
- Record time to first useful preview, visible boundary errors, corrections needed and peak memory. Check network traffic for external requests and photo-derived data. Verify the ordinary deck downloads no Workshop processing code before use.
- Before enabling general photo selection, test actual gray and zenithal-primed miniatures, a painted model on a cluttered desk and an unrelated object using local fixtures. Card art alone cannot establish real-photo performance.
