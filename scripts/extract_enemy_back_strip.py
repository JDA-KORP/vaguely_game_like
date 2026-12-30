#!/usr/bin/env python3
"""
Reusable Enemy Back-View 4-Frame Sprite Strip Extractor & Automated QC Pipeline.

Converts a raw chroma-keyed (magenta #FF00FF or neon green #00FF00) generated sprite sheet
into a clean, halo-free, bottom-aligned 4-frame transparent PNG strip matched in scale
and ground baseline to the enemy's existing front `_strip4.png`.

Usage:
  python3 scripts/extract_enemy_back_strip.py <enemy_key> <raw_image_path> [--row auto|top|bottom] [--dry-run]
"""

import argparse
import os
import struct
import subprocess
import sys
import zlib
from collections import deque


def read_rgba_via_convert(img_path):
    """Decode any image (jpg/png/webp) to raw (w, h, bytearray RGBA) via ImageMagick."""
    ident = subprocess.check_output(
        ["convert", img_path, "-format", "%w %h", "info:"]
    ).decode().strip().split()
    w, h = int(ident[0]), int(ident[1])
    raw = subprocess.check_output(
        ["convert", img_path, "-alpha", "on", "-depth", "8", "rgba:-"]
    )
    if len(raw) != w * h * 4:
        raise RuntimeError(f"Unexpected RGBA byte count for {img_path}: {len(raw)} vs {w*h*4}")
    return w, h, bytearray(raw)


def write_png_rgba(out_path, w, h, rgba_bytes):
    """Write a lossless 8-bit RGBA PNG without external Python dependencies."""
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = w * 4
    for y in range(h):
        raw_rows.append(0)  # filter type 0
        raw_rows.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), 9)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", idat)
        + chunk(b"IEND", b"")
    )
    with open(out_path, "wb") as fp:
        fp.write(png)


