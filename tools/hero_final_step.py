"""THE FINAL STEP on the Sticker Club hero (slide 1 of the deck on home.html).

(Nov 29 2026, Justin, pointing at the Sticker Club slide: "finalize this add post processing".)
"Finalize" is his word for the finishing pass every animation of his gets before export (standing since
Nov 21 2026, the FINAL_LOOK in C:\\Users\\Justin\\.claude\\tools\\deadlock-anim-kits\\render_motion.py):
  ca         a very little chromatic aberration: the red channel slid right, 1.5 px at 1920 wide
  line_blur  his "f" Auto Action: a copy of the lines filled 248,0,72, Gaussian sigma 2.25 px at 1920,
             Color Burn at 164/256 (it burns only colours; his white paper stays as it is)
  grain      his capri grain, Overlay at 74/256
His captions go on AFTER that pass, so here the words of the slide stay crisp HTML on top and only the
picture is finished.

The hero is a PHOTO of his printed stickers, not a Clip Studio kit, so two things differ from the kits:
  * There is no LINES layer. The lines are found in the photo: thin dark strokes (a black hat of the
    brightness, narrower than about 13 px) on dark pixels. Big dark shapes are not lines and stay as they are.
  * A photo's white is about 0.9, not 1.0, and Color Burn would tint it pink. Near white, unsaturated
    pixels count as his paper and are left alone, the way his white paper is in Clip Studio.
  * The printed stickers already carry his line blur (every finished piece of his has it), so the line blur
    is OFF by default here; `--with line_blur` adds it again for a comparison (it tinted the whites pink and
    read as more colour, which he had just pushed back on in site 4.2).
  * The numbers are set to how his REELS show them, not his kit numbers 1:1 (see FINAL_LOOK below).

Source: raw/images/hero_stickers_original.webp (the photo as it went up on Jul 31 2026, never overwritten; raw/ stays
on his PC by .gitignore, and git keeps the same bytes as assets/img/hero_stickers.webp at commit f759df3).
Output: assets/img/hero_stickers.webp (same name, same 2000 x 1300 framing: no page changes needed).

  py -3.10 tools/hero_final_step.py                     # the site file
  py -3.10 tools/hero_final_step.py --out x.webp --with line_blur
"""
import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

SITE = Path(__file__).resolve().parents[1]
SRC = SITE / "raw" / "images" / "hero_stickers_original.webp"
OUT = SITE / "assets" / "img" / "hero_stickers.webp"
GRAIN = Path(r"C:\Users\Justin\.claude\tools\deadlock-anim-kits\grain_2064x2028.png")

REF_W = 1920.0   # the kits' frame width, where his numbers were measured
## His numbers are set on a 1920 kit that posts at 1080 wide, so in his reels the eye gets them shrunk 0.5625x:
## the grain's spread drops from 0.40 to 0.19 (a Gaussian of sigma 0.62 does the same) and the red shift lands at
## about 0.84 px. This photo shows at about 1.16x on his 2560 monitor (the slide is 2328 x 820 there; 0.6x at 1440),
## so it gets the grain as his reels show it (softened, sigma 0.62) and a red shift of 0.75 px (0.84 / 1.16).
## Baking his kit numbers 1:1 read twice as heavy as his reels on his monitor (checked Nov 29 2026).
FINAL_LOOK = {
    "ca": {"px": 0.75},
    "line_blur": {"rgb": [248, 0, 72], "sigma": 2.25, "opacity": 0.64},
    "grain": {"opacity": 74 / 256, "soft": 0.62},
}
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def line_mask(rgb, scale):
    """thin dark strokes of the photo: black hat of the brightness, on dark pixels only"""
    L = rgb @ LUMA
    k = int(round(13 * scale)) | 1
    se = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    hat = cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, se)
    return (np.clip(hat / 0.22, 0, 1) * smoothstep(0.45, 0.2, L)).astype(np.float32)


def paper(rgb):
    """near white, unsaturated pixels: his paper, which Color Burn leaves alone"""
    L = rgb @ LUMA
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-4)
    return (smoothstep(0.74, 0.88, L) * (1 - smoothstep(0.10, 0.24, sat))).astype(np.float32)


