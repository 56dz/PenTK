#!/usr/bin/env python3
"""Generate crisp, supersampled vector-style PNG icons for PenDouyin (zero emoji)."""
import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_DIR = os.path.join(ROOT, 'src', 'assets', 'icons')
os.makedirs(ICON_DIR, exist_ok=True)

SCALE = 6  # 6x supersampling for silky anti-aliasing

WHITE = (247, 248, 250, 255)
DIM = (158, 163, 180, 255)
MUTED = (128, 133, 150, 255)
ROSE = (254, 44, 85, 255)
ROSE_GLOW = (254, 44, 85, 92)
CYAN = (37, 244, 238, 255)
GOLD = (250, 205, 21, 255)
DARK_BG = (13, 14, 20, 255)
DARK_CARD = (23, 25, 34, 255)
TRANSP = (0, 0, 0, 0)


def new_canvas(size):
    return Image.new('RGBA', (size * SCALE, size * SCALE), TRANSP)


def finish(img, size, path):
    out = img.resize((size, size), Image.Resampling.LANCZOS)
    out.save(path, 'PNG')


def cap(d, x, y, r, color):
    d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def round_line(d, p0, p1, width, color):
    d.line([p0, p1], fill=color, width=width)
    r = width * 0.5
    cap(d, p0[0], p0[1], r, color)
    cap(d, p1[0], p1[1], r, color)


def round_polyline(d, pts, width, color):
    r = width * 0.5
    for i in range(len(pts) - 1):
        d.line([pts[i], pts[i + 1]], fill=color, width=width)
    for px, py in pts:
        cap(d, px, py, r, color)


def round_arc(d, bbox, start_deg, end_deg, width, color):
    d.arc(bbox, start=start_deg, end=end_deg, fill=color, width=width)
    cx = (bbox[0] + bbox[2]) * 0.5
    cy = (bbox[1] + bbox[3]) * 0.5
    rx = (bbox[2] - bbox[0]) * 0.5 - width * 0.5
    ry = (bbox[3] - bbox[1]) * 0.5 - width * 0.5
    r = width * 0.5
    for deg in (start_deg, end_deg):
        rad = math.radians(deg)
        cap(d, cx + math.cos(rad) * rx, cy + math.sin(rad) * ry, r, color)


def draw_rounded_triangle(d, pts, corner_r, color):
    """Draw a sleek rounded-corner triangle via inset polygon + circles + thick edges."""
    cx = sum(p[0] for p in pts) / 3.0
    cy = sum(p[1] for p in pts) / 3.0
    inset = []
    for x, y in pts:
        dx, dy = cx - x, cy - y
        dist = math.hypot(dx, dy) or 1.0
        inset.append((x + dx / dist * corner_r, y + dy / dist * corner_r))
    d.polygon(inset, fill=color)
    w = max(2, int(round(corner_r * 2.0)))
    round_polyline(d, inset + [inset[0]], w, color)


def draw_note_glyph(draw, cx, cy, unit, color, dx=0, dy=0):
    """Refined geometric Douyin musical note glyph with rounded terminals."""
    s = unit
    ox = cx + dx * s
    oy = cy + dy * s
    w = max(3, int(round(s * 0.21)))
    r_cap = w * 0.5

    stem_x0 = ox + s * 0.04
    stem_x1 = stem_x0 + w
    stem_cx = (stem_x0 + stem_x1) * 0.5
    stem_y0 = oy - s * 0.54
    stem_y1 = oy + s * 0.24
    draw.rectangle([stem_x0, stem_y0, stem_x1, stem_y1], fill=color)
    cap(draw, stem_cx, stem_y0, r_cap, color)

    rx = s * 0.33
    loop_cx = stem_x1 - w * 0.5 - rx * 0.66
    loop_cy = oy + s * 0.24
    round_arc(
        draw,
        [loop_cx - rx, loop_cy - rx, loop_cx + rx, loop_cy + rx],
        22, 305, w, color
    )

    hook_r = s * 0.33
    hook_cx = stem_x0 + hook_r + w * 0.32
    hook_cy = stem_y0 + hook_r * 0.02
    round_arc(
        draw,
        [hook_cx - hook_r, hook_cy - hook_r, hook_cx + hook_r, hook_cy + hook_r],
        92, 200, w, color
    )