def detect_chroma_key(w, h, data):
    """Detect whether the border background is magenta (#FF00FF) or green (#00FF00)."""
    samples = []
    for y in (2, 8, h - 3, h - 9):
        for x in (2, 8, w // 2, w - 3, w - 9):
            idx = (y * w + x) * 4
            samples.append((data[idx], data[idx + 1], data[idx + 2]))
    avg_r = sum(s[0] for s in samples) / len(samples)
    avg_g = sum(s[1] for s in samples) / len(samples)
    avg_b = sum(s[2] for s in samples) / len(samples)
    if avg_g > avg_r + 60 and avg_g > avg_b + 60:
        return "green"
    if avg_r > avg_g + 60 and avg_b > avg_g + 60:
        return "magenta"
    raise RuntimeError(f"Could not detect solid green/magenta chroma key (border avg RGB={avg_r:.0f},{avg_g:.0f},{avg_b:.0f})")


def is_bg_pixel(r, g, b, key, strict=True):
    """Test whether an RGB pixel matches the chroma background (including JPEG compression drift)."""
    if key == "magenta":
        # Magenta: high R and B, very low G
        if strict:
            return r > 155 and b > 155 and g < 115 and (min(r, b) - g) > 70
        # Looser fringe detector for flood-fill adjacent to confirmed background
        return (min(r, b) - g) > 42 and (r + b) > 220 and abs(r - b) < 80
    else:
        # Neon green: high G, low R and B
        if strict:
            return g > 155 and r < 115 and b < 115 and (g - max(r, b)) > 70
        return (g - max(r, b)) > 42 and g > 110


def remove_chroma_background(w, h, data, key):
    """
    Remove chroma background globally + flood-fill fringe pixels + despill edge halos
    while preserving crisp dark pixel outlines.
    """
    bg = bytearray(w * h)

    # Pass 1: mark definite chroma background pixels (including enclosed gaps between legs/arms)
    for i in range(w * h):
        p = i * 4
        if is_bg_pixel(data[p], data[p + 1], data[p + 2], key, strict=True):
            bg[i] = 1

    # Pass 2: flood-fill softer JPEG chroma fringes directly touching background
    q = deque()
    for y in range(h):
        row = y * w
        for x in range(w):
            if bg[row + x]:
                # seed boundary pixels
                if (x > 0 and not bg[row + x - 1]) or (x + 1 < w and not bg[row + x + 1]) or (y > 0 and not bg[row - w + x]) or (y + 1 < h and not bg[row + w + x]):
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

    # Pass 3: strip isolated 1px chroma dust speckles & despill pixels bordering background
    # First zero alpha on all confirmed bg pixels
    for i in range(w * h):
        if bg[i]:
            p = i * 4
            data[p] = 0
            data[p + 1] = 0
            data[p + 2] = 0
            data[p + 3] = 0

    # Despill 1-2px outer rim touching transparent background
    for pass_num in range(2):
        to_clear = []
        for y in range(h):
            row = y * w
            for x in range(w):
                idx = row + x
                if bg[idx]:
                    continue
                # check if adjacent to transparent pixel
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
                    if excess > 28 and (r + b) > 160 and abs(r - b) < 70:
                        to_clear.append(idx)
                    elif excess > 10:
                        # despill purple-pink tint on outline edge
                        cap = min(255, g + 10)
                        if r > cap and b > cap:
                            data[p] = int(r * 0.45 + cap * 0.55)
                            data[p + 2] = int(b * 0.45 + cap * 0.55)
                else:
                    excess = g - max(r, b)
                    if excess > 28 and g > 85:
                        to_clear.append(idx)
                    elif excess > 10:
                        cap = max(r, b) + 6
                        if g > cap:
                            data[p + 1] = int(g * 0.35 + cap * 0.65)
        for idx in to_clear:
            bg[idx] = 1
            p = idx * 4
            data[p] = data[p + 1] = data[p + 2] = data[p + 3] = 0

    return bg


def find_runs(counts, min_count=1, min_len=4, merge_gap=0):
    """Find contiguous [start, end) intervals where counts[i] >= min_count."""
    runs = []
    in_run = False
    start = 0
    for i, c in enumerate(counts):
        if c >= min_count and not in_run:
            start = i
            in_run = True
        elif c < min_count and in_run:
            if i - start >= min_len:
                runs.append([start, i])
            in_run = False
    if in_run and len(counts) - start >= min_len:
        runs.append([start, len(counts)])

    if merge_gap > 0 and len(runs) > 1:
        merged = [runs[0]]
        for r in runs[1:]:
            if r[0] - merged[-1][1] <= merge_gap:
                merged[-1][1] = r[1]
            else:
                merged.append(r)
        runs = merged
    return [(a, b) for a, b in runs]


def segment_frames_in_row(w, h, bg, y0, y1):
    """
    Segment sprites inside [y0, y1) using 2D connected components (8-connected).
    Handles overhanging weapons/tails whose X-ranges slightly overlap adjacent frames
    while keeping each frame's exact pixel mask isolated.
    """
    rh = y1 - y0
    comp_id = [-1] * (w * rh)
    components = []  # list of [x0, fy0, x1, fy1, count, pixels_idx_list]

    for y in range(rh):
        gy = y0 + y
        row = gy * w
        crow = y * w
        for x in range(w):
            if bg[row + x] or comp_id[crow + x] != -1:
                continue
            cid = len(components)
            q = deque([(x, y)])
            comp_id[crow + x] = cid
            min_x = max_x = x
            min_y = max_y = gy
            cnt = 0
            while q:
                cx, cy = q.popleft()
                cnt += 1
                gcy = y0 + cy
                if cx < min_x: min_x = cx
                if cx > max_x: max_x = cx
                if gcy < min_y: min_y = gcy
                if gcy > max_y: max_y = gcy
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < rh:
                        ni = ny * w + nx
                        if comp_id[ni] == -1 and not bg[(y0 + ny) * w + nx]:
                            comp_id[ni] = cid
                            q.append((nx, ny))
            components.append({
                "cid": cid,
                "x0": min_x,
                "y0": min_y,
                "x1": max_x + 1,
                "y1": max_y + 1,
                "count": cnt,
            })

    if not components:
        return [], comp_id, y0

    max_cnt = max(c["count"] for c in components)
    # Major body components are >= 18% of largest component
    major = [c for c in components if c["count"] >= max(400, int(max_cnt * 0.18))]
    minor = [c for c in components if c["count"] < max(400, int(max_cnt * 0.18)) and c["count"] >= 4]

    # Attach minor detached pieces (e.g. magic flames, sparks) to nearest major component within 36px
    groups = [{"cids": {m["cid"]}, "x0": m["x0"], "y0": m["y0"], "x1": m["x1"], "y1": m["y1"], "count": m["count"]} for m in major]
    for mn in minor:
        mcx = (mn["x0"] + mn["x1"]) * 0.5
        mcy = (mn["y0"] + mn["y1"]) * 0.5
        best_g = None
        best_d = 1e9
        for g in groups:
            dx = max(g["x0"] - mcx, 0, mcx - g["x1"])
            dy = max(g["y0"] - mcy, 0, mcy - g["y1"])
            d = (dx * dx + dy * dy) ** 0.5
            if d < best_d:
                best_d = d
                best_g = g
        if best_g is not None and best_d <= 36:
            best_g["cids"].add(mn["cid"])
            best_g["x0"] = min(best_g["x0"], mn["x0"])
            best_g["y0"] = min(best_g["y0"], mn["y0"])
            best_g["x1"] = max(best_g["x1"], mn["x1"])
            best_g["y1"] = max(best_g["y1"], mn["y1"])
            best_g["count"] += mn["count"]

    groups.sort(key=lambda g: (g["x0"] + g["x1"]) * 0.5)
    return groups, comp_id, y0


def get_reference_metrics(ref_path):
    """Inspect existing front `_strip4.png` to match cell height & idle sprite height."""
    w, h, data = read_rgba_via_convert(ref_path)
    cell_w = w // 4
    cell_h = h
    # Measure Frame 0 content bbox
    fy0, fy1 = cell_h, 0
    for y in range(cell_h):
        row = y * w
        for x in range(cell_w):
            if data[(row + x) * 4 + 3] > 20:
                if y < fy0:
                    fy0 = y
                if y + 1 > fy1:
                    fy1 = y + 1
    idle_h = max(16, fy1 - fy0)
    # Measure bottom margin of frame 0
    bot_margin = max(2, cell_h - fy1)
    return cell_w, cell_h, idle_h, bot_margin


def resize_frame_crisp(src_w, src_h, src_rgba, dst_w, dst_h):
    """
    Downscale a transparent RGBA sprite frame with crisp pixel-art edges using ImageMagick
    (Catrom color resample + clean hard alpha cutout to prevent muddy borders).
    """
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
        raise RuntimeError(f"ImageMagick resize failed: {err.decode()}")
    return out


def extract_and_validate(enemy_key, raw_path, row_pref="auto", dry_run=False):
    ref_path = f"arena/assets/sprites/enemies/{enemy_key}_strip4.png"
    out_path = f"arena/assets/sprites/enemies/{enemy_key}_back_strip4.png"

    if not os.path.exists(ref_path):
        raise FileNotFoundError(f"Reference front strip not found: {ref_path}")

    w, h, data = read_rgba_via_convert(raw_path)
    chroma = detect_chroma_key(w, h, data)
    bg = remove_chroma_background(w, h, data, chroma)

    # Segment horizontal rows
    row_counts = [0] * h
    for y in range(h):
        row = y * w
        c = 0
        for x in range(w):
            if not bg[row + x]:
                c += 1
        row_counts[y] = c

    row_bands = find_runs(row_counts, min_count=6, min_len=32, merge_gap=6)
    candidates = []
    for idx, (y0, y1) in enumerate(row_bands):
        frames, comp_id, ry0 = segment_frames_in_row(w, h, bg, y0, y1)
        if len(frames) > 4:
            # Split Y-interleaved disconnected 2D components into horizontal rows by center Y
            avg_h = sum(f["y1"] - f["y0"] for f in frames) / len(frames)
            by_y = sorted(frames, key=lambda f: (f["y0"] + f["y1"]) * 0.5)
            clusters = []
            for f in by_y:
                cy = (f["y0"] + f["y1"]) * 0.5
                if not clusters or abs(cy - clusters[-1]["cy"]) > avg_h * 0.45:
                    clusters.append({"cy": cy, "frames": [f]})
                else:
                    clusters[-1]["frames"].append(f)
                    clusters[-1]["cy"] = sum((x["y0"] + x["y1"]) * 0.5 for x in clusters[-1]["frames"]) / len(clusters[-1]["frames"])
            for ci, cl in enumerate(clusters):
                cl_frames = sorted(cl["frames"], key=lambda f: (f["x0"] + f["x1"]) * 0.5)
                cy0 = min(f["y0"] for f in cl_frames)
                cy1 = max(f["y1"] for f in cl_frames)
                candidates.append({
                    "idx": f"{idx}.{ci}",
                    "y0": cy0,
                    "y1": cy1,
                    "frames": cl_frames,
                    "comp_id": comp_id,
                    "ry0": ry0,
                    "clipped_v": cy0 <= 2 or cy1 >= h - 2,
                })
        else:
            touches_top = y0 <= 2
            touches_bot = y1 >= h - 2
            candidates.append({
                "idx": idx,
                "y0": y0,
                "y1": y1,
                "frames": frames,
                "comp_id": comp_id,
                "ry0": ry0,
                "clipped_v": touches_top or touches_bot,
            })

    valid_rows = [c for c in candidates if len(c["frames"]) == 4 and not c["clipped_v"]]
    if not valid_rows:
        summary = [(c["y0"], c["y1"], len(c["frames"]), c["clipped_v"]) for c in candidates]
        return False, f"QC FAIL [{enemy_key}]: No clean 4-frame row found. Rows={summary}"

    if row_pref == "top":
        chosen = valid_rows[0]
    elif row_pref == "bottom":
        chosen = valid_rows[-1]
    else:
        chosen = max(valid_rows, key=lambda c: sum(f["y1"] - f["y0"] for f in c["frames"]))

    frames = chosen["frames"]
    comp_id = chosen["comp_id"]
    ry0 = chosen["ry0"]

    # Automated QC checks on the 4 frames
    qc_issues = []
    heights = [f["y1"] - f["y0"] for f in frames]
    for fi, g in enumerate(frames):
        x0, y0, x1, y1, opq = g["x0"], g["y0"], g["x1"], g["y1"], g["count"]
        if x0 <= 2 or x1 >= w - 2:
            qc_issues.append(f"frame {fi} clipped horizontally ({x0}..{x1})")
        if y0 <= 2 or y1 >= h - 2:
            qc_issues.append(f"frame {fi} clipped vertically ({y0}..{y1})")
        fill = opq / max(1, (x1 - x0) * (y1 - y0))
        if fill < 0.16:
            qc_issues.append(f"frame {fi} sparse fill={fill:.2f}")

    walk_h_min, walk_h_max = min(heights[:3]), max(heights[:3])
    if walk_h_max > walk_h_min * 1.35:
        qc_issues.append(f"walk frame heights inconsistent: {heights[:3]}")

    if qc_issues:
        return False, f"QC FAIL [{enemy_key}]: " + "; ".join(qc_issues)

    # Match front strip geometry
    ref_cell_w, ref_cell_h, ref_idle_h, ref_bot_margin = get_reference_metrics(ref_path)
    bot_margin = max(3, min(8, ref_bot_margin))

    scale = ref_idle_h / max(1, heights[0])
    max_frame_h = max(heights)
    if max_frame_h * scale > ref_cell_h - bot_margin - 4:
        scale = (ref_cell_h - bot_margin - 4) / max_frame_h

    scaled_frames = []
    max_sw = 0
    for g in frames:
        x0, y0, x1, y1, cids = g["x0"], g["y0"], g["x1"], g["y1"], g["cids"]
        fw, fh = x1 - x0, y1 - y0
        crop = bytearray(fw * fh * 4)
        for cy in range(fh):
            gy = y0 + cy
            crow = (gy - ry0) * w
            src_row = gy * w
            dst_row = cy * fw
            for cx in range(fw):
                gx = x0 + cx
                if comp_id[crow + gx] in cids:
                    so = (src_row + gx) * 4
                    do = (dst_row + cx) * 4
                    crop[do : do + 4] = data[so : so + 4]
        sw = max(8, int(round(fw * scale)))
        sh = max(8, int(round(fh * scale)))
        resized = resize_frame_crisp(fw, fh, crop, sw, sh)
        scaled_frames.append((sw, sh, resized))
        if sw > max_sw:
            max_sw = sw

    # Ensure output cell width fits all 4 frames comfortably and matches reference cell width closely
    out_cell_w = max(ref_cell_w, max_sw + 8)
    if out_cell_w % 2 == 1:
        out_cell_w += 1
    out_cell_h = ref_cell_h
    out_w = out_cell_w * 4
    out_h = out_cell_h

    canvas = bytearray(out_w * out_h * 4)
    for fi, (sw, sh, fbytes) in enumerate(scaled_frames):
        ox = fi * out_cell_w + (out_cell_w - sw) // 2
        oy = max(2, out_cell_h - bot_margin - sh)
        for cy in range(sh):
            dy = oy + cy
            if dy < 0 or dy >= out_h:
                continue
            src_off = cy * sw * 4
            dst_off = (dy * out_w + ox) * 4
            canvas[dst_off : dst_off + sw * 4] = fbytes[src_off : src_off + sw * 4]

    if not dry_run:
        write_png_rgba(out_path, out_w, out_h, canvas)

    return True, (
        f"QC PASS [{enemy_key}]: chroma={chroma} rows={len(row_bands)} "
        f"ref={ref_cell_w*4}x{ref_cell_h} -> out={out_w}x{out_h} (cell {out_cell_w}x{out_cell_h}) "
        f"frameSizes={[(sw, sh) for sw, sh, _ in scaled_frames]}"
    )


def main():
    ap = argparse.ArgumentParser(description="Extract & QC 4-frame enemy back-view sprite strip")
    ap.add_argument("enemy_key", help="Enemy sprite key (e.g. scavenger, boar, doom_knight)")
    ap.add_argument("raw_image", help="Path to generated chroma-keyed image")
    ap.add_argument("--row", choices=["auto", "top", "bottom"], default="auto")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    ok, msg = extract_and_validate(args.enemy_key, args.raw_image, row_pref=args.row, dry_run=args.dry_run)
    print(msg)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
