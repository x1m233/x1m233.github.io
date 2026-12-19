"""Synthesize original sound-design accents for the 15s opening sequence.

All files are deterministic, 44.1 kHz / 16-bit mono WAV and contain no samples
from third parties. Music is licensed separately (see CREDITS.md).
Run from repo root: python scripts/gen-intro-sfx.py
"""
from pathlib import Path
import wave

import numpy as np

SR = 44100
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "audio" / "intro"
OUT.mkdir(parents=True, exist_ok=True)


def t_axis(duration: float) -> np.ndarray:
    return np.arange(int(duration * SR), dtype=np.float64) / SR


def smooth(x: np.ndarray, window: int) -> np.ndarray:
    if window <= 1:
        return x
    kernel = np.ones(window, dtype=np.float64) / window
    return np.convolve(x, kernel, mode="same")


def write(name: str, samples: np.ndarray, peak: float = 0.82) -> None:
    samples = np.asarray(samples, dtype=np.float64)
    # De-click both ends without changing the body of the effect.
    n = min(len(samples) // 8, int(0.004 * SR))
    if n > 0:
        ramp = np.linspace(0.0, 1.0, n)
        samples[:n] *= ramp
        samples[-n:] *= ramp[::-1]
    m = float(np.max(np.abs(samples)))
    if m > 0:
        samples = samples / m * peak
    pcm = np.clip(samples * 32767.0, -32768, 32767).astype("<i2")
    path = OUT / name
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(pcm.tobytes())
    print(f"{name:16s} {len(samples) / SR:5.2f}s  {path.stat().st_size / 1024:6.1f} KB")


rng = np.random.default_rng(520)


def heartbeat() -> None:
    t = t_axis(0.72)
    out = np.zeros_like(t)

    def thump(start: float, gain: float, f0: float, f1: float) -> None:
        x = t - start
        m = x >= 0
        xx = x[m]
        dur = 0.23
        freq = f0 + (f1 - f0) * np.clip(xx / dur, 0, 1)
        phase = 2 * np.pi * np.cumsum(freq) / SR
        env = (1 - np.exp(-xx * 180)) * np.exp(-xx * 23)
        body = np.sin(phase) + 0.22 * np.sin(2.02 * phase + 0.4)
        out[m] += body * env * gain

    thump(0.015, 1.0, 82, 46)
    thump(0.205, 0.64, 74, 43)
    # Faint chest "air" around each beat.
    out += smooth(rng.normal(0, 1, len(t)), 90) * np.exp(-((t - 0.04) ** 2) / 0.002) * 0.11
    write("heartbeat.wav", out, 0.78)


def impact() -> None:
    t = t_axis(1.85)
    env = (1 - np.exp(-t * 260)) * np.exp(-t * 3.15)
    freq = 33 + 52 * np.exp(-t * 11)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * env
    punch = smooth(rng.normal(0, 1, len(t)), 5) * np.exp(-t * 32) * 0.36
    air = smooth(rng.normal(0, 1, len(t)), 28) * np.exp(-t * 5.5) * 0.12
    body = sub + punch + air
    write("impact.wav", np.tanh(body * 1.15), 0.93)


def shatter() -> None:
    t = t_axis(1.22)
    out = np.zeros_like(t)
    for _ in range(46):
        start = float(rng.uniform(0.0, 0.30) ** 1.5)
        freq = float(rng.uniform(1700, 7600))
        decay = float(rng.uniform(26, 78))
        x = t - start
        m = x >= 0
        xx = x[m]
        grain = (
            np.sin(2 * np.pi * freq * xx + rng.uniform(0, 6.28))
            + 0.35 * np.sin(2 * np.pi * freq * 1.47 * xx)
        )
        out[m] += grain * np.exp(-xx * decay) * rng.uniform(0.08, 0.25)
    # Tiny glassy tail.
    for _ in range(16):
        start = float(rng.uniform(0.2, 0.72))
        freq = float(rng.uniform(2800, 8800))
        x = t - start
        m = x >= 0
        out[m] += np.sin(2 * np.pi * freq * x[m]) * np.exp(-x[m] * rng.uniform(18, 42)) * 0.04
    write("shatter.wav", out, 0.52)


def record_stop() -> None:
    t = t_axis(0.86)
    x = t / 0.86
    freq = 410 * np.exp(-x * 3.7) + 48
    phase = 2 * np.pi * np.cumsum(freq) / SR
    tone = np.sin(phase) + 0.5 * np.sin(2.01 * phase + 0.3) + 0.24 * np.sin(3.03 * phase)
    env = (1 - np.exp(-t * 95)) * (1 - x) ** 0.72
    # Record-surface stutter that slows down with the pitch.
    grains = smooth(rng.normal(0, 1, len(t)), 9)
    stutter = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(55 + 150 * np.exp(-t * 5)) / SR)
    out = tone * env * 0.46 + grains * stutter * env * 0.34
    write("record_stop.wav", out, 0.68)