def make_app_icon(path, size=128, with_bg=True):
    W = size * SCALE
    img = Image.new('RGBA', (W, W), TRANSP)
    d = ImageDraw.Draw(img)
    if with_bg:
        r = int(W * 0.25)
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=r, fill=DARK_BG)
        # Subtle elevated inner sheen ring
        m = int(W * 0.025)
        d.rounded_rectangle(
            [m, m, W - m - 1, W - m - 1],
            radius=int(r * 0.90),
            outline=(255, 255, 255, 30),
            width=max(2, int(SCALE * 1.1))
        )
    cx, cy = W * 0.50, W * 0.52
    unit = W * 0.52 if with_bg else W * 0.64

    cyan_layer = Image.new('RGBA', (W, W), TRANSP)
    draw_note_glyph(ImageDraw.Draw(cyan_layer), cx, cy, unit, CYAN, dx=-0.052, dy=-0.042)
    img = Image.alpha_composite(img, cyan_layer)

    rose_layer = Image.new('RGBA', (W, W), TRANSP)
    draw_note_glyph(ImageDraw.Draw(rose_layer), cx, cy, unit, ROSE, dx=0.052, dy=0.042)
    img = Image.alpha_composite(img, rose_layer)

    white_layer = Image.new('RGBA', (W, W), TRANSP)
    draw_note_glyph(ImageDraw.Draw(white_layer), cx, cy, unit, WHITE, dx=0, dy=0)
    img = Image.alpha_composite(img, white_layer)

    finish(img, size, path)


def make_tab_feed(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    pad = W * 0.15
    lw = int(round(SCALE * 2.6))
    if filled:
        d.rounded_rectangle([pad, pad, W - pad, W - pad], radius=W * 0.24, fill=color)
        tri = [(W * 0.41, W * 0.33), (W * 0.41, W * 0.67), (W * 0.69, W * 0.50)]
        draw_rounded_triangle(d, tri, W * 0.035, DARK_BG)
    else:
        d.rounded_rectangle([pad, pad, W - pad, W - pad], radius=W * 0.24, outline=color, width=lw)
        tri = [(W * 0.42, W * 0.35), (W * 0.42, W * 0.65), (W * 0.67, W * 0.50)]
        draw_rounded_triangle(d, tri, W * 0.03, color)
    finish(img, size, path)


def make_tab_follow(path, color, filled=False, size=48):
    """Following tab icon: person silhouette + checkmark badge (distinct from Mine)."""
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.5))
    hr = W * 0.145
    hx, hy = W * 0.39, W * 0.32
    body = [W * 0.12, W * 0.55, W * 0.66, W * 0.99]
    if filled:
        d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=color)
        d.pieslice(body, start=180, end=360, fill=color)
        d.rounded_rectangle([W * 0.12, W * 0.72, W * 0.66, W * 0.83], radius=W * 0.055, fill=color)
    else:
        d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], outline=color, width=lw)
        round_arc(d, body, 192, 348, lw, color)
    # Checkmark on the right side
    ck_w = int(round(SCALE * 2.6))
    round_polyline(
        d,
        [(W * 0.63, W * 0.54), (W * 0.73, W * 0.64), (W * 0.89, W * 0.44)],
        ck_w,
        color
    )
    finish(img, size, path)


def make_tab_msg(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.6))
    box = [W * 0.14, W * 0.18, W * 0.86, W * 0.72]
    if filled:
        d.rounded_rectangle(box, radius=W * 0.20, fill=color)
        d.polygon([(W * 0.29, W * 0.69), (W * 0.25, W * 0.85), (W * 0.46, W * 0.69)], fill=color)
        cap(d, W * 0.255, W * 0.84, W * 0.025, color)
        for fx in (0.34, 0.50, 0.66):
            r = W * 0.044
            d.ellipse([W * fx - r, W * 0.45 - r, W * fx + r, W * 0.45 + r], fill=DARK_BG)
    else:
        d.rounded_rectangle(box, radius=W * 0.20, outline=color, width=lw)
        round_polyline(d, [(W * 0.30, W * 0.71), (W * 0.26, W * 0.84), (W * 0.46, W * 0.71)], lw, color)
        for fx in (0.35, 0.50, 0.65):
            r = W * 0.040
            d.ellipse([W * fx - r, W * 0.45 - r, W * fx + r, W * 0.45 + r], fill=color)
    finish(img, size, path)


