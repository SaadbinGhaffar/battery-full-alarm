"""Generates the bundled alarm tones (16-bit mono WAV, seamless loops).

Run from the project root:  python scripts/make_tones.py
Output goes into the charged-alarm native module's res/raw folder.
"""
import math
import os
import struct
import wave

RATE = 22050
OUT = os.path.join("modules", "charged-alarm", "android", "src", "main", "res", "raw")


def square(phase, duty=0.5):
    return 1.0 if (phase % 1.0) < duty else -1.0


def env(t, length, attack=0.004, release=0.02):
    """Short fades so notes never click."""
    return max(0.0, min(1.0, t / attack, (length - t) / release))


def notes(seq, voice):
    """seq: (frequency or 0 for a rest, seconds)."""
    out = []
    for freq, length in seq:
        for i in range(int(length * RATE)):
            t = i / RATE
            out.append(0.0 if not freq else voice(freq, t, length) * env(t, length))
    return out


def siren():
    """Two-tone sweep, loud and urgent."""
    out, phase, total = [], 0.0, 3.0
    for i in range(int(total * RATE)):
        sweep = 0.5 - 0.5 * math.cos(2 * math.pi * i / RATE)  # one sweep per second
        phase += (650 + 850 * sweep) / RATE
        out.append(0.55 * square(phase, 0.4) + 0.35 * math.sin(2 * math.pi * phase))
    return out


def arcade():
    """Level-up arpeggio."""
    run = [523.25, 659.25, 783.99, 1046.5]
    up = [(f, 0.085) for f in run] + [(f * 1.125, 0.085) for f in run] + [(1318.5, 0.3), (0, 0.12)]
    return notes(up * 2 + [(0, 0.3)], lambda f, t, n: 0.6 * square(f * t, 0.25))


def digital():
    """Classic digital-watch quadruple beep."""
    return notes(([(2048, 0.07), (0, 0.06)] * 4 + [(0, 0.48)]) * 3, lambda f, t, n: 0.6 * square(f * t))


def chime():
    """Soft bell, for gentle wake-ups."""

    def bell(f, t, n):
        return 0.5 * math.exp(-3.2 * t) * (
            math.sin(2 * math.pi * f * t)
            + 0.45 * math.exp(-2 * t) * math.sin(2 * math.pi * f * 2.76 * t)
            + 0.25 * math.sin(2 * math.pi * f * 2 * t)
        )

    return notes([(659.25, 0.7), (523.25, 0.7), (587.33, 0.7), (392.0, 1.6), (0, 0.3)], bell)


def radar():
    """Pulsing sonar ping."""
    ping = lambda f, t, n: 0.8 * math.exp(-7 * t) * math.sin(2 * math.pi * (f + 60 * t) * t)
    return notes([(1174.7, 0.16), (1174.7, 0.16), (1568.0, 0.55), (0, 0.35)] * 2, ping)


def save(name, samples):
    peak = max(abs(s) for s in samples) or 1
    path = os.path.join(OUT, f"charged_tone_{name}.wav")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(s / peak * 0.92 * 32767)) for s in samples))
    print(path, round(len(samples) / RATE, 2), "s")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for tone in (siren, arcade, digital, chime, radar):
        save(tone.__name__, tone())