def glitch() -> None:
    dur = 0.67
    t = t_axis(dur)
    out = np.zeros_like(t)
    cursor = 0.0
    while cursor < dur - 0.015:
        length = float(rng.uniform(0.018, 0.055))
        n = int(length * SR)
        i0 = int(cursor * SR)
        seg_t = np.arange(n) / SR
        kind = int(rng.integers(0, 3))
        if kind == 0:
            f = rng.uniform(180, 1400)
            seg = np.sign(np.sin(2 * np.pi * f * seg_t)) * 0.45
        elif kind == 1:
            seg = rng.normal(0, 1, n) * 0.48
            # Bit-crushed sample-and-hold.
            hold = int(rng.integers(3, 10))
            seg = np.repeat(seg[::hold], hold)[:n]
        else:
            f = rng.uniform(900, 3600)
            seg = np.sin(2 * np.pi * f * seg_t) * np.exp(-seg_t * rng.uniform(18, 60)) * 0.7
        seg = seg[: min(n, len(out) - i0)]
        if rng.random() > 0.22:
            out[i0 : i0 + len(seg)] += seg * rng.uniform(0.55, 1.0)
        cursor += length + float(rng.uniform(0.0, 0.018))
    # Soft saturation for a crunchy, but not painful, warning burst.
    write("glitch.wav", np.tanh(out * 1.4), 0.56)


def whoosh() -> None:
    dur = 1.08
    t = t_axis(dur)
    x = t / dur
    noise = rng.normal(0, 1, len(t))
    bright = noise - smooth(noise, 38)
    dark = smooth(noise, 8)
    env = np.clip(x, 0, 1) ** 2.05 * (1 - np.clip((x - 0.86) / 0.14, 0, 1)) ** 1.5
    sweep = np.sin(2 * np.pi * np.cumsum(150 + 880 * x**2) / SR) * 0.22
    # A light amplitude ripple gives the air a sense of speed.
    ripple = 0.84 + 0.16 * np.sin(2 * np.pi * (13 + 17 * x) * t)
    out = (bright * 0.58 + dark * 0.55 + sweep) * env * ripple
    write("whoosh.wav", out, 0.62)


def chime() -> None:
    t = t_axis(1.55)
    out = np.zeros_like(t)
    notes = [
        (0.000, 1318.51, 0.26, 4.4),
        (0.045, 1661.22, 0.21, 4.8),
        (0.100, 1975.53, 0.20, 4.3),
        (0.165, 2637.02, 0.14, 5.6),
        (0.000, 659.25, 0.13, 3.6),
        (0.060, 987.77, 0.10, 3.8),
    ]
    for start, f, gain, decay in notes:
        xx = t - start
        m = xx >= 0
        x = xx[m]
        env = (1 - np.exp(-x * 220)) * np.exp(-x * decay)
        tone = np.sin(2 * np.pi * f * x) + 0.24 * np.sin(2 * np.pi * f * 2.01 * x + 0.5)
        out[m] += tone * env * gain
    write("chime.wav", out, 0.45)


def shutter() -> None:
    t = t_axis(0.145)
    out = np.zeros_like(t)
    for start, gain in ((0.004, 1.0), (0.058, 0.62)):
        xx = t - start
        m = xx >= 0
        x = xx[m]
        click = (rng.normal(0, 1, len(x)) - smooth(rng.normal(0, 1, len(x)), 5)) * np.exp(-x * 240)
        mech = np.sin(2 * np.pi * 920 * x) * np.exp(-x * 95) * 0.4
        out[m] += (click * 0.7 + mech) * gain
    write("shutter.wav", out, 0.46)


def notify() -> None:
    t = t_axis(0.52)
    out = np.zeros_like(t)
    for start, f, gain in ((0.0, 1318.51, 0.8), (0.105, 1760.0, 0.72)):
        xx = t - start
        m = xx >= 0
        x = xx[m]
        env = (1 - np.exp(-x * 300)) * np.exp(-x * 10.5)
        out[m] += (np.sin(2 * np.pi * f * x) + 0.22 * np.sin(2 * np.pi * f * 2 * x)) * env * gain
    write("notify.wav", out, 0.34)


if __name__ == "__main__":
    heartbeat()
    impact()
    shatter()
    record_stop()
    glitch()
    whoosh()
    chime()
    shutter()
    notify()
    print(f"intro sound design written to {OUT}")
