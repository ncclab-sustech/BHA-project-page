"""Hero montage: a wall of seen / decoded image pairs that dissolve into each other.

    python showreel.py <assets/showcase> <video/showreel.mp4> [poster.jpg]

Writes showreel.mp4 (2560x1440), showreel_sm.mp4 (1600x900, for narrow screens) and the
poster (first frame). Frames go straight to ffmpeg as raw RGB, so the only lossy step is
the final encode.

The hero stretches this video over the whole viewport (object-fit: cover), often on a
2x display, so it is rendered at 2560x1440 with 320 px tiles: on a 1440-pt-wide retina
screen a tile is then shown at about its own pixel size instead of being enlarged ~2-4x.
"""
import os, sys, json, random, subprocess
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
poster = sys.argv[3] if len(sys.argv) > 3 else os.path.splitext(out)[0] + "_poster.jpg"

W, H, FPS, DUR = 2560, 1440, 30, 24
COLS, ROWS, T = 8, 5, 320          # 8 x 320 = 2560 wide; 5 rows = 1600, centre-cropped to 1440
PERIOD = 8.0                       # DUR must stay a multiple of this for a seamless loop
BLUR = 6 * T / 256                 # dissolve blur, scaled with the tile size
CRF = os.environ.get("SHOWREEL_CRF", "28")   # ~9 MB; static tiles stay crisp, the cost is the dissolves
SMALL = os.path.splitext(out)[0] + "_sm.mp4"

names = [m["id"] for m in json.load(open(os.path.join(src, "manifest.json")))]
random.seed(5); random.shuffle(names)
tiles = names[:COLS * ROWS]
assert len(tiles) == COLS * ROWS, "not enough showcase items for the grid"

def load(n, k):
    return Image.open(os.path.join(src, f"{n}_{k}.jpg")).convert("RGB").resize((T, T), Image.LANCZOS)

imgs = [(load(n, "gt"), load(n, "gen0")) for n in tiles]
offs = [random.uniform(0, PERIOD) for _ in tiles]          # per-tile stagger
noise = [Image.effect_noise((T, T), 64).convert("RGB") for _ in range(8)]

# refs capped at 5 so the 1440p stream stays at H.264 level 5.0, which hardware decoders accept
x264 = ["-an", "-c:v", "libx264", "-preset", "veryslow", "-refs", "5", "-crf", CRF,
        "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
enc = subprocess.Popen(
    ["ffmpeg", "-y", "-loglevel", "error",
     "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
     "-filter_complex", "[0:v]split=2[full][s];[s]scale=1600:900:flags=lanczos[small]",
     "-map", "[full]", *x264, out,
     "-map", "[small]", *x264, SMALL],
    stdin=subprocess.PIPE)

frames = FPS * DUR
yoff = (ROWS * T - H) // 2
for f in range(frames):
    t = f / FPS
    canvas = Image.new("RGB", (COLS * T, ROWS * T), (8, 10, 18))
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
                img = Image.blend(gt, n, k * 0.85).filter(ImageFilter.GaussianBlur(k * BLUR))
            else:
                k = (a - 0.5) / 0.5
                img = Image.blend(n, gen, k).filter(ImageFilter.GaussianBlur((1 - k) * BLUR))
        elif ph < 7.2:
            img = gen
        else:
            img = Image.blend(gen, gt, (ph - 7.2) / 0.8)
        canvas.paste(img, ((i % COLS) * T, (i // COLS) * T))
    frame = canvas.crop((0, yoff, W, yoff + H))
    if f == 0:
        # the poster sits under a dark gradient until the video starts: 1920 px is plenty
        frame.resize((1920, 1080), Image.LANCZOS).save(poster, quality=80, optimize=True, progressive=True)
    enc.stdin.write(frame.tobytes())
enc.stdin.close()
if enc.wait() != 0:
    sys.exit("ffmpeg failed")
print("frames", frames, "->", out, SMALL, poster)