def make_tab_mine(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.6))
    hr = W * 0.165
    hx, hy = W * 0.5, W * 0.32
    body = [W * 0.17, W * 0.56, W * 0.83, W * 1.04]
    if filled:
        d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=color)
        d.pieslice(body, start=180, end=360, fill=color)
        # Soften bottom corners of shoulder arc
        d.rounded_rectangle([W * 0.17, W * 0.74, W * 0.83, W * 0.86], radius=W * 0.06, fill=color)
    else:
        d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], outline=color, width=lw)
        round_arc(d, body, 192, 348, lw, color)
    finish(img, size, path)


def make_tab_set(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    cx, cy = W * 0.5, W * 0.5
    lw = int(round(SCALE * 2.6))
    tooth_w = int(round(SCALE * 4.2))
    for i in range(6):
        ang = i * math.pi / 3.0 - math.pi / 6.0
        x0 = cx + math.cos(ang) * W * 0.25
        y0 = cy + math.sin(ang) * W * 0.25
        x1 = cx + math.cos(ang) * W * 0.36
        y1 = cy + math.sin(ang) * W * 0.36
        round_line(d, (x0, y0), (x1, y1), tooth_w, color)
    r_out = W * 0.28
    r_in = W * 0.115
    if filled:
        d.ellipse([cx - r_out, cy - r_out, cx + r_out, cy + r_out], fill=color)
        d.ellipse([cx - r_in, cy - r_in, cx + r_in, cy + r_in], fill=DARK_BG)
    else:
        d.ellipse([cx - r_out, cy - r_out, cx + r_out, cy + r_out], fill=DARK_BG)
        d.ellipse([cx - r_out, cy - r_out, cx + r_out, cy + r_out], outline=color, width=lw)
        d.ellipse([cx - r_in, cy - r_in, cx + r_in, cy + r_in], outline=color, width=lw)
    finish(img, size, path)


def make_back(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 3.1))
    round_polyline(d, [(W * 0.60, W * 0.22), (W * 0.32, W * 0.50), (W * 0.60, W * 0.78)], lw, color)
    finish(img, size, path)


