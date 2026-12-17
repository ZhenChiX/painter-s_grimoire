# Painter’s Grimoire

This static miniature painting deck includes 20 illustrated palettes. Use the collection to search or arrange the cards. Draw without repeats, save favorites, flip a card for mixing tips or open an illustration at full size. The question mark opens the guide.

## Run locally

Extract the archive, open a terminal in this directory and run the following command with Python 3 installed.

    python3 -m http.server 8000 --bind 127.0.0.1

Visit http://127.0.0.1:8000 in a browser. The artwork, scripts and fonts are bundled. Only the optional manufacturer links need an internet connection. Browser settings can affect clipboard and storage availability.

## Publish or edit

Upload the directory contents to any static web host. No compilation, account service or database is required. All URLs use relative paths. For GitHub Pages, publish the folder containing index.html.

The deck in deck.js contains consecutive IDs starting at 1. Each entry references art/NUMBER.webp and five manufacturer paint records. Change the storage prefix in app.js when replacing or renumbering cards to avoid reusing saved preferences.

## References

The illustrations are original AI-generated interpretations. The deck uses real product names, codes and links from The Army Painter Warpaints Fanatic and Vallejo Game Color. The Army Painter swatches are estimates based on the label colors in manufacturer photos. Vallejo colors are visual approximations. Lighting, pigment coverage and primer affect the finished result. Paint instructions are suggestions for mixing the five listed paints.

The deck is independent of the manufacturers. Cinzel, EB Garamond and DM Sans are bundled under their respective SIL Open Font Licenses in fonts/.
