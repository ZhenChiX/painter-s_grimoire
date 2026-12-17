"""Build UI alpha masks from hand-traced regions and local color features.
Run with Python, Pillow, NumPy and SciPy. No image processing runs on the site.
Coordinates use a 400-unit square. Each emit corresponds to one paint in deck order.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, maximum_filter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "spotlights"
OUT.mkdir(exist_ok=True)
SIZE = 600


def ramp(channel, lo, hi):
    return np.clip((channel - lo) / (hi - lo), 0, 1)


def poly(*paths):
    """Union of polygons. Four-number tuples denote ellipse bounds."""
    field = Image.new("L", (SIZE, SIZE))
    pen = ImageDraw.Draw(field)
    for path in paths:
        coords = [round(float(v) * SIZE / 400) for v in
                  (path.split() if isinstance(path, str) else path)]
        if len(coords) == 4:
            pen.ellipse(coords, fill=255)
        else:
            pen.polygon(coords, fill=255)
    return np.asarray(field, dtype="f") / 255


def emit(region, feature=1, floor=0, spread=1):
    """Keep nearby marks together, soften the perimeter, quantize alpha for size."""
    global slot
    slot += 1
    area = region * (floor + (1 - floor) * feature)
    if spread:
        area = maximum_filter(area, 1 + 2 * spread)
    opacity = gaussian_filter(area, 1.6)
    assert np.sum(opacity > .45) > 350, (card, slot)
    alpha = Image.fromarray((np.rint(15 * opacity) * 17).astype("uint8"))
    mask = Image.new("RGBA", alpha.size, "white")
    mask.putalpha(alpha)
    mask.save(OUT / f"{card}-{slot}.webp", lossless=True, method=6)


def start(number):
    global card, slot, r, g, b, light, gold
    card, slot = number, 0
    with Image.open(ROOT / "art" / f"{card}.webp") as src:
        pixels = src.convert("RGB").resize((SIZE, SIZE))
    r, g, b = np.asarray(pixels, dtype="f").transpose(2, 0, 1)
    light = .21 * r + .72 * g + .07 * b
    gold = ramp(r - b, 12, 70) * ramp(g, 62, 136)


# The Last Sentinel — exclude the baldric and belt from the plates.
start(1)
belt = poly("164 145 232 79 241 84 177 155", "178 137 221 131 248 137 247 152 222 147 173 153",
            "178 148 205 148 197 166 173 168", "235 140 249 151 262 186 249 177")
armor = poly("195 39 204 29 225 38 230 48 224 54 228 82 196 74 190 57",
             "140 104 153 76 169 64 185 68 198 78 182 101 165 108",
             "131 127 148 116 163 124 146 158 139 184 122 174",
             "178 138 194 104 195 85 224 81 237 67 258 71 244 102 233 135",
             "241 82 275 60 301 44 310 57 272 89 243 104",
             "173 165 215 149 207 196 194 225 175 276 184 316 159 322 151 313 159 279 165 229",
             "240 189 258 210 253 267 263 282 288 302 236 304 234 283 239 255")
emit(armor * (1 - belt), ramp(b - r, -25, 12), .55)
emit(poly("99 326 168 326 194 312 310 309 325 353 318 365 36 367 41 345 127 343",
          "37 290 87 283 124 301 137 320 78 322 42 345",
          "32 101 49 45 81 39 113 68 126 121 112 125 99 69 78 58 65 92 61 140 37 153"),
     ramp(b - r, -30, 18), .42)
emit(belt, ramp(r - b, -14, 24), .68)
emit(poly("17 160 39 147 101 137 172 101 199 81 185 113 156 118 116 151 76 174 92 159 20 178",
          "19 216 85 178 144 125 116 186 85 211 69 238 21 231",
          "50 251 124 197 143 267 124 277 93 265",
          "218 146 237 157 232 238 202 281 184 274 207 217"),
     ramp(light, 100, 186) * ramp(r - b, -6, 19), .2)
emit(poly("298 84 321 72 344 84 341 129 322 143 299 127"), ramp(r - b, 15, 108), .7, 2)

# Crimson Oath — separate the lion, emblem, edge highlights and shadow folds.
start(2)
flag = poly("37 28 75 26 130 14 183 40 214 44 258 73 327 57 373 52 400 71 400 87 370 79 307 119 244 121 272 156 336 144 392 176 400 220 372 180 294 205 233 229 204 218 193 192 129 161 96 165 68 190 53 100")
sun = poly((54, 25, 233, 165)) * ramp(g - b, 25, 87) * ramp(g, 75, 146)
red = ramp(r - g, 38, 109)
emit(flag * red * (1 - sun), ramp(g, 86, 27), .3)
shadows = poly("49 34 105 26 158 35 110 48 62 43",
               "62 112 103 98 73 174", "175 97 252 62 293 75 253 99 271 127 240 119 275 152 208 144",
               "146 125 214 167 237 226 183 195", "252 154 396 156 377 200 329 169 273 179")
emit(flag * shadows, ramp(light, 70, 31), .06, 2)
emit(poly("34 314 65 255 69 221 87 191 130 171 173 195 177 236 162 245 181 282 169 297 210 290 226 303 226 321 133 320 76 329"), ramp(light, 28, 130), .38)
folds = poly("150 163 177 138 215 175 267 153 346 142 387 168 307 200 211 230",
             "212 50 278 76 374 49 400 75 347 76 273 129 223 135",
             "63 147 98 109 133 164 73 183")
emit(flag * folds * (1 - sun), red * ramp(g, 38, 91), .01, 2)
emit(sun, spread=1)

# Mossbound — group forest planes and follow the little fern leaflets.
start(3)
green = ramp(g - r, -17, 19)
emit(poly("0 154 64 133 85 186 53 204 61 246 94 280 66 299 1 299",
          "98 279 100 255 131 264 136 308 99 290", "137 206 158 174 200 153 184 208 150 220",
          "248 313 301 245 341 342 272 334"), ramp(light, 100, 40) * green, .22)
emit(poly("52 110 92 69 147 57 196 89 218 144 210 187 172 124 114 120 63 148",
          "0 0 172 0 177 48 49 66 0 119", "191 49 229 17 307 36 339 62 253 49"),
     ramp(g - b, 13, 62) * ramp(light, 57, 115), .18)
emit(poly("105 187 136 107 173 109 144 142 121 202",
          "66 229 91 194 149 218 213 285 237 346 213 381 222 335 205 314 195 380 177 391 176 318 134 374 152 281 122 260 84 256",
          "197 124 227 63 270 42 295 70 306 140 278 172 228 124 188 199 143 220"),
     ramp(r - g, -13, 14) * ramp(r, 46, 95), .25)
emit(poly("10 239 42 190 105 170 177 226 203 280 132 230 112 243 78 199",
          "115 391 213 366 265 343 326 358 400 313 400 348 256 387 205 400",
          "222 126 254 121 312 235 276 213"),
     ramp(g - b, 25, 80) * ramp(g, 86, 171) * ramp(g - r, -41, 7), .05, 2)
emit(poly("0 285 55 303 90 274 151 295 122 327 168 349 108 362 150 400 0 400",
          "236 328 286 313 327 331 298 356 277 342"),
     ramp(g - b, 35, 100) * ramp(g, 69, 140), .03)


# Frostveil — isolate the turquoise sigil from the darker shield.
start(4)
shield = poly("248 400 244 345 258 288 279 247 317 211 363 187 400 179 400 400")
rune = shield * ramp(g - r, 29, 64) * ramp(g, 103, 174)
emit(poly("118 331 142 292 183 234 208 205 266 163 270 212 262 259 206 275 165 311 139 355",
          "145 371 218 286 264 271 238 344 178 398 116 400",
          "93 350 134 279 166 293 133 366"), ramp(light, 176, 69), .43)
emit(shield * (1 - rune), ramp(light, 173, 92), .42)
emit(poly("0 66 55 10 101 0 87 118 39 115 0 94",
          "0 114 123 122 135 150 73 184 0 151", "0 158 63 194 46 234 0 202",
          "0 258 34 271 24 323 0 337"), ramp(light, 94, 175), .31)
emit(poly("38 242 113 167 186 134 214 149 172 203 179 247 82 316 63 345 72 281",
          "257 158 301 98 400 55 400 175 325 192 270 253"), ramp(light, 101, 207) * ramp(g-r, 42, 4), .12)
emit(np.maximum(rune, poly("8 215 65 192 56 308 22 298") * ramp(g-r, 51, 112)))

# Desert Nomad — include the saddlecloth and strapped rolls behind the rider.
start(5)
emit(poly("94 163 118 101 150 111 192 177 152 168 97 222 79 206",
          "86 227 166 179 192 200 201 254 152 284 106 313 80 330"),
     ramp(r-b, 27, 82), .47)
emit(poly("181 153 208 137 255 147 327 110 400 112 400 175 325 159 247 190 231 223 211 187",
          "260 362 338 309 400 263 400 400 275 400",
          "0 164 67 134 85 150 32 180 0 182"), ramp(r, 140, 193), .3)
emit(poly("0 200 34 204 43 166 86 168 93 201 70 207 89 222 76 247 48 275 43 323 0 327"), ramp(r-b, 12, 57), .55)
emit(poly("215 269 274 182 328 169 387 177 399 199 352 243 314 269 241 338",
          "174 319 205 299 272 400 196 400"),
     ramp(r-g, 4, 41) * ramp(g, 85, 158), .22)
emit(poly("0 85 48 71 98 98 121 83 114 63 149 51 173 55 165 85 179 98 165 129 139 109 109 108 88 155 24 166 51 116 0 132"),
     ramp(g-r, 3, 38), .14)

# Royal Decree — bright silk creases sit against darker violet cloth.
start(6)
robe = poly("43 192 66 54 108 32 153 20 195 95 229 140 205 188 185 218 137 113 109 92 141 165",
            "0 214 64 168 148 164 182 221 148 289 172 400 89 400 103 341 78 278 35 270 0 320",
            "236 221 306 106 286 203", "289 262 320 263 338 400 257 397")
violet = ramp(b - g, 13, 44)
emit(robe * violet, ramp(r, 170, 87), .27)
silk = poly("48 159 74 65 98 32 157 22 124 72 103 123 91 142 151 172 176 208 106 168 36 202",
            "140 51 195 78 229 155 183 193 211 144", "0 242 88 182 157 191 182 233 129 206 58 225 12 286",
            "52 400 143 254 174 223 156 315 109 400")
emit(silk * robe, ramp(r, 77, 151) * ramp(b - g, 15, 44) * ramp(r-b, 17, -13), .01, 2)
emit(poly("128 74 135 62 147 57 161 67 174 61 178 79 163 85 141 86"), ramp(light, 143, 71), .36, 2)
emit(poly("177 304 196 269 243 232 251 215 289 192 311 143 343 87 380 79 384 108 353 125 355 171 328 233 285 290 251 313 282 325 275 364 176 344"),
     ramp(g, 109, 181) * ramp(r-b, 5, 44) * ramp(g-b, 94, 62), .17)
emit(poly((196, 299, 248, 350), "204 341 230 342 229 390 197 376",
          "124 91 142 165 119 186 111 113", "53 65 151 25 119 130 45 171",
          "0 303 105 163 164 223 143 269 91 220 40 250", "95 400 141 254 162 232 143 363"),
     ramp(r-b, 29, 81) * ramp(g, 90, 150), .01, 2)

# Bone Collector — separate the ferryman from the cargo and the ripples.
start(7)
emit(poly("209 35 242 23 265 40 254 61 234 78 210 66"), ramp(light, 40, 130), .46)
emit(poly("0 301 57 317 150 375 76 391 0 400", (344,307,400,369), (355,251,397,284),
          (151,368,209,394), "167 104 181 85 189 115 246 132 235 150 178 121",
          "237 116 283 7 310 3 289 46 252 131"), ramp(light, 57, 147), .24)
emit(poly("57 258 107 245 90 268 132 271 203 255 336 215 329 257 301 306 84 311 63 282",
          "143 332 249 72 256 69 154 332"), ramp(r-b, 3, 32), .5)
emit(poly("0 271 63 279 101 320 221 315 302 312 339 275 353 314 337 356 400 373 400 400 222 400 205 368 100 356",
          "0 265 0 245 38 237 61 255 59 273", "345 243 369 240 343 319 314 300"),
     ramp(light, 36, 105) * ramp(r-b, 64, 20), .31, 2)
emit(poly("0 145 74 135 137 119 86 92 33 131 66 81 173 119 211 170 149 135 43 225 0 230"),
     ramp(r-g, 33, 83) * ramp(g, 115, 51), .01, 1)

# Autumn Watch — separate three warm value groups in a graphic canopy.
start(8)
foliage = poly("0 0 116 0 149 56 50 212 0 251",
                "132 0 400 0 400 50 321 63 245 129 187 124 160 68",
                "0 235 40 166 134 224 95 265 0 341",
                "358 130 400 115 400 194 321 207")
apples = poly((25,200,72,241), (284,27,325,65))
leaves = foliage * (1 - apples)
emit(leaves, ramp(r-g, 47, 91)*ramp(g, 28, 68)*ramp(g, 126, 77), .01)
emit(poly("86 309 192 280 239 252 309 251 318 271 287 288 293 323 266 357 181 371 133 397"),
     ramp(light, 177, 98), .52)
emit(leaves, ramp(light, 79, 44), .01)
tips = poly("0 152 56 178 95 218 0 213", "99 0 160 0 155 37 116 24",
            "180 0 254 0 238 40 262 48 275 77 222 65 158 67",
            "267 0 370 0 354 57 327 38", "57 186 124 208 106 234 54 226",
            "309 338 394 327 400 370 383 357 350 360")
emit(tips, ramp(r-g, 33, 73)*ramp(g, 83, 135)*ramp(g-b, 60, 101), .01, 1)
emit(poly("0 0 78 0 147 37 205 122 246 126 327 66 400 42 400 151 349 150 277 212 257 219 238 205 253 245 215 238 194 281 70 313 74 262 139 221 108 209 60 174 0 101"),
     ramp(light, 100, 199) * ramp(r-g, 93, 48), .21)


# The Old Mill — the spokes and gable timbers, then walls and roofs.
start(9)
wheel = poly((210, 152, 339, 307))
beams = poly("201 184 282 166 297 184 170 192 78 179 99 168 207 172 218 104 236 109",
             "93 120 93 48 108 54 115 134", "122 104 201 110 200 156 161 170 148 119",
             "223 104 261 9 297 89 287 116 265 45 236 109")
emit(np.maximum(wheel, beams), ramp(r-b, 1, 24) * ramp(light, 124, 64), .20)
emit(poly("0 214 37 150 172 58 205 4 249 21 124 128 25 269 0 259",
          "0 320 92 290 150 285 200 362 144 352 115 389 0 390",
          "326 400 400 311 400 400", "139 224 165 165 203 124 192 196"),
     ramp(g-b, 16, 59)*ramp(g-r, -36, 7), 0, 2)
emit(poly("0 296 46 269 103 304 140 360 92 400 0 400",
          "106 270 218 256 242 326 207 333 204 290 171 295 178 337 144 310",
          "47 272 119 250 88 298 38 296", "142 0 185 0 177 65 144 61"),
     ramp(light, 37, 109)*ramp(g-b, 91, 29), .21)
emit(poly("46 181 128 167 113 192 126 243 101 244 92 200 61 207 60 247 51 246",
          "101 69 133 97 140 132 111 122", "116 143 141 113 211 119 215 173 140 163",
          "225 109 287 117 271 154 223 162", "129 183 178 182 172 231 132 245",
          "235 95 260 41 289 88 291 104"), ramp(light, 94, 155) * ramp(g-b, -9, 19) * ramp(g-b, 80, 47) * ramp(r-g, 62, 36), .08)
emit(poly("5 172 85 100 89 139 139 132 114 169",
          "76 95 100 36 139 40 215 116 137 109 105 52",
          "179 26 271 0 226 68 171 79", "272 0 313 81 310 87"),
     ramp(r-g, 18, 67), .1)

# Sunken Kingdom — choose representative wave troughs and arcs of spray.
start(10)
sea = poly("0 0 261 0 219 51 210 97 139 110 126 175 33 186 18 226 0 239",
           "0 233 78 242 86 264 0 294", "0 279 118 303 271 308 242 350 154 400 0 400")
water = ramp(g-r, 15, 50)
troughs = poly("0 0 213 0 203 69 153 88 113 47 0 128",
               "0 292 99 310 158 366 51 400 0 400",
               "0 154 42 113 69 171 126 180 52 210 43 245 0 234")
emit(troughs * sea * water, ramp(light, 113, 70), .05)
arcs = poly("28 122 82 48 163 75 245 66 227 138 150 110 119 180 68 140",
            "0 187 45 178 91 220 77 250 0 281",
            "80 295 171 299 266 316 252 350 165 389 111 357")
emit(arcs * sea * water, ramp(light, 81, 128), .13, 2)
emit(sea, ramp(light, 147, 204) * ramp(r-b, -43, -1), .02)
emit(poly("87 282 168 174 320 165 276 210 230 239 216 275 263 295 109 299",
          (226,322,329,400), (321,272,397,353), "136 146 146 151 150 194 126 204"),
     ramp(r-b, 0, 40) * ramp(light, 103, 167), .13)
emit(poly("73 247 102 169 144 163 172 213 126 246", "208 252 244 201 306 214 337 277 280 298",
          "311 173 399 83 400 204", "312 400 400 213 400 400"),
     ramp(r-g, 37, 110), .01, 2)

# Subsequent studies use a 200-unit grid and a named feature per region.
# Select the relevant material first, then pick out local light and hue.
def study_features():
    high = np.maximum(np.maximum(r, g), b)
    low = np.minimum(np.minimum(r, g), b)
    chroma = high - low
    neutral = ramp(chroma, 90, 22)
    hot = ramp(r - b, 4, 55)
    cold = ramp(b - r, 4, 56)
    return {
        'shape': 1,
        'black': ramp(light, 64, 22),
        'dark': ramp(light, 110, 42),
        'mid': ramp(light, 30, 84) * ramp(light, 191, 133),
        'lit': ramp(light, 76, 165),
        'pale': ramp(light, 126, 205),
        'white': ramp(light, 163, 232),
        'grey': neutral * ramp(light, 41, 103),
        'warm': hot,
        'cool': cold,
        'blue': cold * ramp(b - g, -6, 36),
        'teal': ramp(g-r, 6, 50) * ramp(b-r, 2, 40),
        'sea': ramp(g-r, 6, 50) * ramp(b-r, 3, 35) * ramp(light, 117, 50),
        'aqua': ramp(g-r, 12, 65) * ramp(g, 69, 168),
        'green': ramp(g-r, -16, 21) * ramp(g-b, -9, 40),
        'olive': ramp(g-b, 6, 57) * ramp(g-r, -41, 4),
        'lime': ramp(g-b, 33, 100) * ramp(g, 83, 161),
        'red': ramp(r-g, 25, 113) * ramp(r-b, 8, 76),
        'orange': ramp(r-g, 27, 87) * ramp(g, 30, 92) * ramp(g-b, 3, 58),
        'brown': hot * ramp(light, 156, 90),
        'gold': gold,
        'cream': ramp(r-b, -5, 32) * ramp(light, 102, 184),
        'violet': ramp(b-g, 9, 52) * ramp(r-g, -17, 34),
        'pink': ramp(r-g, 11, 55) * ramp(b-g, -20, 19),
    }


def study(line, features):
    # Each | adds an island. Four numbers describe an ellipse. A + retains
    # shadowed portions of solid objects, a - isolates scattered details.
    key, paths = line.split(' ', 1)
    region = poly(*[[2 * int(x) for x in p.split()] for p in paths.split('|')])
    feature = features[key.rstrip('+-~')]
    # Soften diffuse shapes such as sky, haze and clouds.
    if key.endswith('~'):
        region = gaussian_filter(region, 16)
    if key == 'shape':
        emit(region)
        return
    peak = np.percentile(feature[region > 0], 94)
    weight = np.clip(feature / max(.30, peak), 0, 1)
    floor = .53 if key.endswith('+') else .01 if key.endswith('-') else .16
    emit(region, weight, floor, 2 if key.endswith('-') else 1)


def more_studies():
    lines = (Path(__file__).with_name('regions.txt')).read_text().splitlines()
    expected = 11
    for line in lines:
        if not line.strip():
            continue
        if line.startswith('#'):
            assert slot == 5 and int(line.split()[1]) == expected
            start(expected)
            features = study_features()
            expected += 1
        else:
            study(line, features)
    assert slot == 5 and expected == 81


more_studies()