def make_play(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    pts = [(W * 0.29, W * 0.20), (W * 0.29, W * 0.80), (W * 0.78, W * 0.50)]
    draw_rounded_triangle(d, pts, W * 0.05, color)
    finish(img, size, path)


def make_pause(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    r = W * 0.065
    d.rounded_rectangle([W * 0.26, W * 0.21, W * 0.42, W * 0.79], radius=r, fill=color)
    d.rounded_rectangle([W * 0.58, W * 0.21, W * 0.74, W * 0.79], radius=r, fill=color)
    finish(img, size, path)


def make_chevron_v(path, up=True, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 3.1))
    if up:
        pts = [(W * 0.24, W * 0.61), (W * 0.50, W * 0.35), (W * 0.76, W * 0.61)]
    else:
        pts = [(W * 0.24, W * 0.39), (W * 0.50, W * 0.65), (W * 0.76, W * 0.39)]
    round_polyline(d, pts, lw, color)
    finish(img, size, path)


def make_heart(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    pts = []
    for k in range(144):
        t = 2.0 * math.pi * k / 144.0
        x = 16.0 * (math.sin(t) ** 3)
        y = 13.0 * math.cos(t) - 5.0 * math.cos(2 * t) - 2.0 * math.cos(3 * t) - math.cos(4 * t)
        px = W * 0.5 + x * (W * 0.0225)
        py = W * 0.47 - y * (W * 0.0225)
        pts.append((px, py))
    if filled:
        d.polygon(pts, fill=color)
    else:
        lw = int(round(SCALE * 2.6))
        d.line(pts + [pts[0]], fill=color, width=lw, joint='curve')
    finish(img, size, path)


def make_star(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    cx, cy = W * 0.5, W * 0.52
    r_out = W * 0.36
    r_in = W * 0.165
    pts = []
    for i in range(10):
        ang = -math.pi / 2.0 + i * math.pi / 5.0
        r = r_out if i % 2 == 0 else r_in
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    if filled:
        d.polygon(pts, fill=color)
        round_polyline(d, pts + [pts[0]], int(round(SCALE * 2.2)), color)
    else:
        round_polyline(d, pts + [pts[0]], int(round(SCALE * 2.5)), color)
    finish(img, size, path)


def make_comment(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.6))
    box = [W * 0.14, W * 0.19, W * 0.86, W * 0.72]
    if filled:
        d.rounded_rectangle(box, radius=W * 0.20, fill=color)
        d.polygon([(W * 0.33, W * 0.69), (W * 0.28, W * 0.85), (W * 0.50, W * 0.69)], fill=color)
        cap(d, W * 0.285, W * 0.84, W * 0.024, color)
        for fx in (0.34, 0.50, 0.66):
            r = W * 0.042
            d.ellipse([W * fx - r, W * 0.455 - r, W * fx + r, W * 0.455 + r], fill=DARK_BG)
    else:
        d.rounded_rectangle(box, radius=W * 0.20, outline=color, width=lw)
        round_polyline(d, [(W * 0.33, W * 0.71), (W * 0.28, W * 0.84), (W * 0.49, W * 0.71)], lw, color)
        for fx in (0.35, 0.50, 0.65):
            r = W * 0.038
            d.ellipse([W * fx - r, W * 0.455 - r, W * fx + r, W * 0.455 + r], fill=color)
    finish(img, size, path)


def make_follow(path, color, added=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 3.0))
    if added:
        round_polyline(d, [(W * 0.22, W * 0.52), (W * 0.42, W * 0.72), (W * 0.78, W * 0.30)], lw, color)
    else:
        round_line(d, (W * 0.50, W * 0.22), (W * 0.50, W * 0.78), lw, color)
        round_line(d, (W * 0.22, W * 0.50), (W * 0.78, W * 0.50), lw, color)
    finish(img, size, path)


def make_rotate(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.6))
    d.rounded_rectangle([W * 0.28, W * 0.18, W * 0.72, W * 0.82], radius=W * 0.09, outline=color, width=lw)
    round_line(d, (W * 0.44, W * 0.72), (W * 0.56, W * 0.72), lw, color)
    round_arc(d, [W * 0.12, W * 0.28, W * 0.88, W * 0.72], 145, 215, int(round(SCALE * 2.2)), CYAN)
    finish(img, size, path)


def make_full(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.8))
    m, k = W * 0.19, W * 0.37
    round_polyline(d, [(m, k), (m, m), (k, m)], lw, color)
    round_polyline(d, [(W - k, m), (W - m, m), (W - m, k)], lw, color)
    round_polyline(d, [(m, W - k), (m, W - m), (k, W - m)], lw, color)
    round_polyline(d, [(W - k, W - m), (W - m, W - m), (W - m, W - k)], lw, color)
    finish(img, size, path)


def make_refresh(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.8))
    round_arc(d, [W * 0.20, W * 0.20, W * 0.80, W * 0.80], 42, 316, lw, color)
    tri = [(W * 0.67, W * 0.14), (W * 0.85, W * 0.33), (W * 0.60, W * 0.36)]
    draw_rounded_triangle(d, tri, W * 0.022, color)
    finish(img, size, path)


