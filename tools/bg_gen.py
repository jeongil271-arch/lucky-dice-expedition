#!/usr/bin/env python3
"""럭키 주사위 탐험대 v4 — 테마 배경 생성기 (v3)

이미지 생성 크레딧이 없을 때의 대체 경로.
'큰 실루엣 + 빛 웅덩이 + 대기 원근' 방식으로 그려서, UI 뒤에 깔아도
가독성을 해치지 않는 판타지 배경 3장을 만든다.

    python3 tools/bg_gen.py [forest|castle|starlight|dragon|all]

결과: assets/bg_{forest,castle,starlight,dragon}.jpg (720x1280, 250KB 이하)
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1440, 2560
OUT_W, OUT_H = 720, 1280
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')

YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


# ------------------------------------------------------------------ 기본
def c(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def vgrad(stops, h=H, w=W):
    ys = np.linspace(0, 1, h)
    cols = np.zeros((h, 3), dtype=np.float32)
    for k in range(3):
        cols[:, k] = np.interp(ys, [s[0] for s in stops], [c(s[1])[k] for s in stops])
    return np.repeat(cols[:, None, :], w, axis=1)


def ell(cx, cy, rx, ry, power=2.0):
    d = np.sqrt(((XX - cx) / rx) ** 2 + ((YY - cy) / ry) ** 2)
    return np.clip(1.0 - d, 0, 1) ** power


def glow(cx, cy, rx, ry, hexcol, strength, power=2.0):
    return ell(cx, cy, rx, ry, power)[..., None] * c(hexcol) * strength


def fbm(scale=6, octaves=4, seed=1):
    rng = np.random.default_rng(seed)
    out = np.zeros((H, W), dtype=np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        sh = max(2, int(scale * (2 ** o)))
        g = rng.random((sh, sh)).astype(np.float32)
        out += np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC),
                          dtype=np.float32) / 255.0 * amp
        tot += amp
        amp *= 0.55
    return out / tot


def L(size=(W, H)):
    return Image.new('L', size, 0)


def RGBD(im, blur=0.0):
    """그림 → (색, 알파) 배열"""
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im, dtype=np.float32)
    return a


def over(base, layer_rgb, alpha):
    a = np.clip(alpha, 0, 1)[..., None]
    return base * (1 - a) + layer_rgb * a


def add(base, layer):
    return np.clip(base + layer, 0, 255)


def bloom(im_rgb, r, k):
    return np.asarray(Image.fromarray(np.clip(im_rgb, 0, 255).astype(np.uint8))
                      .filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) * k


def finish(rgb, name, top_dark=0.9, corner=0.5, grain=3.0, seed=7, grade=None):
    nx = (XX - W / 2) / (W / 2)
    ny = (YY - H / 2) / (H / 2)
    v = np.clip(1.0 - (nx ** 2 * 0.48 + ny ** 2 * 0.52) * (1 - corner), 0.18, 1.0)
    top = 1.0 - (1.0 - top_dark) * np.clip(1 - YY / (H * 0.42), 0, 1)
    rgb = rgb * (v * top)[..., None]
    if grade is not None:
        rgb = rgb * (1 - 0.25) + grade * 0.25
    rng = np.random.default_rng(seed)
    rgb = rgb + rng.normal(0, grain, (H, W, 1))
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((OUT_W, OUT_H), Image.LANCZOS)
    path = os.path.join(ASSETS, name)
    for q in (78, 74, 70, 66, 62):
        im.save(path, 'JPEG', quality=q, optimize=True, progressive=True, subsampling=2)
        if os.path.getsize(path) / 1024 <= 250:
            break
    print(f'{name}: q={q} {os.path.getsize(path)/1024:.0f}KB')


# ------------------------------------------------------------------ 2장 · 중세 기사단 던전
def castle():
    base = vgrad([(0.00, '#0a0c12'), (0.20, '#12131c'), (0.45, '#161320'),
                  (0.62, '#0f0c0d'), (1.00, '#070506')])

    # --- 바닥
    floor_a = np.clip((YY - H * 0.60) / (H * 0.06), 0, 1)[..., None]
    fl = vgrad([(0.60, '#241d17'), (0.72, '#2f251c'), (0.86, '#1d1511'), (1.0, '#0a0706')])
    base = base * (1 - floor_a) + fl * floor_a

    # --- 뒤쪽 큰 벽 + 줄눈
    back = Image.new('RGB', (W, H), (27, 25, 32))
    bd = ImageDraw.Draw(back)
    for i in range(15):
        y = H * 0.015 + i * H * 0.042
        bd.line([0, y, W, y], fill=(19, 18, 23), width=5)
    for j in range(15):
        for i in range(9):
            x = i * W / 8 + (W / 16) * (j % 2)
            bd.line([x, H * 0.015 + j * H * 0.042, x, H * 0.015 + (j + 1) * H * 0.042],
                    fill=(21, 20, 25), width=4)
    wall_mask = np.clip((H * 0.615 - YY) / (H * 0.02), 0, 1)[..., None]
    base = base * (1 - wall_mask) + np.asarray(back, dtype=np.float32) * wall_mask

    # --- 아치 통로(어둡게)
    ax, aw = W * 0.5, W * 0.150
    arch = L()
    ad = ImageDraw.Draw(arch)
    ad.rectangle([ax - aw, H * 0.205, ax + aw, H * 0.605], fill=255)
    ad.ellipse([ax - aw, H * 0.205 - aw, ax + aw, H * 0.205 + aw], fill=255)
    arch_a = np.asarray(arch.filter(ImageFilter.GaussianBlur(2.5)), dtype=np.float32) / 255.0
    base = base * (1 - arch_a[..., None] * 0.95)

    # 아치 안쪽 계단
    steps = Image.new('RGB', (W, H), (0, 0, 0))
    sd = ImageDraw.Draw(steps)
    for i in range(4):
        y = H * 0.545 + i * H * 0.019
        w2 = aw * (0.60 + i * 0.16)
        sd.rectangle([ax - w2, y, ax + w2, y + H * 0.009], fill=(96, 76, 52))
    base = add(base, np.asarray(steps, dtype=np.float32) * arch_a[..., None] * 0.9)

    # --- 아치 테두리(석재)
    fr = Image.new('RGB', (W, H), (0, 0, 0))
    fld = ImageDraw.Draw(fr)
    fmask = L()
    fmd = ImageDraw.Draw(fmask)
    for rr, wd, col in ((aw + W * 0.014, 24, (80, 70, 57)), (aw + W * 0.030, 12, (52, 45, 37))):
        fld.arc([ax - rr, H * 0.205 - rr, ax + rr, H * 0.205 + rr], 178, 362, fill=col, width=wd)
        fmd.arc([ax - rr, H * 0.205 - rr, ax + rr, H * 0.205 + rr], 178, 362, fill=255, width=wd + 2)
    for side in (-1, 1):
        x1 = ax + side * (aw + W * 0.014)
        x0 = ax + side * aw
        fld.rectangle([min(x0, x1), H * 0.205, max(x0, x1), H * 0.61], fill=(74, 64, 52))
        fmd.rectangle([min(x0, x1), H * 0.205, max(x0, x1), H * 0.61], fill=255)
    fr_a = np.asarray(fr.filter(ImageFilter.GaussianBlur(1.8)), dtype=np.float32)
    fm_a = np.asarray(fmask.filter(ImageFilter.GaussianBlur(2.0)), dtype=np.float32) / 255.0
    base = over(base, fr_a, fm_a * 0.96)

    # --- 양옆 기둥 (앞쪽)
    cols = Image.new('RGB', (W, H), (0, 0, 0))
    cd = ImageDraw.Draw(cols)
    colmask = L()
    cmd = ImageDraw.Draw(colmask)
    for sx in (-1, 1):
        x0 = W / 2 + sx * W * 0.335
        w0 = W * 0.112
        strips = 34
        for i in range(strips):
            u0, u1 = -1 + 2 * i / strips, -1 + 2 * (i + 1) / strips
            um = (u0 + u1) / 2
            shade = 0.26 + 0.86 * np.exp(-((um + 0.42) / 0.46) ** 2)
            col = (int(min(255, 88 * shade)), int(min(255, 77 * shade)), int(min(255, 64 * shade)))
            cd.polygon([(x0 + u0 * w0, H), (x0 + u0 * w0 * 0.80, H * 0.052),
                        (x0 + u1 * w0 * 0.80, H * 0.052), (x0 + u1 * w0, H)], fill=col)
        cmd.polygon([(x0 - w0, H), (x0 - w0 * 0.80, H * 0.052), (x0 + w0 * 0.80, H * 0.052),
                     (x0 + w0, H)], fill=255)
        # 머리돌 / 주춧돌
        cd.rectangle([x0 - w0 * 1.05, H * 0.030, x0 + w0 * 1.05, H * 0.070], fill=(62, 54, 45))
        cd.rectangle([x0 - w0 * 1.05, H * 0.030, x0 + w0 * 1.05, H * 0.040], fill=(96, 85, 70))
        cd.rectangle([x0 - w0 * 1.12, H * 0.940, x0 + w0 * 1.12, H], fill=(46, 40, 34))
        cd.rectangle([x0 - w0 * 1.12, H * 0.940, x0 + w0 * 1.12, H * 0.950], fill=(78, 68, 56))
        cmd.rectangle([x0 - w0 * 1.05, H * 0.030, x0 + w0 * 1.05, H * 0.070], fill=255)
        cmd.rectangle([x0 - w0 * 1.12, H * 0.940, x0 + w0 * 1.12, H], fill=255)
    cols_a = np.asarray(cols.filter(ImageFilter.GaussianBlur(1.4)), dtype=np.float32)
    cm_a = np.asarray(colmask.filter(ImageFilter.GaussianBlur(1.8)), dtype=np.float32) / 255.0
    base = over(base, cols_a, cm_a)

    # --- 횃불
    flame = Image.new('RGB', (W, H), (0, 0, 0))
    fd = ImageDraw.Draw(flame)
    torch_pts = []
    for sx, ty in ((-1, 0.335), (1, 0.335), (-1, 0.165), (1, 0.165)):
        x = W / 2 + sx * W * 0.258
        y = ty * H
        torch_pts.append((x, y))
        fd.polygon([(x - W * 0.016, y + H * 0.030), (x + W * 0.016, y + H * 0.030),
                    (x + W * 0.009, y), (x - W * 0.009, y)], fill=(54, 42, 27))
        fd.ellipse([x - W * 0.011, y - H * 0.032, x + W * 0.011, y + H * 0.008], fill=(255, 148, 48))
        fd.ellipse([x - W * 0.0055, y - H * 0.023, x + W * 0.0055, y + H * 0.003], fill=(255, 228, 158))
    flame_a = np.asarray(flame.filter(ImageFilter.GaussianBlur(2.2)), dtype=np.float32)
    base = add(base, flame_a * 0.95)
    base = add(base, bloom(flame_a, 24, 0.85))
    for (x, y) in torch_pts:
        base = add(base, glow(x, y - H * 0.012, W * 0.155, H * 0.095, '#ff8f36', 0.95, 2.4))
        base = add(base, glow(x, y - H * 0.012, W * 0.40, H * 0.20, '#c25a1e', 0.32, 2.2))

    # --- 바닥 빛 · 줄눈
    base = add(base, glow(W * 0.5, H * 0.80, W * 0.40, H * 0.15, '#e08a3c', 0.45, 2.2))
    base = add(base, glow(W * 0.5, H * 0.99, W * 0.55, H * 0.10, '#a8541e', 0.30, 2.0))
    grid = Image.new('L', (W, H), 0)
    gd = ImageDraw.Draw(grid)
    for i in range(1, 8):
        y0 = H * 0.615
        yy = y0 + (H - y0) * (i / 8) ** 1.6
        gd.line([0, yy, W, yy], fill=110, width=4)
    for i in range(-7, 8):
        gd.line([W / 2 + i * W * 0.052, H * 0.63, W / 2 + i * W * 0.21, H * 1.03], fill=95, width=4)
    grid_a = np.asarray(grid.filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32) / 255.0
    base = base * (1 - grid_a[..., None] * 0.55)

    # --- 깃발
    ban = Image.new('RGB', (W, H), (0, 0, 0))
    bd2 = ImageDraw.Draw(ban)
    bmask = L()
    bmd = ImageDraw.Draw(bmask)
    for sx in (-1, 1):
        x = W / 2 + sx * W * 0.415
        w0 = W * 0.052
        poly = [(x - w0, H * 0.022), (x + w0, H * 0.022), (x + w0, H * 0.255),
                (x, H * 0.295), (x - w0, H * 0.255)]
        bd2.polygon(poly, fill=(58, 15, 20))
        bd2.polygon([(x - w0, H * 0.022), (x - w0 * 0.15, H * 0.022), (x - w0 * 0.15, H * 0.28),
                     (x - w0, H * 0.255)], fill=(92, 25, 30))
        for k in range(1, 4):
            xk = x - w0 + 2 * w0 * k / 4
            bd2.line([xk, H * 0.028, xk, H * 0.262], fill=(40, 10, 14), width=7)
        bd2.rectangle([x - w0 * 1.22, H * 0.010, x + w0 * 1.22, H * 0.028], fill=(72, 58, 34))
        bmd.polygon(poly, fill=255)
        bmd.rectangle([x - w0 * 1.22, H * 0.008, x + w0 * 1.22, H * 0.030], fill=255)
    base = over(base, np.asarray(ban, dtype=np.float32), np.asarray(bmask, dtype=np.float32) / 255.0)

    # --- 먼지 입자
    dust = Image.new('L', (W, H), 0)
    dd = ImageDraw.Draw(dust)
    rng = np.random.default_rng(9)
    for _ in range(600):
        x, y = int(rng.integers(0, W)), int(rng.integers(0, H))
        r = int(rng.integers(1, 3))
        dd.ellipse([x - r, y - r, x + r, y + r], fill=int(rng.integers(70, 190)))
    dust_a = np.asarray(dust.filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255.0
    base = add(base, dust_a[..., None] * c('#ffd9a0') * 0.45)

    finish(base, 'bg_castle.jpg', top_dark=0.80, corner=0.40, grain=3.2, seed=21)


# ------------------------------------------------------------------ 3장 · 별빛 마법사 탑
def starlight():
    base = vgrad([(0.00, '#070326'), (0.16, '#150b45'), (0.34, '#241466'),
                  (0.52, '#2a1268'), (0.70, '#170b3c'), (1.00, '#060218')])
    # 은하수
    band = np.exp(-((((XX * 0.5 + YY * 0.86) - H * 0.55) / (H * 0.30)) ** 2))
    base = add(base, band[..., None] * c('#6a4bd8') * 0.35)
    for (cx, cy, rx, ry, col, st) in [(0.28, 0.20, 0.50, 0.14, '#8b45e0', 0.60),
                                      (0.72, 0.28, 0.42, 0.12, '#d050b0', 0.40),
                                      (0.52, 0.60, 0.70, 0.12, '#3d5fd8', 0.30),
                                      (0.14, 0.46, 0.30, 0.10, '#5a34c8', 0.35)]:
        base = add(base, glow(cx * W, cy * H, rx * W, ry * H, col, st, 2.2))

    # 별
    stars = Image.new('L', (W, H), 0)
    sd = ImageDraw.Draw(stars)
    rng = np.random.default_rng(31)
    for _ in range(1400):
        x, y = int(rng.integers(0, W)), int(rng.integers(0, int(H * 0.95)))
        r = int(rng.integers(1, 3))
        sd.ellipse([x - r, y - r, x + r, y + r], fill=int(rng.integers(120, 255)))
    star_a = np.asarray(stars.filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255.0
    base = add(base, star_a[..., None] * c('#eaf0ff') * 1.0)
    base = add(base, bloom(np.repeat(star_a[..., None] * c('#cfe0ff'), 1, axis=2), 10, 0.55))
    # 큰 별 + 십자
    bs = Image.new('L', (W, H), 0)
    bsd = ImageDraw.Draw(bs)
    for _ in range(30):
        x, y = int(rng.integers(30, W - 30)), int(rng.integers(20, int(H * 0.75)))
        r = int(rng.integers(4, 8))
        bsd.ellipse([x - r, y - r, x + r, y + r], fill=255)
        for k in (2.0, 3.4):
            bsd.line([x - r * k, y, x + r * k, y], fill=190, width=2)
            bsd.line([x, y - r * k, x, y + r * k], fill=190, width=2)
    bs_a = np.asarray(bs.filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255.0
    base = add(base, bs_a[..., None] * c('#fff6dc') * 1.0)
    base = add(base, bloom(np.repeat(bs_a[..., None] * c('#ffe9b8'), 1, axis=2), 18, 0.7))

    # 별자리
    con = Image.new('L', (W, H), 0)
    cd = ImageDraw.Draw(con)
    for pts in [[(0.10, 0.13), (0.20, 0.085), (0.30, 0.15), (0.25, 0.235), (0.13, 0.215)],
                [(0.60, 0.10), (0.69, 0.17), (0.82, 0.125), (0.77, 0.245), (0.63, 0.215)],
                [(0.06, 0.36), (0.15, 0.395), (0.11, 0.49)]]:
        poly = [(x * W, y * H) for x, y in pts]
        cd.line(poly, fill=210, width=3)
        for x, y in poly:
            cd.ellipse([x - 7, y - 7, x + 7, y + 7], fill=255)
    con_a = np.asarray(con.filter(ImageFilter.GaussianBlur(1.4)), dtype=np.float32) / 255.0
    base = add(base, con_a[..., None] * c('#ffd98a') * 0.85)

    # 마법사 탑 실루엣
    tw = Image.new('RGB', (W, H), (0, 0, 0))
    td = ImageDraw.Draw(tw)
    tmask = L()
    tmd = ImageDraw.Draw(tmask)
    cx = W * 0.5

    def spire(x, top_y, base_y, half_w, windows=()):
        poly = [(x - half_w, base_y), (x - half_w * 0.55, top_y + (base_y - top_y) * 0.22),
                (x, top_y), (x + half_w * 0.55, top_y + (base_y - top_y) * 0.22),
                (x + half_w, base_y)]
        td.polygon(poly, fill=(11, 7, 34))
        tmd.polygon(poly, fill=255)
        # 왼쪽 림라이트
        td.line([(x - half_w, base_y), (x - half_w * 0.55, top_y + (base_y - top_y) * 0.22), (x, top_y)],
                fill=(74, 52, 152), width=6)
        td.line([(x + half_w * 0.55, top_y + (base_y - top_y) * 0.22), (x + half_w, base_y)],
                fill=(30, 20, 70), width=4)
        for wy, wr in windows:
            td.rounded_rectangle([x - wr, wy - wr * 2, x + wr, wy + wr * 2], radius=wr, fill=(255, 206, 118))
            tmd.rounded_rectangle([x - wr, wy - wr * 2, x + wr, wy + wr * 2], radius=wr, fill=255)

    spire(cx, H * 0.030, H * 0.63, W * 0.072, [(H * 0.28, 11), (H * 0.40, 11), (H * 0.50, 9)])
    spire(cx - W * 0.150, H * 0.20, H * 0.54, W * 0.036, [(H * 0.40, 7)])
    spire(cx + W * 0.158, H * 0.175, H * 0.55, W * 0.038, [(H * 0.38, 7)])
    spire(cx - W * 0.275, H * 0.33, H * 0.47, W * 0.028)
    spire(cx + W * 0.285, H * 0.325, H * 0.48, W * 0.030)
    tw_a = np.asarray(tw, dtype=np.float32)
    tm = np.asarray(tmask.filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32) / 255.0
    base = over(base, tw_a, tm)
    base = add(base, bloom(tw_a, 30, 0.28) * (1 - tm[..., None]))
    base = add(base, glow(cx, H * 0.18, W * 0.34, H * 0.20, '#7b4bff', 0.42, 2.0) * (1 - tm[..., None]))

    # 바닥 마법진
    circ = Image.new('RGB', (W, H), (0, 0, 0))
    qd = ImageDraw.Draw(circ)
    cm = L()
    qmd = ImageDraw.Draw(cm)
    ccx, ccy = W * 0.5, H * 0.815
    R = W * 0.40
    gold = (255, 202, 104)

    def ring(r, wd, sy=0.44):
        qd.ellipse([ccx - r, ccy - r * sy, ccx + r, ccy + r * sy], outline=gold, width=wd)
        qmd.ellipse([ccx - r, ccy - r * sy, ccx + r, ccy + r * sy], outline=255, width=wd + 2)

    for r, wd in [(R, 6), (R * 0.90, 3), (R * 0.62, 3), (R * 0.26, 3)]:
        ring(r, wd)
    for i in range(40):
        a = i * (2 * np.pi / 40)
        qd.line([ccx + np.cos(a) * R * 0.90, ccy + np.sin(a) * R * 0.90 * 0.44,
                 ccx + np.cos(a) * R * 0.84, ccy + np.sin(a) * R * 0.84 * 0.44], fill=gold, width=4)
        qmd.line([ccx + np.cos(a) * R * 0.90, ccy + np.sin(a) * R * 0.90 * 0.44,
                  ccx + np.cos(a) * R * 0.84, ccy + np.sin(a) * R * 0.84 * 0.44], fill=255, width=6)
    for k in range(7):
        a0 = k * (2 * np.pi / 7)
        pts = [(ccx + np.cos(a0 + i * (4 * np.pi / 7)) * R * 0.60,
                ccy + np.sin(a0 + i * (4 * np.pi / 7)) * R * 0.60 * 0.44) for i in range(8)]
        qd.line(pts, fill=(255, 226, 160), width=3)
        qmd.line(pts, fill=255, width=5)
    circ_a = np.asarray(circ.filter(ImageFilter.GaussianBlur(1.4)), dtype=np.float32)
    cm_a = np.asarray(cm.filter(ImageFilter.GaussianBlur(2.2)), dtype=np.float32) / 255.0
    base = add(base, circ_a * cm_a[..., None] * 1.0)
    base = add(base, bloom(circ_a, 22, 0.7))
    base = add(base, glow(ccx, ccy, W * 0.52, H * 0.17, '#6a4cff', 0.34, 2.0))

    # 떠 있는 수정
    cr = Image.new('RGB', (W, H), (0, 0, 0))
    rd = ImageDraw.Draw(cr)
    cmk = L()
    rmd = ImageDraw.Draw(cmk)
    for (x, y, s) in [(0.06, 0.60, 30), (0.945, 0.55, 26), (0.035, 0.41, 18),
                      (0.965, 0.35, 17), (0.10, 0.78, 22), (0.905, 0.81, 20)]:
        x, y = x * W, y * H
        poly = [(x, y - s * 2.3), (x + s * 0.7, y), (x, y + s * 1.6), (x - s * 0.7, y)]
        rd.polygon(poly, fill=(122, 196, 255))
        rd.polygon([(x, y - s * 2.3), (x + s * 0.7, y), (x, y)], fill=(190, 232, 255))
        rmd.polygon(poly, fill=255)
    cr_a = np.asarray(cr, dtype=np.float32)
    cmk_a = np.asarray(cmk.filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32) / 255.0
    base = add(base, cr_a * cmk_a[..., None])
    base = add(base, bloom(cr_a, 20, 0.5))

    finish(base, 'bg_starlight.jpg', top_dark=0.94, corner=0.5, grain=2.6, seed=41)


# ------------------------------------------------------------------ 4장 · 용의 계곡 유적
def dragon():
    rng = np.random.default_rng(51)
    # 하늘
    base = vgrad([(0.00, '#1a0604'), (0.10, '#4a1407'), (0.22, '#8a2f10'),
                  (0.33, '#a84414'), (0.42, '#6e210b'), (0.55, '#3a1106'), (1.00, '#120403')])
    base = add(base, glow(W * 0.52, H * 0.40, W * 0.75, H * 0.14, '#ff7a22', 0.55, 1.8))
    # 연기 결
    base = base * (0.86 + 0.30 * fbm(4, 4, 8)[..., None])

    # 둥근 화산 능선 2겹
    def ridge(y_base, amp, col, hexglow, blur=6.0, glowk=0.20):
        xs = np.arange(W, dtype=np.float32)
        prof = np.zeros(W, dtype=np.float32)
        for k, a in ((1.0, 1.0), (2.3, 0.45), (4.7, 0.25), (9.1, 0.14)):
            prof += a * np.sin(xs / W * np.pi * 2 * k + rng.random() * 6.28)
        prof = prof / prof.max() * 0.5 + 0.5
        yy = y_base - amp * prof
        m = (YY > yy[None, :]).astype(np.float32)
        m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(blur)), dtype=np.float32) / 255.0
        colarr = np.array(col, dtype=np.float32)[None, None, :] * np.ones((H, W, 1), dtype=np.float32)
        out = base * (1 - m[..., None]) + colarr * m[..., None]
        # 능선 위쪽 빛
        line = np.clip(1 - np.abs(YY - yy[None, :]) / (H * 0.006), 0, 1)[..., None]
        out = add(out, line * c(hexglow) * glowk)
        return out

    base = ridge(H * 0.345, H * 0.070, (58, 16, 7), '#ff7c2a', 3.0, 0.55)
    base = add(base, glow(W * 0.5, H * 0.34, W * 0.80, H * 0.06, '#ff8033', 0.30, 2.0))
    base = ridge(H * 0.400, H * 0.050, (32, 9, 5), '#ff8c3a', 2.5, 0.5)
    # 지평선 안개
    hz = np.clip(1 - np.abs(YY - H * 0.415) / (H * 0.05), 0, 1)[..., None]
    base = add(base, hz * c('#c85a1e') * 0.55)

    # 바닥면 (원근: 지평선 근처가 밝고 아래로 어두움)
    ground = vgrad([(0.44, '#5a1c0a'), (0.52, '#39110a'), (0.70, '#200907'), (1.00, '#0d0303')])
    gmask = np.clip((YY - H * 0.445) / (H * 0.05), 0, 1)[..., None]
    base = base * (1 - gmask) + ground * gmask
    base = base * (1 - gmask * 0.28) + c('#3a1208') * (gmask * 0.28) * (0.5 + 0.5 * fbm(8, 3, 12)[..., None])

    # 유적: 무너진 큰 아치 + 기둥
    ruin = Image.new('RGB', (W, H), (0, 0, 0))
    rdw = ImageDraw.Draw(ruin)
    rmask = L()
    rmd = ImageDraw.Draw(rmask)
    acx, acy, arr_ = W * 0.5, H * 0.475, W * 0.175
    # 아치 몸체(두꺼운 반원 띠)
    box = [acx - arr_, acy - arr_ * 0.95, acx + arr_, acy + arr_ * 0.95]
    rdw.arc(box, 182, 358, fill=(18, 6, 4), width=int(W * 0.042))
    rmd.arc(box, 180, 360, fill=255, width=int(W * 0.044))
    # 아치 좌우 기둥
    for sx in (-1, 1):
        x = acx + sx * arr_
        rdw.rectangle([x - W * 0.021, acy, x + W * 0.021, H * 0.545], fill=(18, 6, 4))
        rmd.rectangle([x - W * 0.021, acy, x + W * 0.021, H * 0.545], fill=255)
        rdw.line([x - sx * W * 0.021, acy, x - sx * W * 0.021, H * 0.545], fill=(150, 60, 22), width=4)
    # 아치 윗면 림라이트
    rdw.arc(box, 190, 350, fill=(190, 80, 28), width=5)
    # 양쪽 부러진 기둥
    for (x0, w0, top) in [(0.105, 0.030, 0.300), (0.895, 0.027, 0.330), (0.235, 0.014, 0.375)]:
        x, wd = x0 * W, w0 * W
        body = [(x - wd * 0.86, top * H), (x + wd * 0.86, top * H),
                (x + wd * 1.10, H * 0.585), (x - wd * 1.10, H * 0.585)]
        rdw.polygon(body, fill=(20, 7, 4))
        rdw.rectangle([x - wd * 1.30, top * H - wd * 0.55, x + wd * 1.30, top * H], fill=(28, 9, 5))
        rdw.rectangle([x - wd * 1.30, H * 0.565, x + wd * 1.30, H * 0.590], fill=(24, 8, 4))
        rdw.line([x - wd * 0.86, top * H, x - wd * 1.10, H * 0.585], fill=(172, 68, 22), width=3)
        rmd.polygon(body, fill=255)
        rmd.rectangle([x - wd * 1.30, top * H - wd * 0.55, x + wd * 1.30, top * H], fill=255)
        rmd.rectangle([x - wd * 1.30, H * 0.560, x + wd * 1.30, H * 0.590], fill=255)
    ruin_a = np.asarray(ruin.filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32)
    rm_a = np.asarray(rmask.filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32) / 255.0
    base = over(base, ruin_a, rm_a)

    # 용암 균열 (지평선 → 아래로 흐르는 원근)
    cracks = Image.new('RGB', (W, H), (0, 0, 0))
    cdw = ImageDraw.Draw(cracks)
    cmk = L()
    cmd = ImageDraw.Draw(cmk)

    def crack(x, y, ang, length, depth, ymax):
        if depth <= 0 or length < 14:
            return
        pts = [(x, y)]
        for _ in range(max(2, int(length / 14))):
            ang += float(rng.normal(0, 0.28))
            x += float(np.cos(ang) * 14)
            y += float(np.sin(ang) * 14)
            pts.append((x, y))
            if rng.random() < 0.25:
                crack(x, y, ang + float(rng.choice([-1.0, 1.0]) * rng.uniform(0.4, 1.1)), length * 0.45, depth - 1, ymax)
        wd = max(1, int((1 + depth) * (0.6 + (y / H) * 1.6)))
        cdw.line(pts, fill=(196, 78, 20), width=wd + 2)
        cdw.line(pts, fill=(255, 196, 120), width=wd)
        cmd.line(pts, fill=255, width=wd + 5)

    for _ in range(9):
        sx = float(rng.uniform(W * 0.05, W * 0.95))
        crack(sx, float(H * rng.uniform(0.72, 1.0)), float(np.pi / 2 + rng.normal(0, 0.9)),
              float(rng.uniform(70, 150)), 1, H)
    for (px, pr, py) in [(0.16, 0.09, 1.02), (0.86, 0.10, 1.05)]:
        cdw.ellipse([(px - pr) * W, (py - pr * 0.35) * H, (px + pr) * W, (py + pr * 0.35) * H],
                    fill=(214, 92, 24))
        cmd.ellipse([(px - pr) * W, (py - pr * 0.35) * H, (px + pr) * W, (py + pr * 0.35) * H], fill=255)
    cr_a = np.asarray(cracks.filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32)
    cm_a = np.asarray(cmk.filter(ImageFilter.GaussianBlur(1.8)), dtype=np.float32) / 255.0
    base = add(base, cr_a * cm_a[..., None] * 0.75)
    base = add(base, bloom(cr_a, 16, 0.45))
    base = add(base, glow(W * 0.5, H * 1.00, W * 0.95, H * 0.17, '#ff4a0e', 0.30, 2.0))
    base = add(base, glow(W * 0.5, H * 0.72, W * 0.60, H * 0.07, '#c84a10', 0.18, 2.2))

    # 불티
    em = Image.new('L', (W, H), 0)
    ed = ImageDraw.Draw(em)
    for _ in range(430):
        x, y = int(rng.integers(0, W)), int(rng.integers(0, int(H * 0.98)))
        r = int(rng.integers(1, 4))
        ed.ellipse([x - r, y - r, x + r, y + r], fill=int(rng.integers(90, 255)))
    em_a = np.asarray(em.filter(ImageFilter.GaussianBlur(1.0)), dtype=np.float32) / 255.0
    base = add(base, em_a[..., None] * c('#ff9a3c') * 0.85)
    base = add(base, bloom(np.repeat(em_a[..., None] * c('#ff7a20'), 1, axis=2), 8, 0.45))

    finish(base, 'bg_dragon.jpg', top_dark=0.80, corner=0.40, grain=3.4, seed=61)


# ------------------------------------------------------------------ 1장 · 동화빛 마법 숲 (AI 생성본 최적화)
def forest():
    src = os.path.join(ROOT, '..', 'downloads', 'fantasy_bg_forest.png')
    im = Image.open(src).convert('RGB')
    sw, sh = im.size
    target = OUT_W / OUT_H
    if sw / sh > target:
        nw = int(sh * target)
        im = im.crop(((sw - nw) // 2, 0, (sw + nw) // 2, sh))
    else:
        nh = int(sw / target)
        im = im.crop((0, (sh - nh) // 2, sw, (sh + nh) // 2))
    im = im.resize((OUT_W, OUT_H), Image.LANCZOS)
    a = np.asarray(im, dtype=np.float32)
    yy, xx = np.mgrid[0:OUT_H, 0:OUT_W].astype(np.float32)
    nx = (xx - OUT_W / 2) / (OUT_W / 2)
    ny = (yy - OUT_H / 2) / (OUT_H / 2)
    v = np.clip(1.0 - (nx ** 2 * 0.48 + ny ** 2 * 0.45) * 0.40, 0.3, 1.0)
    a = a * v[..., None]
    path = os.path.join(ASSETS, 'bg_forest.jpg')
    for q in (78, 74, 70, 66, 62):
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(
            path, 'JPEG', quality=q, optimize=True, progressive=True, subsampling=2)
        if os.path.getsize(path) / 1024 <= 250:
            break
    print(f'bg_forest.jpg: q={q} {os.path.getsize(path)/1024:.0f}KB')


if __name__ == '__main__':
    os.makedirs(ASSETS, exist_ok=True)
    which = os.sys.argv[1] if len(os.sys.argv) > 1 else 'all'
    for name, fn in (('forest', forest), ('castle', castle), ('starlight', starlight), ('dragon', dragon)):
        if which in ('all', name):
            fn()
