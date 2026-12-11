"""Exact, test-only angular reference. Run from any directory with Python >= 3.9."""
import argparse
from bisect import bisect_right
from fractions import Fraction
from functools import lru_cache
import json
import math
from pathlib import Path
import random
import subprocess

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "tests/fixtures/varga-midpoint-signs.json"
DIVISIONS = (1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60)
SEED = 271_2026
ARCSEC = 3600


@lru_cache(maxsize=None)
def boundaries(division):
    edges = []
    for sign in range(12):
        if division == 30:
            # Unequal lengths in arcseconds, in order from the beginning of the sign.
            lengths = (5, 5, 8, 7, 5) if sign % 2 == 0 else (5, 7, 8, 5, 5)
            widths = [Fraction(length * ARCSEC) for length in lengths]
        else:
            widths = [Fraction(30 * ARCSEC, division)] * division
        position = Fraction(sign * 30 * ARCSEC)
        for width in widths:
            edges.append(position / ARCSEC)
            position += width
    return edges + [Fraction(360)]


def regenerate():
    # The independent traditional sign table is generated at unambiguous midpoints.
    # Ship it so the exact boundary regression has no third-party dependency.
    from importlib.metadata import version
    assert version("PyJHora") == "4.8.7"
    from jhora.horoscope.chart import charts
    table = {}
    for division in DIVISIONS:
        edges = boundaries(division)
        cells = []
        for start, end in zip(edges, edges[1:]):
            mid = (start + end) / 2
            sign, angle = divmod(mid, 30)
            rows = charts.divisional_positions_from_rasi_positions(
                [["L", [int(sign), float(angle)]]],
                divisional_chart_factor=division, chart_method=2 if division == 2 else 1)
            cells.append("0123456789ab"[int(rows[0][1][0])])
        count = len(cells) // 12
        table[f"D{division}"] = ["".join(cells[i:i+count]) for i in range(0, len(cells), count)]
    return {"source": "PyJHora 4.8.7, D2 method 2, others method 1; hex 0=Aries, b=Pisces", "signs": table}


def canonical(x):
    exact = Fraction.from_float(x) % 360
    rounded = float(exact)
    # Directed normalization cannot round a genuine predecessor onto an edge.
    return math.nextafter(rounded, -math.inf) if Fraction.from_float(rounded) > exact else rounded


@lru_cache(maxsize=None)
def rounded_edges(division):
    return [Fraction.from_float(float(q)) for q in boundaries(division)]


def vectors(division, rng):
    edges = boundaries(division)
    for left, right in zip(edges, edges[1:]):
        center = float(left)
        yield center
        # Includes both strict rational neighbors, also when center rounds up or down.
        yield math.nextafter(center, -math.inf)
        yield math.nextafter(center, math.inf)
        yield float((left + right) / 2)
        for arc in ("0.001", "0.01", "0.1", "1", "10"):
            offset = Fraction(arc) / ARCSEC
            yield float(left - offset)
            yield float(left + offset)
        yield float(left - 360)
        yield float(left + 720)
    for x in (360.0, -360.0, 720.0, -0.0, -30.0, 390.0, 1e20, -1e20,
              float.fromhex("0x1.fffffffffffffp1023"), -float.fromhex("0x1.fffffffffffffp1023")):
        yield x
        for side in (0.0, math.inf if x < 0 else -math.inf):
            yield math.nextafter(x, side)
    # A negative input can have a smaller ULP than its positive residue.
    for edge in (-10.0, -40.0, -80.0, -120.0, -150.0):
        yield math.nextafter(edge, -math.inf)
        yield edge
        yield math.nextafter(edge, math.inf)
    yield math.nextafter(360.0, math.inf)
    yield math.nextafter(0.0, math.inf)
    for _ in range(6250):
        yield rng.uniform(-1440, 1440)


def expected(division, x, table):
    q = Fraction.from_float(canonical(x))
    edges = rounded_edges(division)
    k = bisect_right(edges, q) - 1
    count = (len(edges) - 1) // 12
    s, p = divmod(k, count)
    zodiac = int(table[f"D{division}"][s][p], 16)
    distance = float(min(q - edges[k], edges[k+1] - q) * ARCSEC)
    # The same 108 cells determine D1 nakshatra and pada.
    pada = bisect_right(rounded_edges(9), q) - 1
    nak_edges = rounded_edges(9)
    left = nak_edges[(pada // 4) * 4]
    right = nak_edges[(pada // 4 + 1) * 4]
    fraction = min(float((q - left) / (right - left)), math.nextafter(1.0, 0.0))
    projection = None
    if division in (9, 10):
        upper = (zodiac + 1) * 30
        projection = min(float(zodiac * 30 + (q - edges[k]) * division),
                         math.nextafter(float(upper), -math.inf))
    return [x, s, p, zodiac, distance, pada, projection, fraction]


def run():
    table = json.loads(FIXTURE.read_text())["signs"]
    rng = random.Random(SEED)
    total = 0
    for division in DIVISIONS:
        rows = [expected(division, x, table) for x in vectors(division, rng)]
        # Node only sees expected answers after the independent reference has classified each input.
        subprocess.run(["node", "--experimental-strip-types", str(ROOT / "tools/varga-precision-check.mjs"),
                        str(division)], input=json.dumps(rows, allow_nan=False), text=True, check=True)
        total += len(rows)
        print(f"D{division} cells={len(boundaries(division))-1} vectors={len(rows)} PASS", flush=True)
    print(f"PASS vectors={total} seeded_pairs=100000 seed={SEED}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--regenerate", action="store_true")
    parser.add_argument("--verify-table", action="store_true")
    args = parser.parse_args()
    if args.regenerate:
        FIXTURE.write_text(json.dumps(regenerate(), indent=2) + "\n")
    elif args.verify_table:
        assert regenerate() == json.loads(FIXTURE.read_text()), "independent profile table mismatch"
        print("PASS external PyJHora midpoint signs for every cell")
    else:
        run()