def make_send(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    pts = [(W * 0.16, W * 0.47), (W * 0.84, W * 0.18), (W * 0.56, W * 0.84), (W * 0.45, W * 0.56)]
    d.polygon(pts, fill=color)
    round_polyline(d, pts + [pts[0]], int(round(SCALE * 1.6)), color)
    finish(img, size, path)


def make_share(path, color=WHITE, size=48):
    """Douyin Web right-action-stack curved forward/share arrow icon (filled, clean silhouette)."""
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE

    def cubic(p0, p1, p2, p3, steps=36):
        out = []
        for i in range(steps + 1):
            t = i / float(steps)
            mt = 1.0 - t
            x = (mt ** 3) * p0[0] + 3 * (mt ** 2) * t * p1[0] + 3 * mt * (t ** 2) * p2[0] + (t ** 3) * p3[0]
            y = (mt ** 3) * p0[1] + 3 * (mt ** 2) * t * p1[1] + 3 * mt * (t ** 2) * p2[1] + (t ** 3) * p3[1]
            out.append((x, y))
        return out

    # Iconic Douyin curved forward arrow with smooth beveled tip & corners
    top_wing_l = (W * 0.51, W * 0.21)
    top_wing_r = (W * 0.56, W * 0.20)
    tip_top = (W * 0.84, W * 0.43)
    tip_bot = (W * 0.84, W * 0.49)
    bot_wing_r = (W * 0.56, W * 0.72)
    bot_wing_l = (W * 0.51, W * 0.71)
    top_neck = (W * 0.51, W * 0.34)
    bot_neck = (W * 0.51, W * 0.58)
    tail_top = (W * 0.14, W * 0.76)
    tail_bot = (W * 0.16, W * 0.78)

    upper_curve = cubic(top_neck, (W * 0.27, W * 0.34), (W * 0.15, W * 0.52), tail_top)
    lower_curve = cubic(tail_bot, (W * 0.24, W * 0.61), (W * 0.37, W * 0.57), bot_neck)

    poly = (
        [tip_top, tip_bot, bot_wing_r, bot_wing_l, bot_neck]
        + list(reversed(lower_curve))
        + list(reversed(upper_curve))
        + [top_neck, top_wing_l, top_wing_r]
    )
    d.polygon(poly, fill=color)
    # Smoothly round the tip only (flush inside the bevel)
    cap(d, W * 0.835, W * 0.46, W * 0.030, color)
    finish(img, size, path)


def make_tab_discover(path, color, filled=False, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.5))
    r = W * 0.085
    boxes = [
        [W * 0.16, W * 0.16, W * 0.45, W * 0.45],
        [W * 0.55, W * 0.16, W * 0.84, W * 0.45],
        [W * 0.16, W * 0.55, W * 0.45, W * 0.84],
        [W * 0.55, W * 0.55, W * 0.84, W * 0.84],
    ]
    for b in boxes:
        if filled:
            d.rounded_rectangle(b, radius=r, fill=color)
        else:
            d.rounded_rectangle(b, radius=r, outline=color, width=lw)
    finish(img, size, path)


def make_tab_search(path, color, filled=False, size=48):
    """Douyin Web sidebar & search-bar magnifying glass icon."""
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * (3.1 if filled else 2.6)))
    cx, cy = W * 0.44, W * 0.44
    r = W * 0.26
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=lw)
    if filled:
        # Inner subtle highlight ring for active solid feel without losing lens clarity
        r2 = W * 0.21
        d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], outline=color, width=int(round(SCALE * 1.4)))
    hx0 = cx + r * 0.72
    hy0 = cy + r * 0.72
    hx1 = W * 0.83
    hy1 = W * 0.83
    round_line(d, (hx0, hy0), (hx1, hy1), int(round(SCALE * (3.3 if filled else 2.8))), color)
    finish(img, size, path)


def make_close(path, color=WHITE, size=48):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 3.0))
    m0, m1 = W * 0.26, W * 0.74
    round_line(d, (m0, m0), (m1, m1), lw, color)
    round_line(d, (m1, m0), (m0, m1), lw, color)
    finish(img, size, path)


def make_emoji(path, color=DIM, filled=False, size=48):
    """Crisp circular smiley face icon for DM emoji picker toggle."""
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    lw = int(round(SCALE * 2.6))
    box = [W * 0.16, W * 0.16, W * 0.84, W * 0.84]
    fg = DARK_BG if filled else color
    if filled:
        d.ellipse(box, fill=color)
    else:
        d.ellipse(box, outline=color, width=lw)
    eye_r = W * 0.048
    for ex in (0.385, 0.615):
        cx, cy = W * ex, W * 0.42
        d.ellipse([cx - eye_r, cy - eye_r, cx + eye_r, cy + eye_r], fill=fg)
    smile_box = [W * 0.30, W * 0.33, W * 0.70, W * 0.69]
    round_arc(d, smile_box, 26, 154, lw, fg)
    finish(img, size, path)


def make_dot(path, color=ROSE, size=24):
    img = new_canvas(size)
    d = ImageDraw.Draw(img)
    W = size * SCALE
    # Soft outer halo + crisp bright core
    d.ellipse([W * 0.08, W * 0.08, W * 0.92, W * 0.92], fill=ROSE_GLOW)
    d.ellipse([W * 0.24, W * 0.24, W * 0.76, W * 0.76], fill=color)
    finish(img, size, path)


