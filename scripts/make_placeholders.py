#!/usr/bin/env python3
"""
Generate placeholder files for every asset in PLAN.md, at the exact paths and sizes
the code expects: cream boxes labelled with their code, 5s cream videos, silent audio.
Real files later replace these at the same paths (then flip `placeholder` in src/content/assets.ts).

Never overwrites a file that is not itself a placeholder (tracked in scripts/placeholder-files.txt).
Requires: Pillow, ffmpeg (libwebp, libx264, libvpx-vp9, libmp3lame, libopus).
"""
from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "public" / "media"
AUDIO = ROOT / "public" / "audio"
REGISTRY = ROOT / "scripts" / "placeholder-files.txt"

CREAM = (235, 229, 216)
NAVY = (27, 42, 74)
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

# code -> mobile size (desktop is always 1920x1080)
IMAGES = {
    "P1": (1080, 1350), "P2": (1080, 1350),
    "Z1": (1280, 720), "Z2": (1280, 720), "Z3": (1280, 720),
    "Z4": (1280, 720), "Z5": (1280, 720),
}
VIDEOS = ["V1", "V2"]
AUDIO_SECONDS = {
    "A1": 1, "A2": 0.2, "A3": 0.6, "A4": 0.8, "A5": 0.4, "A6": 1, "A7": 1.1,
    "A8": 2, "A9": 1, "A10": 3, "A11": 0.6, "A12": 60,
}


def registry() -> set[str]:
    return set(REGISTRY.read_text().split()) if REGISTRY.exists() else set()


def writable(path: Path, reg: set[str]) -> bool:
    rel = str(path.relative_to(ROOT))
    return not path.exists() or rel in reg


def card(code: str, w: int, h: int, sub: str = "") -> Image.Image:
    im = Image.new("RGB", (w, h), CREAM)
    d = ImageDraw.Draw(im)
    big = ImageFont.truetype(FONT, max(48, min(w, h) // 5))
    small = ImageFont.truetype(FONT, max(18, min(w, h) // 28))
    d.text((w / 2, h / 2), code, fill=NAVY, font=big, anchor="mm")
    label = f"{w}x{h}" + (f" · {sub}" if sub else "") + " · placeholder"
    d.text((w / 2, h / 2 + min(w, h) // 6), label, fill=(*NAVY, ), font=small, anchor="mm")
    m = max(6, min(w, h) // 90)
    d.rounded_rectangle([m, m, w - m, h - m], radius=m * 4, outline=(196, 186, 166), width=m // 2 or 1)
    return im


def ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def main() -> None:
    MEDIA.mkdir(parents=True, exist_ok=True)
    AUDIO.mkdir(parents=True, exist_ok=True)
    reg = registry()
    made: list[str] = []

    def save_img(im: Image.Image, path: Path, fmt: str = "WEBP") -> None:
        if not writable(path, reg):
            print(f"skip (real file): {path.relative_to(ROOT)}")
            return
        im.save(path, fmt, quality=70) if fmt == "WEBP" else im.save(path, fmt)
        made.append(str(path.relative_to(ROOT)))

    for code, (mw, mh) in IMAGES.items():
        save_img(card(code, 1920, 1080), MEDIA / f"{code}.webp")
        save_img(card(code, mw, mh, "mobile"), MEDIA / f"{code}-m.webp")

    save_img(card("OG", 1200, 630, "og.png"), MEDIA / "og.png", "PNG")
    save_img(card("POSTER", 1200, 1200), MEDIA / "poster.webp")

    with tempfile.TemporaryDirectory() as tmp:
        for code in VIDEOS:
            frame = Path(tmp) / f"{code}.png"
            card(code, 1920, 1080, "5s loop").save(frame)
            mp4, webm = MEDIA / f"{code}.mp4", MEDIA / f"{code}.webm"
            if writable(mp4, reg):
                ffmpeg("-loop", "1", "-framerate", "10", "-t", "5", "-i", str(frame),
                       "-c:v", "libx264", "-preset", "veryfast", "-tune", "stillimage",
                       "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(mp4))
                made.append(str(mp4.relative_to(ROOT)))
            if writable(webm, reg):
                ffmpeg("-loop", "1", "-framerate", "10", "-t", "5", "-i", str(frame),
                       "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "50", "-deadline", "realtime",
                       "-an", str(webm))
                made.append(str(webm.relative_to(ROOT)))

    for code, secs in AUDIO_SECONDS.items():
        mp3, webm = AUDIO / f"{code}.mp3", AUDIO / f"{code}.webm"
        src = ["-f", "lavfi", "-i", "anullsrc=r=22050:cl=mono", "-t", str(secs)]
        if writable(mp3, reg):
            ffmpeg(*src, "-c:a", "libmp3lame", "-b:a", "32k", str(mp3))
            made.append(str(mp3.relative_to(ROOT)))
        if writable(webm, reg):
            ffmpeg(*src, "-c:a", "libopus", "-b:a", "16k", str(webm))
            made.append(str(webm.relative_to(ROOT)))

    REGISTRY.write_text("\n".join(sorted(reg | set(made))) + "\n")
    print(f"{len(made)} placeholder files written.")


if __name__ == "__main__":
    main()
