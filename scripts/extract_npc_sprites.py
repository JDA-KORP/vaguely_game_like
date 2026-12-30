#!/usr/bin/env python3
"""
Extract all 21 unique camp Service NPC sprites from the 6 generated chroma-keyed sheets
into clean, halo-free, bottom-aligned transparent PNGs in arena/assets/sprites/npcs/.
"""

import os
import struct
import subprocess
import sys
import zlib
from collections import deque


def read_rgba(img_path):
    ident = subprocess.check_output(
        ["convert", img_path, "-format", "%w %h", "info:"]
    ).decode().strip().split()
    w, h = int(ident[0]), int(ident[1])
    raw = subprocess.check_output(
        ["convert", img_path, "-alpha", "on", "-depth", "8", "rgba:-"]
    )
    if len(raw) != w * h * 4:
        raise RuntimeError(f"Unexpected RGBA length for {img_path}")
    return w, h, bytearray(raw)


def write_png_rgba(out_path, w, h, rgba_bytes):
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = w * 4
    for y in range(h):
        raw_rows.append(0)
        raw_rows.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), 9)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", idat)
        + chunk(b"IEND", b"")
    )
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "wb") as fp:
        fp.write(png)


def detect_chroma_key(w, h, data):
    samples = []
    for y in (2, 10, h - 3, h - 11):
        for x in (2, 10, w // 2, w - 3, w - 11):
            idx = (y * w + x) * 4
            samples.append((data[idx], data[idx + 1], data[idx + 2]))
    avg_r = sum(s[0] for s in samples) / len(samples)
    avg_g = sum(s[1] for s in samples) / len(samples)
    avg_b = sum(s[2] for s in samples) / len(samples)
    if avg_g > avg_r + 60 and avg_g > avg_b + 60:
        return "green"
    if avg_r > avg_g + 60 and avg_b > avg_g + 60:
        return "magenta"
    raise RuntimeError(f"Could not detect chroma key (avg={avg_r:.0f},{avg_g:.0f},{avg_b:.0f})")


def is_bg_pixel(r, g, b, key, strict=True):
    if key == "magenta":
        if strict:
            return r > 155 and b > 155 and g < 115 and (min(r, b) - g) > 70
        # Catch JPEG fringe and faint pinkish glow against magenta
        return (min(r, b) - g) > 36 and (r + b) > 210 and abs(r - b) < 85
    else:
        if strict:
            return g > 155 and r < 115 and b < 115 and (g - max(r, b)) > 70
        return (g - max(r, b)) > 38 and g > 105


def remove_chroma_background(w, h, data, key):
    bg = bytearray(w * h)
    for i in range(w * h):
        p = i * 4
        if is_bg_pixel(data[p], data[p + 1], data[p + 2], key, strict=True):
            bg[i] = 1

    # Flood-fill fringe pixels directly bordering confirmed background
    q = deque()
    for y in range(h):
        row = y * w
        for x in range(w):
            if bg[row + x]:
                if (
                    (x > 0 and not bg[row + x - 1])
                    or (x + 1 < w and not bg[row + x + 1])
                    or (y > 0 and not bg[row - w + x])
                    or (y + 1 < h and not bg[row + w + x])
                ):
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                ni = ny * w + nx
                if not bg[ni]:
                    p = ni * 4
                    if is_bg_pixel(data[p], data[p + 1], data[p + 2], key, strict=False):
                        bg[ni] = 1
                        q.append((nx, ny))

    # Also clean pale lavender-pink halo glow (e.g. cyan potion bloom over magenta) connected to bg
    if key == "magenta":
        q2 = deque()
        for y in range(h):
            row = y * w
            for x in range(w):
                if bg[row + x]:
                    if (
                        (x > 0 and not bg[row + x - 1])
                        or (x + 1 < w and not bg[row + x + 1])
                        or (y > 0 and not bg[row - w + x])
                        or (y + 1 < h and not bg[row + w + x])
                    ):
                        q2.append((x, y))
        while q2:
            cx, cy = q2.popleft()
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    ni = ny * w + nx
                    if not bg[ni]:
                        p = ni * 4
                        r, g, b = data[p], data[p + 1], data[p + 2]
                        # Soft lavender/violet/pink bloom around bright glowing props against magenta
                        if r > 125 and b > 175 and (b - g) > 25 and (r - g) > 8 and g > 75:
                            bg[ni] = 1
                            q2.append((nx, ny))

    for i in range(w * h):
        if bg[i]:
            p = i * 4
            data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0

    # 2-pass edge despill
    for _ in range(2):
        to_clear = []
        for y in range(h):
            row = y * w
            for x in range(w):
                idx = row + x
                if bg[idx]:
                    continue
                adj_bg = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if nx < 0 or nx >= w or ny < 0 or ny >= h or bg[ny * w + nx]:
                        adj_bg = True
                        break
                if not adj_bg:
                    continue
                p = idx * 4
                r, g, b = data[p], data[p + 1], data[p + 2]
                if key == "magenta":
                    excess = min(r, b) - g
                    if excess > 26 and (r + b) > 155 and abs(r - b) < 75:
                        to_clear.append(idx)
                    elif excess > 8:
                        cap = min(255, g + 8)
                        if r > cap and b > cap:
                            data[p] = int(r * 0.4 + cap * 0.6)
                            data[p + 2] = int(b * 0.4 + cap * 0.6)
                else:
                    excess = g - max(r, b)
                    if excess > 26 and g > 85:
                        to_clear.append(idx)
                    elif excess > 8:
                        cap = max(r, b) + 6
                        if g > cap:
                            data[p + 1] = int(g * 0.35 + cap * 0.65)
        for idx in to_clear:
            bg[idx] = 1
            p = idx * 4
            data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0

    return bg


def resize_rgba_crisp(src_w, src_h, src_rgba, dst_w, dst_h):
    p = subprocess.Popen(
        [
            "convert",
            "-size", f"{src_w}x{src_h}",
            "-depth", "8",
            "rgba:-",
            "-filter", "Catrom",
            "-resize", f"{dst_w}x{dst_h}!",
            "-channel", "A",
            "-threshold", "45%",
            "+channel",
            "-depth", "8",
            "rgba:-",
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    out, err = p.communicate(bytes(src_rgba))
    if p.returncode != 0:
        raise RuntimeError(f"Resize failed: {err.decode()}")
    return out


def extract_grid_cell(w, h, data, bg, rx0, ry0, rx1, ry1, out_path, target_body_h=112):
    # Find largest connected component + nearby fragments inside the cell ROI
    cw = rx1 - rx0
    ch = ry1 - ry0
    comp_id = [-1] * (cw * ch)
    comps = []

    for y in range(ch):
        gy = ry0 + y
        row = gy * w
        crow = y * cw
        for x in range(cw):
            gx = rx0 + x
            if bg[row + gx] or comp_id[crow + x] != -1:
                continue
            cid = len(comps)
            q = deque([(x, y)])
            comp_id[crow + x] = cid
            min_x = max_x = gx
            min_y = max_y = gy
            cnt = 0
            while q:
                cx, cy = q.popleft()
                cnt += 1
                gcx = rx0 + cx
                gcy = ry0 + cy
                if gcx < min_x: min_x = gcx
                if gcx > max_x: max_x = gcx
                if gcy < min_y: min_y = gcy
                if gcy > max_y: max_y = gcy
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < cw and 0 <= ny < ch:
                        ni = ny * cw + nx
                        if comp_id[ni] == -1 and not bg[(ry0 + ny) * w + (rx0 + nx)]:
                            comp_id[ni] = cid
                            q.append((nx, ny))
            comps.append({
                "cid": cid,
                "x0": min_x,
                "y0": min_y,
                "x1": max_x + 1,
                "y1": max_y + 1,
                "count": cnt,
            })

    if not comps:
        raise RuntimeError(f"Empty cell for {out_path}")

    main = max(comps, key=lambda c: c["count"])
    keep = {main["cid"]}
    bx0, by0, bx1, by1 = main["x0"], main["y0"], main["x1"], main["y1"]

    # Keep small floating potion sparkles/flames close to main body
    for c in comps:
        if c["cid"] == main["cid"] or c["count"] < 6:
            continue
        dx = max(bx0 - c["x1"], 0, c["x0"] - bx1)
        dy = max(by0 - c["y1"], 0, c["y0"] - by1)
        if (dx * dx + dy * dy) ** 0.5 <= 28:
            keep.add(c["cid"])
            bx0 = min(bx0, c["x0"])
            by0 = min(by0, c["y0"])
            bx1 = max(bx1, c["x1"])
            by1 = max(by1, c["y1"])

    fw = bx1 - bx0
    fh = by1 - by0
    crop = bytearray(fw * fh * 4)
    for cy in range(fh):
        gy = by0 + cy
        src_row = gy * w
        crow = (gy - ry0) * cw
        dst_row = cy * fw
        for cx in range(fw):
            gx = bx0 + cx
            if comp_id[crow + (gx - rx0)] in keep:
                so = (src_row + gx) * 4
                do = (dst_row + cx) * 4
                crop[do : do + 4] = data[so : so + 4]

    scale = target_body_h / max(1, fh)
    sw = max(16, int(round(fw * scale)))
    sh = max(16, int(round(fh * scale)))
    resized = resize_rgba_crisp(fw, fh, crop, sw, sh)

    # Bottom-aligned canvas with crisp 4px padding
    pad_x = 4
    pad_top = 4
    pad_bot = 2
    out_w = sw + pad_x * 2
    out_h = sh + pad_top + pad_bot
    canvas = bytearray(out_w * out_h * 4)
    for cy in range(sh):
        src_off = cy * sw * 4
        dst_off = ((pad_top + cy) * out_w + pad_x) * 4
        canvas[dst_off : dst_off + sw * 4] = resized[src_off : src_off + sw * 4]

    write_png_rgba(out_path, out_w, out_h, canvas)
    print(f"OK {os.path.basename(out_path)}: crop={fw}x{fh} -> out={out_w}x{out_h}")


def main():
    out_dir = "arena/assets/sprites/npcs"
    os.makedirs(out_dir, exist_ok=True)

    jobs = [
        (
            "src/assets/images/npc_camp_prontera_1798594885069.jpg",
            [
                [
                    "prontera_hub_equipment_merchant.png",
                    "prontera_hub_blacksmith.png",
                    "prontera_hub_consumable_merchant.png",
                ]
            ],
        ),
        (
            "src/assets/images/npc_camp_meadows_1798594888759.jpg",
            [
                [
                    "sunlit_meadows_equipment_merchant.png",
                    "sunlit_meadows_blacksmith.png",
                    "sunlit_meadows_consumable_merchant.png",
                ]
            ],
        ),
        (
            "src/assets/images/npc_camp_wilds_1798594890261.jpg",
            [
                [
                    "whispering_wilds_equipment_merchant.png",
                    "whispering_wilds_blacksmith.png",
                    "whispering_wilds_consumable_merchant.png",
                ]
            ],
        ),
        (
            "src/assets/images/npc_camp_ruins_1798594890537.jpg",
            [
                [
                    "sunken_ruins_equipment_merchant.png",
                    "sunken_ruins_blacksmith.png",
                    "sunken_ruins_consumable_merchant.png",
                ]
            ],
        ),
        (
            "src/assets/images/npc_camp_caverns_1798594892798.jpg",
            [
                [
                    "hollow_caverns_equipment_merchant.png",
                    "hollow_caverns_blacksmith.png",
                    "hollow_caverns_consumable_merchant.png",
                ]
            ],
        ),
        (
            "src/assets/images/npc_camp_mire_hellforge_1798594893609.jpg",
            [
                [
                    "festering_mire_equipment_merchant.png",
                    "festering_mire_blacksmith.png",
                    "festering_mire_consumable_merchant.png",
                ],
                [
                    "hellforge_depths_equipment_merchant.png",
                    "hellforge_depths_blacksmith.png",
                    "hellforge_depths_consumable_merchant.png",
                ],
            ],
        ),
    ]

    for img_path, grid in jobs:
        w, h, data = read_rgba(img_path)
        key = detect_chroma_key(w, h, data)
        bg = remove_chroma_background(w, h, data, key)
        rows = len(grid)
        for ri, row_names in enumerate(grid):
            cols = len(row_names)
            ry0 = int(round(h * ri / rows))
            ry1 = int(round(h * (ri + 1) / rows))
            for ci, fname in enumerate(row_names):
                rx0 = int(round(w * ci / cols))
                rx1 = int(round(w * (ci + 1) / cols))
                extract_grid_cell(
                    w, h, data, bg, rx0, ry0, rx1, ry1,
                    os.path.join(out_dir, fname),
                    target_body_h=112,
                )


if __name__ == "__main__":
    main()
