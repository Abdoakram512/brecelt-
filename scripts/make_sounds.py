"""
Builds the site's sounds into public/audio/<code>.mp3 + .webm.

  python scripts/make_sounds.py

Sources:
  - assets/sfx-src/*.ogg  — Kenney "Interface Sounds" (CC0, see LICENSE-kenney.txt)
  - synthesised here      — the three vibration buzzes (same timing as src/core/haptics.ts),
                            the soft air movement and the ambient music loop.
A10 (the mother's voice) is not made here: record it, or generate it, and drop it in by hand.
Needs: numpy, imageio-ffmpeg (pip install --user numpy imageio-ffmpeg).
"""
import subprocess
import wave
from pathlib import Path

import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "sfx-src"
OUT = ROOT / "public" / "audio"
TMP = ROOT / "scripts" / ".sound-tmp"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100

# keep in step with src/core/haptics.ts
HAPTICS = {
    "A5": [120, 80, 120],
    "A6": [900],
    "A7": [150, 100, 250, 100, 400],
}

# Kenney file for each sound code
FROM_KENNEY = {
    "A1": "maximize_006",  # bracelet wakes
    "A2": "click_002",  # tile tap
    "A3": "maximize_008",  # message sent
    "A4": "confirmation_002",  # notification on the mother's phone
    "A9": "drop_002",  # parts come apart
}


def write_wav(path: Path, x: np.ndarray) -> None:
    x = np.clip(x, -1, 1)
    pcm = (x * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def env(n: int, attack: float, release: float) -> np.ndarray:
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    if a:
        e[:a] = np.linspace(0, 1, a)
    if r:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def buzz(pattern_ms: list[int]) -> np.ndarray:
    """A soft motor buzz on the 'on' beats of a vibration pattern, each beat a little stronger."""
    total = int(sum(pattern_ms) / 1000 * SR) + int(0.15 * SR)
    out = np.zeros(total)
    t0 = 0
    beat = 0
    for i, ms in enumerate(pattern_ms):
        n = int(ms / 1000 * SR)
        if i % 2 == 0:
            t = np.arange(n) / SR
            motor = np.sin(2 * np.pi * 150 * t) + 0.35 * np.sin(2 * np.pi * 300 * t + 0.4)
            rattle = 0.25 * np.sign(np.sin(2 * np.pi * 75 * t))
            gain = 0.38 + 0.08 * beat
            out[t0 : t0 + n] += gain * (motor + rattle) * env(n, 0.012, 0.03)
            beat += 1
        t0 += n
    return out / 1.6


def air(seconds: float) -> np.ndarray:
    """Soft moving air: low-passed noise with a slow swell."""
    n = int(seconds * SR)
    rng = np.random.default_rng(7)
    x = rng.standard_normal(n)
    # one-pole low-pass, sweeping open then closed
    cut = 0.01 + 0.05 * np.sin(np.linspace(0, np.pi, n))
    y = np.zeros(n)
    acc = 0.0
    for i in range(n):
        acc += cut[i] * (x[i] - acc)
        y[i] = acc
    y /= np.abs(y).max() + 1e-9
    return 0.5 * y * np.sin(np.linspace(0, np.pi, n)) ** 1.5


def signature() -> np.ndarray:
    """Three tiny bell ticks in the 'message from the parents' rhythm."""
    n = int(0.75 * SR)
    out = np.zeros(n)
    for k, start in enumerate([0.0, 0.2, 0.4]):
        m = int(0.3 * SR)
        t = np.arange(m) / SR
        f = 1568 + 196 * k
        tone = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2.01 * f * t)
        s = int(start * SR)
        out[s : s + m] += 0.28 * tone * np.exp(-t * 14)
    return out


def music(seconds: float = 60.0) -> np.ndarray:
    """A calm, hopeful pad loop: four chords, soft sines with slow swells, loops seamlessly."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    chords = [  # Hz — Fmaj9, Am7, Dm9, Bbmaj7 (warm, open voicings)
        [174.6, 261.6, 329.6, 392.0, 440.0],
        [220.0, 261.6, 329.6, 392.0],
        [146.8, 220.0, 261.6, 329.6, 349.2],
        [116.5, 233.1, 293.7, 349.2, 440.0],
    ]
    seg = seconds / len(chords)
    out = np.zeros(n)
    for i, ch in enumerate(chords):
        # each chord swells in and out over a little more than its slot, so they overlap
        centre = (i + 0.5) * seg
        d = np.minimum(np.abs(t - centre), seconds - np.abs(t - centre))  # circular distance
        w = np.clip(1 - d / (seg * 0.95), 0, 1) ** 2
        for f in ch:
            vib = 1 + 0.002 * np.sin(2 * np.pi * 0.2 * t + f)
            out += w * (np.sin(2 * np.pi * f * vib * t) + 0.15 * np.sin(2 * np.pi * 2 * f * t)) / len(ch)
    # a slow, quiet bell melody on top
    notes = [523.3, 587.3, 659.3, 784.0, 659.3, 587.3, 523.3, 440.0]
    step = seconds / len(notes)
    for k, f in enumerate(notes):
        s = int((k * step + 1.5) * SR)
        m = int(4 * SR)
        tt = np.arange(m) / SR
        bell = 0.12 * np.sin(2 * np.pi * f * tt) * np.exp(-tt * 1.1)
        idx = (np.arange(m) + s) % n
        out[idx] += bell
    out /= np.abs(out).max() + 1e-9
    return 0.55 * out


def encode(wav: Path, code: str) -> None:
    for ext, args in (
        ("mp3", ["-codec:a", "libmp3lame", "-b:a", "96k"]),
        ("webm", ["-codec:a", "libopus", "-b:a", "64k"]),
    ):
        subprocess.run(
            [FFMPEG, "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", *args, str(OUT / f"{code}.{ext}")],
            check=True,
        )


def main() -> None:
    TMP.mkdir(exist_ok=True)
    made = []
    for code, name in FROM_KENNEY.items():
        wav = TMP / f"{code}.wav"
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(SRC / f"{name}.ogg"), "-ac", "1", "-ar", str(SR), str(wav)], check=True)
        encode(wav, code)
        made.append(code)
    synth = {code: buzz(p) for code, p in HAPTICS.items()}
    synth["A8"] = air(2.0)
    synth["A11"] = signature()
    synth["A12"] = music(60.0)
    for code, x in synth.items():
        wav = TMP / f"{code}.wav"
        write_wav(wav, x)
        encode(wav, code)
        made.append(code)
    for f in TMP.iterdir():
        f.unlink()
    TMP.rmdir()
    print("made:", " ".join(sorted(made, key=lambda c: int(c[1:]))))


if __name__ == "__main__":
    main()
