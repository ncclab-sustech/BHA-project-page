"""Hero montage: a wall of seen / decoded image pairs that dissolve into each other.

    python showreel.py <assets/showcase> <video dir>

Writes two loops and their posters (first frame):
  showreel.mp4       2560x1296, 8 x 4 tiles   landscape viewports
  showreel_tall.mp4   920x1816, 4 x 8 tiles   portrait viewports

Every tile lies completely inside the canvas, with the same gap between tiles and to the edge.
The hero shows the video with object-fit: contain on a background of the same colour as the
gaps, so no picture is ever cut by the edge of the viewport, whatever its shape. The landscape
canvas is close to 2:1, the usual shape of a desktop browser window, so the bars stay thin.
Frames go straight to ffmpeg as raw RGB; the only lossy step is the final encode.
"""
import os, sys, json, random, subprocess
from PIL import Image, ImageDraw, ImageFilter

src, out_dir = sys.argv[1], sys.argv[2]

FPS, DUR = 30, 24
PERIOD = 8.0                       # DUR must stay a multiple of this for a seamless loop
BG = (11, 16, 32)                  # #0b1020, the hero background
CRF = os.environ.get("SHOWREEL_CRF", "28")
#          name              W     H   cols rows tile gap     (margins follow from the canvas and equal the gap)
LAYOUTS = [("showreel",      2560, 1296, 8,  4,  280, 36),
           ("showreel_tall",  920, 1816, 4,  8,  200, 24)]

names = [m["id"] for m in json.load(open(os.path.join(src, "manifest.json")))]
random.seed(5); random.shuffle(names)

# refs capped at 5 so the stream stays at H.264 level 5.0, which hardware decoders accept
x264 = ["-an", "-c:v", "libx264", "-preset", "veryslow", "-refs", "5", "-crf", CRF,
        "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]


def render(name, W, H, cols, rows, T, gap):
    mx, my = (W - cols * T - (cols - 1) * gap) // 2, (H - rows * T - (rows - 1) * gap) // 2
    assert mx >= 0 and my >= 0 and W % 2 == 0 and H % 2 == 0, (name, mx, my)
    tiles = names[:cols * rows]
    assert len(tiles) == cols * rows, "not enough showcase items for the grid"
    load = lambda n, k: Image.open(os.path.join(src, f"{n}_{k}.jpg")).convert("RGB").resize((T, T), Image.LANCZOS)
    imgs = [(load(n, "gt"), load(n, "gen0")) for n in tiles]
    random.seed(11)
    offs = [random.uniform(0, PERIOD) for _ in tiles]          # per-tile stagger
    noise = [Image.effect_noise((T, T), 64).convert("RGB") for _ in range(8)]
    blur = 6 * T / 256                                         # dissolve blur, scaled with the tile size
    big = Image.new("L", (4 * T, 4 * T), 0)                    # rounded corners, drawn at 4x for a smooth edge
    ImageDraw.Draw(big).rounded_rectangle((0, 0, 4 * T - 1, 4 * T - 1), radius=int(4 * T * 0.06), fill=255)
    mask = big.resize((T, T), Image.LANCZOS)
    out = os.path.join(out_dir, name + ".mp4")
    enc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                            "-r", str(FPS), "-i", "-", *x264, out], stdin=subprocess.PIPE)
    for f in range(FPS * DUR):
        t = f / FPS
        canvas = Image.new("RGB", (W, H), BG)
        for i, (gt, gen) in enumerate(imgs):
            ph = (t + offs[i]) % PERIOD
            # 0-3.2: seen ; 3.2-4.0: dissolve through noise to decoded ; 4.0-7.2: decoded ; 7.2-8: back
            if ph < 3.2:
                img = gt
            elif ph < 4.0:
                a = (ph - 3.2) / 0.8
                n = noise[f % 8]                               # noise burst mid-transition
                if a < 0.5:
                    k = a / 0.5
                    img = Image.blend(gt, n, k * 0.85).filter(ImageFilter.GaussianBlur(k * blur))
                else:
                    k = (a - 0.5) / 0.5
                    img = Image.blend(n, gen, k).filter(ImageFilter.GaussianBlur((1 - k) * blur))
            elif ph < 7.2:
                img = gen
            else:
                img = Image.blend(gen, gt, (ph - 7.2) / 0.8)
            canvas.paste(img, (mx + (i % cols) * (T + gap), my + (i // cols) * (T + gap)), mask)
        if f == 0:
            # the poster sits under a dark gradient until the video starts: three quarters of the size is plenty
            canvas.resize((W * 3 // 4, H * 3 // 4), Image.LANCZOS).save(os.path.join(out_dir, name + "_poster.jpg"), quality=80, optimize=True, progressive=True)
        enc.stdin.write(canvas.tobytes())
    enc.stdin.close()
    if enc.wait() != 0:
        sys.exit("ffmpeg failed")
    print(name, f"{W}x{H}", f"{cols}x{rows} tiles of {T}px, gap {gap}, margins {mx}/{my}", "->", out, flush=True)


for layout in LAYOUTS:
    render(*layout)