def line_blur(rgb, lb, scale):
    """his "f": the lines filled one colour, blurred, Color Burn at his opacity (render_motion.line_blur)"""
    P = np.array(lb["rgb"], np.float32) / 255.0
    g = cv2.GaussianBlur(line_mask(rgb, scale), (0, 0), lb["sigma"] * scale)
    k = (g * lb["opacity"] * (1 - paper(rgb)))[..., None]
    burn = np.where(rgb >= 1.0, 1.0,
                    np.where(P <= 0, 0.0, 1 - np.minimum(1.0, (1 - rgb) / np.maximum(P, 1e-6))))
    return rgb + (burn - rgb) * k


def chromatic(rgb, px):
    """his "Chromatic aberration[(single layer)": the red channel slid right"""
    h, w = rgb.shape[:2]
    M = np.float32([[1, 0, px], [0, 1, 0]])
    out = rgb.copy()
    out[..., 0] = cv2.warpAffine(np.ascontiguousarray(rgb[..., 0]), M, (w, h), flags=cv2.INTER_LINEAR,
                                 borderMode=cv2.BORDER_REPLICATE)
    return out


def grain(rgb, opacity, soft=0.0):
    """his capri grain, Overlay, still on the picture (render_motion's grain_extra), softened the way his
    1080 export softens it"""
    h, w = rgb.shape[:2]
    g = np.asarray(Image.open(GRAIN).convert("RGB"), np.float32) / 255.0
    if soft:
        g = cv2.GaussianBlur(g, (0, 0), soft)
    gh, gw = g.shape[:2]
    reps = (-(-h // gh), -(-w // gw), 1)
    g = np.tile(g, reps)[:h, :w]
    over = np.where(rgb < 0.5, 2 * rgb * g, 1 - 2 * (1 - rgb) * (1 - g))
    return rgb + (over - rgb) * opacity


def finish(rgb, steps, look=FINAL_LOOK):
    scale = rgb.shape[1] / REF_W
    if "line_blur" in steps:
        rgb = line_blur(rgb, look["line_blur"], scale)
    if "ca" in steps:
        rgb = chromatic(rgb, look["ca"]["px"])
    if "grain" in steps:
        rgb = grain(rgb, look["grain"]["opacity"], look["grain"].get("soft", 0.0))
    return np.clip(rgb, 0, 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(SRC))
    ap.add_argument("--out", default=str(OUT))
    ap.add_argument("--with", dest="extra", default="", help="comma list to add: line_blur")
    ap.add_argument("--off", default="", help="comma list to drop: ca, grain")
    ap.add_argument("--quality", type=int, default=80)   # 78 and 84 keep the same grain; 80 is about 350 KB
    ap.add_argument("--ca-px", type=float, default=None, help="red shift in picture px (default 0.75)")
    ap.add_argument("--grain-soft", type=float, default=None, help="grain softening sigma (default 0.62)")
    ap.add_argument("--grain-opacity", type=float, default=None, help="of 256 (default 74)")
    a = ap.parse_args()
    steps = {"ca", "grain"} | {s for s in a.extra.split(",") if s}
    steps -= {s for s in a.off.split(",") if s}
    look = {k: dict(v) for k, v in FINAL_LOOK.items()}
    if a.ca_px is not None:
        look["ca"]["px"] = a.ca_px
    if a.grain_soft is not None:
        look["grain"]["soft"] = a.grain_soft
    if a.grain_opacity is not None:
        look["grain"]["opacity"] = a.grain_opacity / 256
    im = Image.open(a.src).convert("RGB")
    rgb = np.asarray(im, np.float32) / 255.0
    out = Image.fromarray((finish(rgb, steps, look) * 255 + 0.5).astype(np.uint8))
    out.save(a.out, quality=a.quality, method=6) if a.out.lower().endswith(".webp") else out.save(a.out, quality=95)
    print(f"{a.out}: {', '.join(sorted(steps)) or 'nothing'}; {out.size[0]}x{out.size[1]}; "
          f"{Path(a.out).stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
