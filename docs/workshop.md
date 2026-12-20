# Workshop Beta

[Try a personal photo](https://highlighted-demo-painters-grimoire.techdemo.workers.dev/#workshop-beta) or [use the ten prepared samples](https://highlighted-demo-painters-grimoire.techdemo.workers.dev/#workshop). Both use the same 80 palettes. The sample tab has hand-drawn guides. The photo tab estimates areas without looking up a card or running a recognition model.

## Try it

1. Choose or drop one still JPEG, PNG or WebP. For best results, use a plain backdrop and soft, even lighting. The editor starts with Copper Tide.
2. Switch between Original, Repaint and Paint map. The map shows flat assignments. Protected areas appear dim. Turn off background protection if it has swallowed part of the figure. The switch is unavailable when a backdrop cannot be separated with confidence.
3. Select a swatch and tap a connected area to reassign it. **Keep original** restores the source pixels of the next area you touch. **Undo** reverses a correction. Keyboard users can focus the image, move with the arrows, hold Shift for single pixels and press Enter to apply the selected tool.
4. Switch palettes without repeating corrections. An assigned region follows the corresponding swatch position. A heart next to a palette marks a favorite. Visit Collection to update favorites without clearing the image.
5. Change the photo, remove it, or reload to clear the session. An invalid replacement leaves the current image intact. The editor provides a working preview at reduced resolution.

## Local processing

The app loads the editor only after opening the tab. Its same-origin frame uses a separate document with no analytics scripts, a restrictive content security policy and no network connections via fetch or XHR. The parent supplies localized deck and paint data. The editor uses only local modules, Canvas 2D, typed arrays and a module worker. Static assets may be fetched from the site. Files, names, pixel data, masks and corrections stay in memory. No editor data goes into storage or the URL.

| Stage | Implementation |
| --- | --- |
| Input | `photo.mjs` reads the first MiB for format and dimensions. Maximum 24 MiB, 50 megapixels and 16,384 px per side. Unsupported formats such as HEIC must be converted first. The browser handles orientation during decoding. |
| Preview | Preserve aspect ratio and alpha. Long edge up to 900 px, 640 px at viewport widths up to 600 px, or 420 px when workers are unavailable. The decoder may still need memory for a full-size photo. |
| Background | `background.mjs` samples common border colors, grows edge-connected patches and follows smooth gradients. Uncertain or near-total cutouts fall back to painting the whole frame. |
| Paint | `engine.mjs` fits up to five OKLab groups on the foreground, using soft color membership and local lightness to preserve shading. Tonal images prioritize brightness order. Each group may contain many disconnected patches. |
| Corrections | Four-way component labels separate patches and split the foreground from its backdrop. The worker keeps the fitted model. Every change starts with the original working image. New edits override automatic assignments. A main-thread fallback handles worker startup failure. |

## Checks and limits

Run `node --test tests/*.mjs` and `python -B tests/beta.py`. The browser test accepts optional local photo paths, `--browser webkit`, `--browser firefox` and a preview origin ending in a slash via `--url`. It checks local requests, state retention, editing with networking disabled, undo, invalid replacements, worker fallback, all ten languages and widths from 320 to 1,366 px.

Public photographs used for local checks came from Putty & Paint. They are linked here for credit and are excluded from the repository and deployment.

- [When Hope Rides Forth](https://www.puttyandpaint.com/projects/908039-when-hope-rides-forth) tested thin weapons and a rocky base.
- [Kaelira](https://www.puttyandpaint.com/projects/910521-kaelira) tested saturated lighting on a dark background.
- [The Rider](https://www.puttyandpaint.com/projects/912319-the-rider) tested skin, cloth and metal against gray.
- [Nun with a gun](https://www.puttyandpaint.com/projects/912683-nun-with-a-gun) exposed spill onto a studio gradient.
- [Human Ork #2](https://www.puttyandpaint.com/projects/914940-human-ork-2) tested small details and a display plinth.

These are development examples. A successful repaint means the browser processed a photo and produced a changed preview. Color grouping can split a face by lighting or merge similarly colored armor and cloth. Smooth plinths, backlit scenes and cluttered desks can confuse foreground selection. An unpainted miniature gives the algorithm fewer cues. The next useful validation set is handheld phone photos of primed, painted and partly painted miniatures against actual workbenches.

---

# Workshop repaint trial

[Open Workshop on the preview branch](https://highlighted-demo-painters-grimoire.techdemo.workers.dev/#workshop). It opens on Iron Battalion with Signal Red applied. Compare **Original**, **Repaint** and **Paint map**. Choose **Original palette** under the thumbnails to restore the sample's own paints. Tap a swatch for a material and its current paint, or tap the artwork to isolate a connected patch. Tapping protected scenery leaves the preview untouched.

## What this trial answers

Can we repaint a known illustration without washing out the whole scene? The ten samples use hand-drawn material guides plus browser-side color analysis. You can try every one of the 80 palettes. There is no photo input yet. A new photograph would need its own foreground and material estimates. The tank guide cannot transfer to a new tank picture.

The sheet shows the original, Signal Red paint map, Signal Red repaint, Copper Tide repaint and Swan Galley repaint, left to right. Dark gray in the map represents protected scenery. [Compare the previous fully automatic trial](workshop-trial.jpg), which tinted the whole scene.

![Originals, paint maps and three palette changes for ten illustrations](repaint-trial.jpg)

## What the tests measure

- **Fidelity.** Applying each sample's own palette preserved every byte of the decoded 512 × 512 preview, including on grayscale inputs. This is possible because the renderer retains the original and applies changes relative to it. Five swatches alone cannot reconstruct the painting.
- **Isolation.** Changing only the hull paint changed the gun barrel and left the tested tread, sky, cathedral and rubble points unchanged. Every pixel outside the assigned masks stayed identical across all 1,600 swaps. An imperfect outline can still include the wrong pixels.
- **Placement.** For each existing card spotlight, the test tallies the assigned swatches weighted by spotlight opacity. Protected pixels cast no vote and an empty tally counts as a miss. The expected paint won 44 of 50 checks, compared with 27 in the previous automatic trial. We reviewed these same areas while tuning the guides. This is a development check on ten prepared illustrations. It gives no estimate of accuracy on unseen images.
- **Coverage.** Headless Chromium rendered ten samples × 80 palettes in color and again in grayscale. Each run had five populated zones and 80 distinct sampled pixel signatures. Grayscale keeps the outline and uses lightness groups. It cannot recover the same camo and canvas areas without color cues. Physical phone performance remains unmeasured.

| Subject | Fantasy matches | Grimdark matches |
| --- | --- | --- |
| Characters | Sentinel 5/5 | Courier 4/5 |
| Creatures | Mossbound 5/5 | Acid Brood 5/5 |
| Terrain | Old Mill 5/5 | Furnace Dam 5/5 |
| Vehicles | Swan Galley 4/5 | Iron Battalion 3/5 |
| Objects | Lion Shield 3/5 | Copper Tide 5/5 |

Iron Battalion's dust spotlight includes the street, which the Workshop deliberately protects. Its dust paint goes on the lower chassis. Several upper plates mix camouflage and tan wear. The shield's gold highlights and ridges also overlap. Fine borders can show the guide shape, especially with saturated palettes. The dam and sea are part of their scenes' paintable subjects.

## Implementation

- The Workshop loads its JavaScript and CSS on demand. Canvas 2D provides decoded RGBA pixels. One local module worker processes one image at a time, up to 768 px or 512 px on narrow displays. Without Worker support the main thread uses 384 px. No new runtime packages, models, CDN dependencies or image services.
- `workshop/guides.mjs` stores small polygons in a 200-unit square. The guide sets a starting role or protects the scene. Two scales of edge-aware smoothing in OKLab help distinguish materials inside the outline. Color thresholds vary by illustration. The renderer never loads the card spotlights. Unknown inputs retain the original automatic clustering path for future experiments.
- `workshop/engine.mjs` pins matching paints, then assigns the others by value, hue, saturation, area and source order. Each swap starts from immutable source pixels. Large color shifts account for the observed average color of the material. Lightness changes are limited, and shifts taper at shadows, highlights and boundaries. The flat map shows assignments without the shading treatment.
- Run `node --test tests/*.mjs` and `python tests/workshop.py --full` with Playwright and Chromium installed. Add `--browser webkit` or `--browser firefox` to the Python command without `--full` for interaction tests. They cover rapid changes, navigation, keyboard, touch, ten languages, the fallback and deck state.


### Separate local foreground experiment

Tested [U²-NetP](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) on the ten originals with locally installed ONNX Runtime Web 1.31.1 and single-threaded WASM. The model used 320 × 320 RGB input, scaled to 0–1 and normalized with ImageNet means and standard deviations. The sheet shows raw foreground scores, lighter for higher confidence. Read left to right across both rows in the same order as the comparison sheet above.

![Foreground probabilities for the ten sample images](foreground-trial.png)

The ship, tank and shield have useful silhouettes. At a 0.5 threshold the model kept less than 10% of each creature and less than 1% of each terrain scene. It even missed the knight's lantern. Inference took roughly 1.6–2.0 seconds here. Shipping the 4.6 MB weights plus the roughly 15 MB uncompressed WASM binary would add cost while discarding important parts of these scenes. Neither the model nor its predictions feed the Workshop. Revisit on actual photos against cluttered backgrounds before choosing a cutout model.

---

# Earlier design notes for personal photos

These were the original design options. The opening section documents the current implementation.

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
