"""Finds the pen strokes inside the handwriting font and writes them to src/glyphs.js.

    pip install numpy scipy pillow fonttools
    python3 scripts/ink.py

Each letter is drawn large and thinned to its centre line. The line is walked from a free end,
straight on at crossings, and the distance to the edge gives the pen's width at every point.
Run it again only when the page needs a letter that CHARS doesn't hold.
"""
import json
import math
import tempfile
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
CHARS = "read this slowly this case is not proved"
EM, PAD, STEP = 400, 160, 9

with tempfile.TemporaryDirectory() as tmp:
    ttf = TTFont(ROOT / "fonts/hand.woff2")
    ttf.flavor = None
    ttf.save(f"{tmp}/hand.ttf")
    FONT = ImageFont.truetype(f"{tmp}/hand.ttf", EM)
    ASCENT, DESCENT = FONT.getmetrics()

RING = [(1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1)]
NEAR = [(0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)]


def thin(shape):
    """Zhang-Suen thinning."""
    a = np.pad(shape.astype(np.uint8), 1)
    while True:
        changed = False
        for turn in (0, 1):
            n = [np.roll(np.roll(a, dy, 0), dx, 1) for dy, dx in RING]
            count = sum(p.astype(int) for p in n)
            rises = sum(((n[i] == 0) & (n[(i + 1) % 8] == 1)).astype(int) for i in range(8))
            p2, p4, p6, p8 = n[0], n[2], n[4], n[6]
            if turn == 0:
                edge = (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else:
                edge = (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            drop = (a == 1) & (count >= 2) & (count <= 6) & (rises == 1) & edge
            if drop.any():
                a[drop] = 0
                changed = True
        if not changed:
            return a[1:-1, 1:-1]


def heading(points):
    d = np.array(points[-1], float) - np.array(points[0], float)
    return d / (np.hypot(*d) + 1e-6)


def edges_of(points, near, degree):
    """The runs of centre line between free ends and crossings."""
    nodes = {p for p in points if degree[p] != 2}
    if not nodes and len(points) > 1:
        nodes = {min(points, key=lambda p: p[1])}
    used, edges = set(), []
    for start in list(nodes):
        for first in near(start):
            if (start, first) in used:
                continue
            path = [start, first]
            used |= {(start, first), (first, start)}
            while path[-1] not in nodes:
                onward = [q for q in near(path[-1]) if (path[-1], q) not in used and q != path[-2]]
                if not onward:
                    break
                used |= {(path[-1], onward[0]), (onward[0], path[-1])}
                path.append(onward[0])
            edges.append(path)
    return edges


def join(edges):
    """Pen strokes: start at a free end on the left and go straight on at every crossing."""
    strokes, left = [], edges[:]
    while left:
        starts = []
        for edge in left:
            for backwards in (0, 1):
                s = edge[-1] if backwards else edge[0]
                free = sum(1 for o in left for e in (o[0], o[-1]) if abs(e[0] - s[0]) + abs(e[1] - s[1]) < 12)
                starts.append((free > 1, s[1] + 0.35 * s[0], len(starts), backwards, edge))
        *_, backwards, edge = min(starts, key=lambda c: c[:3])
        left.remove(edge)
        path = edge[::-1] if backwards else edge[:]
        while True:
            going, best = heading(path[-16:]), None
            for other in left:
                for backwards in (0, 1):
                    s = other[-1] if backwards else other[0]
                    gap = math.hypot(s[0] - path[-1][0], s[1] - path[-1][1])
                    if gap >= 14:
                        continue
                    onward = other[::-1] if backwards else other
                    score = float(going @ heading(onward[:16])) - gap * 0.02
                    if best is None or score > best[0]:
                        best = (score, other, onward)
            if not best or best[0] < -0.35:
                break
            left.remove(best[1])
            path += best[2]
        strokes.append(path)
    return strokes


def glyph(char):
    advance = FONT.getlength(char)
    im = Image.new("L", (int(advance) + 2 * PAD, ASCENT + DESCENT + 2 * PAD))
    ImageDraw.Draw(im).text((PAD, PAD), char, font=FONT, fill=255)
    shape = np.array(im) > 127
    width = round(advance / EM * 1000)
    if not shape.any():
        return width, []
    depth = ndimage.distance_transform_edt(shape)
    line = thin(shape)
    points = set(map(tuple, np.argwhere(line)))

    def near(p):
        found = [q for q in ((p[0] + dy, p[1] + dx) for dy, dx in NEAR) if q in points]
        beside = [q for q in found if abs(q[0] - p[0]) + abs(q[1] - p[1]) == 1]
        # A diagonal that a direct neighbour already leads to would count the same step twice.
        return beside + [q for q in found if q not in beside and not any(abs(q[0] - r[0]) + abs(q[1] - r[1]) == 1 for r in beside)]

    parts, count = ndimage.label(line, np.ones((3, 3)))
    parts = [[tuple(p) for p in np.argwhere(parts == k)] for k in range(1, count + 1)]
    strokes = []
    for part in sorted(parts, key=lambda p: -len(p)):
        degree = {p: len(near(p)) for p in part}
        edges = edges_of(part, near, degree)
        if not edges:
            strokes.append([part[0], part[0]])
            continue
        spur = lambda e: len(e) < depth[e[0]] * 1.2 + depth[e[-1]] * 0.4 and 1 in (degree[e[0]], degree[e[-1]])
        strokes += join([e for e in edges if len(edges) == 1 or not spur(e)])

    out = []
    for stroke in strokes:
        path = np.array(stroke, float)
        r = np.array([depth[int(y), int(x)] for y, x in path])
        if len(path) > 8:
            k = np.ones(9) / 9
            wide = np.pad(path, ((4, 4), (0, 0)), "edge")
            path = np.stack([np.convolve(wide[:, i], k, "valid") for i in (0, 1)], 1)
            r = np.convolve(np.pad(r, 4, "edge"), k, "valid")
        em = lambda v: round(v / EM * 1000)
        out.append([[em(path[i, 1] - PAD), em(path[i, 0] - PAD - ASCENT), em(r[i])] for i in sorted({*range(0, len(path), STEP), len(path) - 1})])
    return width, out


glyphs = {c: glyph(c) for c in sorted(set(CHARS))}
# The walk can't tell which way a hand moves, so these are put in writing order by eye.
ORDER = {
    "e": lambda s: [s[0][::-1]],
    "a": lambda s: [s[0][::-1]],
    "s": lambda s: [s[0][::-1]],
    "h": lambda s: [s[1][::-1], s[0]],
    "t": lambda s: [s[2][::-1] + s[1], s[0]],
}
for char, order in ORDER.items():
    glyphs[char] = (glyphs[char][0], order(glyphs[char][1]))


def pack(stroke):
    """x, y, r for the first point, then each point as its step from the one before, with its own r."""
    flat = list(stroke[0])
    for (ax, ay, _), (bx, by, r) in zip(stroke, stroke[1:]):
        flat += [bx - ax, by - ay, r]
    return flat


rows = ",\n".join(f"{json.dumps(c)}:{json.dumps([w, *map(pack, s)], separators=(',', ':'))}" for c, (w, s) in glyphs.items())
note = "// Made by scripts/ink.py from fonts/hand.woff2: letter to [advance, ...strokes], in 1/1000 em, y down from the baseline.\n"
(ROOT / "src/glyphs.js").write_text(f"{note}export default {{\n{rows}\n}};\n")
print(f"src/glyphs.js: {len(glyphs)} letters")