def main():
    if not os.path.exists(os.path.join(ROOT, 'app_icon.png')):
        make_app_icon(os.path.join(ROOT, 'app_icon.png'), size=128, with_bg=True)
    if not os.path.exists(os.path.join(ICON_DIR, 'logo.png')):
        make_app_icon(os.path.join(ICON_DIR, 'logo.png'), size=64, with_bg=False)
    make_tab_feed(os.path.join(ICON_DIR, 'tab_feed.png'), DIM, filled=False)
    make_tab_feed(os.path.join(ICON_DIR, 'tab_feed_on.png'), WHITE, filled=True)
    make_tab_search(os.path.join(ICON_DIR, 'tab_search.png'), DIM, filled=False)
    make_tab_search(os.path.join(ICON_DIR, 'tab_search_on.png'), WHITE, filled=True)
    make_tab_search(os.path.join(ICON_DIR, 'search_sm.png'), DIM, filled=False)
    make_tab_follow(os.path.join(ICON_DIR, 'tab_follow.png'), DIM, filled=False)
    make_tab_follow(os.path.join(ICON_DIR, 'tab_follow_on.png'), WHITE, filled=True)
    make_tab_msg(os.path.join(ICON_DIR, 'tab_msg.png'), DIM, filled=False)
    make_tab_msg(os.path.join(ICON_DIR, 'tab_msg_on.png'), WHITE, filled=True)
    make_tab_mine(os.path.join(ICON_DIR, 'tab_mine.png'), DIM, filled=False)
    make_tab_mine(os.path.join(ICON_DIR, 'tab_mine_on.png'), WHITE, filled=True)
    make_tab_set(os.path.join(ICON_DIR, 'tab_set.png'), DIM, filled=False)
    make_tab_set(os.path.join(ICON_DIR, 'tab_set_on.png'), WHITE, filled=True)
    make_back(os.path.join(ICON_DIR, 'back.png'), WHITE)
    make_close(os.path.join(ICON_DIR, 'close.png'), DIM)
    make_play(os.path.join(ICON_DIR, 'play.png'), WHITE)
    make_pause(os.path.join(ICON_DIR, 'pause.png'), WHITE)
    make_chevron_v(os.path.join(ICON_DIR, 'prev.png'), up=True, color=WHITE)
    make_chevron_v(os.path.join(ICON_DIR, 'next.png'), up=False, color=WHITE)
    make_rotate(os.path.join(ICON_DIR, 'rotate.png'), WHITE)
    make_full(os.path.join(ICON_DIR, 'full.png'), WHITE)
    make_refresh(os.path.join(ICON_DIR, 'refresh.png'), WHITE)
    make_heart(os.path.join(ICON_DIR, 'heart.png'), DIM, filled=False)
    make_heart(os.path.join(ICON_DIR, 'heart_on.png'), ROSE, filled=True)
    make_heart(os.path.join(ICON_DIR, 'action_heart.png'), WHITE, filled=True)
    make_star(os.path.join(ICON_DIR, 'star.png'), WHITE, filled=False)
    make_star(os.path.join(ICON_DIR, 'star_on.png'), GOLD, filled=True)
    make_star(os.path.join(ICON_DIR, 'action_star.png'), WHITE, filled=True)
    make_comment(os.path.join(ICON_DIR, 'comment.png'), WHITE, filled=True)
    make_comment(os.path.join(ICON_DIR, 'comment_on.png'), ROSE, filled=True)
    make_follow(os.path.join(ICON_DIR, 'follow.png'), WHITE, added=False)
    make_follow(os.path.join(ICON_DIR, 'follow_on.png'), CYAN, added=True)
    make_send(os.path.join(ICON_DIR, 'send.png'), WHITE)
    make_share(os.path.join(ICON_DIR, 'share.png'), WHITE)
    make_share(os.path.join(ICON_DIR, 'share_on.png'), ROSE)
    make_emoji(os.path.join(ICON_DIR, 'emoji.png'), DIM, filled=False)
    make_emoji(os.path.join(ICON_DIR, 'emoji_on.png'), ROSE, filled=True)
    print(f'Generated icons in {ICON_DIR}')


if __name__ == '__main__':
    main()
