"""Draw the original MiniOS app icon as pixel-art SVGs (16 px and 32 px grids).

A beveled retro window with a navy title bar and close box, showing a teal
sky, a yellow sun and green hills: "your desktop in a window".
usage: python3 make_icon.py <out_dir>
"""
import math
import pathlib
import sys

PAL = {
    "K": "#000000", "W": "#ffffff", "L": "#dfdfdf", "G": "#c0c0c0", "D": "#808080",
    "N": "#000080", "B": "#1084d0", "T": "#008080", "t": "#1a9a9a",
    "Y": "#ffd800", "y": "#ffef7a", "g": "#3ca03c", "h": "#257a25",
}


def grid(n):
    return [["." for _ in range(n)] for _ in range(n)]


def rect(c, x0, y0, x1, y1, k):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            c[y][x] = k


def window(c, x0, y0, x1, y1, bevel):
    """Raised Win9x-style frame; returns the client-area box."""
    rect(c, x0, y0, x1, y1, "G")
    for i in range(bevel):
        hi = "W" if (bevel == 1 or i == 1) else "L"
        lo = "K" if i == 0 else "D"
        for x in range(x0 + i, x1 - i + 1):
            c[y0 + i][x] = hi
            c[y1 - i][x] = lo
        for y in range(y0 + i, y1 - i + 1):
            c[y][x0 + i] = hi
            c[y][x1 - i] = lo
    return x0 + bevel, y0 + bevel, x1 - bevel, y1 - bevel


def scene(c, x0, y0, x1, y1, sun_r, sun_c):
    rect(c, x0, y0, x1, y1, "T")
    w = x1 - x0 + 1
    h = y1 - y0 + 1
    # lighter band of sky near the horizon
    for y in range(y0 + h // 2, y1 + 1):
        for x in range(x0, x1 + 1):
            c[y][x] = "t"
    cx, cy = sun_c
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if d <= sun_r:
                c[y][x] = "y" if d <= sun_r * 0.45 and sun_r > 2 else "Y"
    # two overlapping hills
    for x in range(x0, x1 + 1):
        u = (x - x0 + 0.5) / w
        back = y1 - h * (0.42 * math.exp(-((u - 0.25) / 0.30) ** 2))
        front = y1 - h * (0.30 * math.exp(-((u - 0.80) / 0.28) ** 2) + 0.10)
        for y in range(y0, y1 + 1):
            if y + 0.5 >= back:
                c[y][x] = "h"
            if y + 0.5 >= front:
                c[y][x] = "g"


def icon32():
    c = grid(32)
    cx0, cy0, cx1, cy1 = window(c, 1, 2, 30, 29, 2)
    # title bar with a close box
    rect(c, cx0 + 1, cy0 + 1, cx1 - 1, cy0 + 7, "N")
    for x in range(cx0 + 1, cx1):
        if (x - cx0) / (cx1 - cx0) > 0.55:
            for y in range(cy0 + 1, cy0 + 8):
                c[y][x] = "B"
    bx0, by0 = cx1 - 8, cy0 + 1
    ix0, iy0, _, _ = window(c, bx0, by0, bx0 + 6, by0 + 6, 1)
    for d in range(1, 4):
        c[iy0 + d][ix0 + d] = "K"
        c[iy0 + d][ix0 + 4 - d] = "K"
    # sunken client area
    sx0, sy0, sx1, sy1 = cx0 + 1, cy0 + 9, cx1 - 1, cy1 - 1
    for x in range(sx0, sx1 + 1):
        c[sy0][x] = "D"
        c[sy1][x] = "W"
    for y in range(sy0, sy1 + 1):
        c[y][sx0] = "D"
        c[y][sx1] = "W"
    scene(c, sx0 + 1, sy0 + 1, sx1 - 1, sy1 - 1, 3.2, (sx1 - 6.5, sy0 + 5.5))
    return c


def icon16():
    c = grid(16)
    cx0, cy0, cx1, cy1 = window(c, 0, 1, 15, 14, 1)
    rect(c, cx0, cy0, cx1, cy0 + 2, "N")
    for x in range(cx0 + 8, cx1 + 1):
        for y in range(cy0, cy0 + 3):
            c[y][x] = "B"
    c[cy0 + 1][cx1 - 1] = "W"  # close box
    scene(c, cx0, cy0 + 3, cx1, cy1, 1.6, (cx1 - 3.0, cy0 + 5.5))
    return c


def svg(c):
    n = len(c)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" width="{n}" height="{n}" shape-rendering="crispEdges">']
    for y, row in enumerate(c):
        x = 0
        while x < n:
            k = row[x]
            run = 1
            while x + run < n and row[x + run] == k:
                run += 1
            if k != ".":
                out.append(f'<rect x="{x}" y="{y}" width="{run}" height="1" fill="{PAL[k]}"/>')
            x += run
    out.append("</svg>")
    return "\n".join(out) + "\n"


out = pathlib.Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
(out / "icon-16.svg").write_text(svg(icon16()))
(out / "icon-32.svg").write_text(svg(icon32()))
def pam(c, path):
    n = len(c); data = bytearray()
    for row in c:
        for k in row:
            if k == ".":
                data += bytes(4)
            else:
                h = PAL[k]; data += bytes(int(h[i:i + 2], 16) for i in (1, 3, 5)) + b"\xff"
    path.write_bytes(f"P7\nWIDTH {n}\nHEIGHT {n}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n".encode() + bytes(data))


pam(icon16(), out / "icon-16.pam")
pam(icon32(), out / "icon-32.pam")
for name, c in (("16", icon16()), ("32", icon32())):
    print(name)
    print("\n".join("".join(r) for r in c))
