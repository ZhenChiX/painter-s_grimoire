# Painter’s Grimoire

Draw a five-color scheme for a miniature, flip the card for painting tips, or browse 80 illustrations split evenly between Fantasy and Grimdark. The deck draws without repeats until you reset it or finish the last card.

Open [Workshop](https://highlighted-demo-painters-grimoire.techdemo.workers.dev/#workshop) on the preview branch to try 80 palettes on ten illustrations. Tap an area to isolate a connected patch or a swatch to see all its patches. See the [trial results and comparison sheets](docs/workshop.md) for the current limits.

[Workshop Beta](https://highlighted-demo-painters-grimoire.techdemo.workers.dev/#workshop-beta) accepts a personal JPEG, PNG or WebP. The browser estimates paint regions locally. Pick a swatch and tap a region to correct it, or restore its original color. The photo stays in memory while switching tabs and clears on removal or reload.

## Color Spotlight

[Try the full spotlight tour](https://zhenchix.github.io/painter-s_grimoire/#spotlight) or open `#spotlight` on a local copy. The arrows cycle through cards 01–80 and update the link so you can share a particular card, such as [Copper Tide](https://zhenchix.github.io/painter-s_grimoire/#spotlight/14). On phones the arrows sit next to **Artwork**. Close the tour to browse the collection. Only the illustration on the card opens the painting guide. Use **Show front** to return. On compact screens, use the flip icon at the top left.

Hover over a color beneath the illustration or focus it with Tab to preview its placement. Click, tap, or press Space or Enter to keep it selected. Select it again or press Escape to clear it. The small dot marks a pinned color. **Artwork** opens a larger view with the same controls. The swatches in the paint list still copy hex codes.

Highlights show selected painting examples. On The Last Sentinel, for instance, one blue picks out the knight’s armor and the other picks out stonework. Highlights follow the surface through lighter and darker passages. The choice of paint brand leaves these regions unchanged.

Each spotlight uses five local alpha masks in `spotlights/`, numbered in the same order as the card’s paints. Only the open study needs its masks. The original illustrations are unchanged. To refine them, edit the hand-drawn regions and color thresholds in `tools/spotlights.py` (01–10) or `tools/regions.txt` (11–80) and run `python tools/spotlights.py` with Pillow, NumPy and SciPy available. No generation step or dependencies are needed to serve the site. Run `python tests/spotlight.py` with Playwright and Chromium to exercise mouse, touch and keyboard controls.

Run `python tests/edge_cases.py` to check recovery from corrupt or unavailable browser storage, a full deck cycle, tour boundaries and interrupted draws. Run `python tests/reader.py` for Chromium and `python tests/reader.py webkit` with Playwright’s WebKit installed. The reader tests cover the animated flip, the return button, rotation, localized text and short phone viewports with browser bars visible. Run `python tests/motion.py` to check motion preferences and both halves of a draw. It also accepts `firefox`, `webkit` or `--executable /path/to/browser` for Edge and Brave.

## Card-back studies

Each back pairs a detail of the painting with an interactive diagram. Tap the diagram or use Space or Enter to compare, then repeat to restore the original. For example, compare the [helmet patina](https://zhenchix.github.io/painter-s_grimoire/#spotlight/14), [reflection bands](https://zhenchix.github.io/painter-s_grimoire/#spotlight/50), or [cloud layers](https://zhenchix.github.io/painter-s_grimoire/#spotlight/62).

- Dots connect selected paint roles on a traditional 12-part artist’s wheel. Positions illustrate the hue families in the lesson. They are approximate.
- The five bars follow the paint list from left to right. Their heights estimate CIELAB lightness (L*) of the screen swatches, from black at 0 to white at 100.
- In high-key and low-key compositions, the histogram counts pixels across the entire image in 20 equal L* intervals, dark to light. Tap to compare against the five individual swatches. Painting areas and paint mixing ratios are different quantities.
- The other diagrams use simplified shapes to isolate a change in the scene, such as muting the accent or removing reflected light. The painting beside the diagram provides a reference.

Each card’s entry in `studies.js` specifies the crop, diagram and comparison. Paint references in that file are numbered 1–5 in card order. Recalculate the five histogram arrays with `python tools/histograms.py` if the source images change.

## At the painting table

- Use the language menu in the header to choose English, Spanish, German, French, Italian, Polish, Korean, Japanese, Traditional Chinese or Simplified Chinese. On the first visit the site checks your browser languages and falls back to English. Your selection stays in `grimoire.language` and all languages share the same favorites, card order and draw history.
- Hover over one of the five backs to lift it. Click, tap or press Enter on a focused card to turn it face up. **Shuffle & Draw** picks a position for you. The turn takes 420 ms, then the card moves into the paint guide.
- Card animations follow your device’s reduced motion preference by default. Use **? → Card animations** to choose **On**, **Off** or **Use device setting**. When motion is off, **Enable card animations** on the draw screen turns it back on. The choice is saved in this browser as `grimoire.motion`.
- Choose Army Painter, Vallejo or Citadel to see all five bottles in one range. **Copy paints** copies just that list, including names, series, product codes and roles.
- **Compare brands** lines up alternatives for each part of the miniature. Select a paint name to open its product listing or a swatch to copy the target hex color.
- Search the collection by card, color harmony, paint name or code across all three brands. Combine genre, subject and color theory filters. On narrow screens, tap the sliders beside search to expand the filters. The number on the button counts active filters. Navigation and search stay visible as you scroll. Use **Arrange** to reorder cards by dragging or using the arrows.
- Use the heart and count in Collection to filter your saved cards while keeping the current search and filters. Older `#favorites` links open this view.
- Favorites, deck order, chosen brand and draw history stay in local browser storage for this site. The heart toggles a card ID in `grimoire.favorites`. Reloading the page keeps this list. The reset arrow only clears draw history.

## Run locally

Run this command from the directory containing `index.html` with Python 3 installed.

    python3 -m http.server 8000 --bind 127.0.0.1

Visit http://127.0.0.1:8000 in a browser. Artwork, scripts and translations are local. The local copy runs without analytics. Product and tutorial links require internet access. Browser permissions may limit clipboard or storage access.

## Publish and extend

[Production](https://painters-grimoire.techdemo.workers.dev/) uses `main` through Cloudflare Workers Builds. The static Worker is defined in `wrangler.jsonc`. Keep `.assetsignore` in sync when adding runtime files. It limits the published files to the app, artwork, fonts and spotlight masks. Use `npx wrangler dev` to test the same asset rules locally. Cloudflare Web Analytics loads only on the production hostname. The three tabs use hash links for static hosting, so path reports can group these views under the same URL.

Cloudflare's [branch control](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/) uses `main` for production with `npx wrangler deploy`. With Preview Builds enabled, every other branch also triggers `npx wrangler preview`, which requires the empty `previews` block in `wrangler.jsonc`. For production-only Cloudflare builds, disable Preview Builds under Settings → Build → Branch control. GitHub Pages operates independently.

[GitHub Pages](https://zhenchix.github.io/painter-s_grimoire/) is the review site. Publish the runtime files from `highlighted_demo` at the root of `gh-pages` including `.nojekyll`, `index.html`, root CSS, JS and SVG files, and the `art`, `fonts` and `spotlights` directories. There is no build step. Keep `main` unchanged until review is complete.

In `deck.js`, each paint entry contains a target hex color and three records, each storing a name, product code, range and URL. A card assigns a role to each of five paint entries. Keep the codes distinct within each brand on a card. Append new cards with consecutive numbers and matching `art/NUMBER.webp` files. Keep existing numbers stable to preserve saved decks.

Add the same card number to each edition in `translations.js` with a title, scene description, color theory, painting tip and five roles in paint order. Run `node --test tests/*.mjs` to check completeness. Run `python tests/draw.py` with Playwright and Chromium installed to exercise desktop and touch controls.

## Paint references and artwork

[The Army Painter](https://thearmypainter.com/) Warpaints Fanatic is the reference range. Swatches estimate the target color from bottle artwork. [Vallejo](https://vallejocolors.com/) Game Color and [Citadel Colour](https://citadelcolour.com/) Base and Layer alternatives are selected by hue and painting role.

`regional.js` maps Vallejo codes to Spanish, German, French and Italian catalog names and records known Warhammer product pages. The site keeps English names searchable, including when a local name is displayed. The Army Painter regional listings use English names, including the Italian and Polish storefronts. The Korean edition uses English product references. Each localized guide explains the fallback. Citadel uses English names, with regional Warhammer links where available and [Mighty Lancer Games](https://www.mightylancergames.co.uk/) as the default listing and source of stock codes. [Warhammer painting guides](https://paint.warhammer.com/) have their own language options.

The matches are approximate. Swatches stay fixed as you change brands so you can see the target. Primer, lighting, coverage and finish affect the actual paint. Test a small patch before painting an army.

The illustrations are original AI-generated images. This independent project is unaffiliated with the paint manufacturers. Cinzel, EB Garamond and DM Sans are bundled under the SIL Open Font Licenses in `fonts/`.

## Color and light references

Each card picks one relationship to study. A traditional red–yellow–blue wheel gives painters a shared vocabulary for arranging hues. Which pigments neutralize one another depends on the paints. Try the proposed placement at the size of your miniature and check it from across the table.

For **The Old Mill** (09), the red roof and green moss differ strongly in hue. Their screen swatches have almost the same estimated lightness, about 54 and 55 on the CIELAB L* scale. If the roof disappears into the moss in a grayscale photo, try a narrow shadow beneath the eaves. Return to color to judge the effect. These estimates use the deck’s sRGB hex values with a D65 white point. Actual dried paint, the illustration and a phone photo can each give different results.

- David Briggs explains [value](https://www.huevaluechroma.com/013.php), [chroma and saturation](https://www.huevaluechroma.com/015.php) and [how surrounding colors affect appearance](https://www.huevaluechroma.com/035.php). Compare areas of similar value when judging differences in chroma.
- His accounts of the [traditional color wheel](https://www.huevaluechroma.com/072.php) and [mixing complements](https://www.huevaluechroma.com/075.php) explain why a pair chosen for visual contrast can give an unexpected mixture.
- [Golden Artist Colors](https://goldenartistcolors.com/justpaint/defining-warm-and-cool-colors-its-all-relative) discusses warmth and coolness in relation to neighboring colors. The [National Gallery](https://www.nationalgallery.org.uk/paintings/glossary/aerial-perspective) describes how distance affects the appearance of a landscape.
- For a painted glow, [Light Miniatures](https://www.lightminiatures.com/tutorial-object-source-lighting-osl-and-other-lighting-effects/) shows how to trace light from the source, check for obstructions and control the brightness of the illuminated surfaces.
- For polished metal, compare [specular and diffuse reflection](https://www.huevaluechroma.com/021.php) with The Army Painter’s demonstrations of [steel](https://thearmypainter.com/blogs/explore/the-army-painter-academy-masterclass-non-metallic-steel) and [gold](https://thearmypainter.com/blogs/explore/the-army-painter-academy-masterclass-non-metallic-gold). Watch how the shape of each highlight changes as the surface turns.
