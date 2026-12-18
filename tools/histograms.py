"""Print full-image CIE L* bin counts for the key studies in studies.js."""
from pathlib import Path

import numpy as np
from PIL import Image

art = Path(__file__).resolve().parents[1] / "art"
for number in (41, 53, 59, 67, 74):
    with Image.open(art / f"{number}.webp") as image:
        rgb = np.asarray(image.convert("RGB")) / 255
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    y = linear @ [0.2126, 0.7152, 0.0722]
    lightness = np.where(y > 216 / 24389, 116 * np.cbrt(y) - 16, y * 24389 / 27)
    counts, _ = np.histogram(lightness, bins=20, range=(0, 100))
    print(f"  {number}: {counts.tolist()},")
