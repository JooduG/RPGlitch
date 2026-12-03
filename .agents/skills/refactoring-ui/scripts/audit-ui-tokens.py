#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = []
# ///
"""Deterministic Refactoring UI design-system and accessibility auditor.

Zero external dependencies (Python 3.10+ stdlib only). Outputs structured JSON
to stdout and human/agent diagnostics to stderr.

Exit codes:
  0  Audit passed / calculation succeeded with no errors
  1  Audit completed with one or more rule or contrast failures
  2  Invalid CLI arguments, color syntax, or unreadable input file
"""

from __future__ import annotations

import argparse
import colorsys
import json
import math
import re
import sys
from pathlib import Path
from typing import Any

CANONICAL_SPACING_PX = {0, 1, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 640, 768}
CANONICAL_TYPE_PX = {12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72}
BRIGHT_PEAKS = (60, 180, 300)   # Yellow, Cyan, Magenta (Refactoring UI pp. 154-155)
DARK_TROUGHS = (0, 120, 240)    # Red, Green, Blue (Refactoring UI pp. 154-156)

def parse_color(spec: str) -> tuple[int, int, int, float]:
    """Parse #hex, rgb/rgba, or hsl/hsla color string into (r, g, b, alpha)."""
    s = spec.strip().lower()
    if s == "white":
        return (255, 255, 255, 1.0)
    if s == "black":
        return (0, 0, 0, 1.0)

    m = re.fullmatch(r"#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})", s)
    if m:
        hx = m.group(1)
        if len(hx) in (3, 4):
            r = int(hx[0] * 2, 16)
            g = int(hx[1] * 2, 16)
            b = int(hx[2] * 2, 16)
            a = int(hx[3] * 2, 16) / 255.0 if len(hx) == 4 else 1.0
        else:
            r = int(hx[0:2], 16)
            g = int(hx[2:4], 16)
            b = int(hx[4:6], 16)
            a = int(hx[6:8], 16) / 255.0 if len(hx) == 8 else 1.0
        return (r, g, b, a)

    m = re.fullmatch(r"rgba?\(\s*([^)]+)\s*\)", s)
    if m:
        body = m.group(1).replace("/", " ").replace(",", " ")
        parts = [p for p in body.split() if p]
        if len(parts) not in (3, 4):
            raise ValueError(f"Invalid rgb/rgba syntax: {spec!r}")
        r, g, b = (max(0, min(255, round(float(p)))) for p in parts[:3])
        a = _parse_alpha(parts[3]) if len(parts) == 4 else 1.0
        return (r, g, b, a)

    m = re.fullmatch(r"hsla?\(\s*([^)]+)\s*\)", s)
    if m:
        body = m.group(1).replace("/", " ").replace(",", " ")
        parts = [p for p in body.split() if p]
        if len(parts) not in (3, 4):
            raise ValueError(f"Invalid hsl/hsla syntax: {spec!r}")
        h = float(parts[0].replace("deg", "")) % 360.0
        sat = float(parts[1].rstrip("%"))
        lit = float(parts[2].rstrip("%"))
        a = _parse_alpha(parts[3]) if len(parts) == 4 else 1.0
        r, g, b = hsl_to_rgb(h, sat, lit)
        return (r, g, b, a)

    raise ValueError(
        f"Unsupported color format {spec!r}. Expected #hex, rgb(...), rgba(...), hsl(...), or hsla(...)."
    )

def _parse_alpha(token: str) -> float:
    val = float(token[:-1]) / 100.0 if token.endswith("%") else float(token)
    return max(0.0, min(1.0, val))

def hsl_to_rgb(h: float, s: float, l: float) -> tuple[int, int, int]:
    r, g, b = colorsys.hls_to_rgb(
        (h % 360.0) / 360.0,
        max(0.0, min(100.0, l)) / 100.0,
        max(0.0, min(100.0, s)) / 100.0,
    )
    return (round(r * 255), round(g * 255), round(b * 255))

def rgb_to_hsl(r: int, g: int, b: int) -> tuple[float, float, float]:
    h, l, s = colorsys.rgb_to_hls(r / 255.0, g / 255.0, b / 255.0)
    return (round(h * 360.0, 1), round(s * 100.0, 1), round(l * 100.0, 1))

def rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*rgb)

def alpha_composite(fg: tuple[int, int, int, float], bg: tuple[int, int, int]) -> tuple[int, int, int]:
    fr, fg_c, fb, a = fg
    br, bg_c, bb = bg
    return (
        round(fr * a + br * (1.0 - a)),
        round(fg_c * a + bg_c * (1.0 - a)),
        round(fb * a + bb * (1.0 - a)),
    )

def relative_luminance(rgb: tuple[int, int, int]) -> float:
    def lin(c: int) -> float:
        srgb = c / 255.0
        return srgb / 12.92 if srgb <= 0.04045 else ((srgb + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def contrast_ratio(rgb1: tuple[int, int, int], rgb2: tuple[int, int, int]) -> float:
    l1, l2 = relative_luminance(rgb1), relative_luminance(rgb2)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)

def hsp_perceived_brightness(rgb: tuple[int, int, int]) -> float:
    r, g, b = rgb
    return math.sqrt(0.299 * r * r + 0.587 * g * g + 0.114 * b * b)

def circular_delta(h_from: float, h_to: float) -> float:
    return (h_to - h_from + 180.0) % 360.0 - 180.0

def nearest_target_hue(h: float, targets: tuple[int, ...]) -> tuple[int, float]:
    best_t = targets[0]
    best_d = circular_delta(h, targets[0])
    for t in targets[1:]:
        d = circular_delta(h, t)
        if abs(d) < abs(best_d):
            best_t, best_d = t, d
    return best_t, best_d

def suggest_remediations(
    fg_rgb: tuple[int, int, int], bg_rgb: tuple[int, int, int], target: float
) -> list[dict[str, Any]]:
    suggestions: list[dict[str, Any]] = []
    fg_h, fg_s, fg_l = rgb_to_hsl(*fg_rgb)
    bg_h, bg_s, bg_l = rgb_to_hsl(*bg_rgb)
    bg_lum = relative_luminance(bg_rgb)

    want_lighter = bg_lum < 0.35
    _, delta = nearest_target_hue(fg_h, BRIGHT_PEAKS if want_lighter else DARK_TROUGHS)
    step_h = max(-25.0, min(25.0, delta * 0.5))
    cand_h = (fg_h + step_h) % 360.0
    fg_fixed = False
    for dl in range(2, 86, 2):
        cand_l = min(98.0, fg_l + dl) if want_lighter else max(8.0, fg_l - dl)
        cand_s = min(95.0, fg_s + (4.0 if abs(cand_l - 50.0) > 25.0 else 0.0))
        cand_rgb = hsl_to_rgb(cand_h, cand_s, cand_l)
        cr = contrast_ratio(cand_rgb, bg_rgb)
        if cr >= target:
            suggestions.append({
                "strategy": "hue_rotate_and_lightness_shift_fg",
                "reference": "Refactoring UI Ch 5 (pp. 155-157, 164-165)",
                "fg_hsl": f"hsl({round(cand_h)}, {round(cand_s)}%, {round(cand_l)}%)",
                "fg_hex": rgb_to_hex(cand_rgb),
                "bg_hex": rgb_to_hex(bg_rgb),
                "contrast_ratio": round(cr, 2),
                "hue_shift_deg": round(step_h, 1),
            })
            fg_fixed = True
            break

    if not fg_fixed:
        for dl in range(2, 50, 2):
            new_bg_l = max(12.0, bg_l - dl) if want_lighter else min(96.0, bg_l + dl)
            new_bg_rgb = hsl_to_rgb(bg_h, min(95.0, bg_s + 4.0), new_bg_l)
            solid_fg = hsl_to_rgb(cand_h, min(90.0, max(50.0, fg_s)), 86.0 if want_lighter else 18.0)
            cr = contrast_ratio(solid_fg, new_bg_rgb)
            if cr >= target:
                suggestions.append({
                    "strategy": "darken_bg_with_same_hue_solid_fg",
                    "reference": "Refactoring UI Ch 2 & Ch 5 (pp. 44-45, 164-165)",
                    "fg_hsl": f"hsl({round(cand_h)}, {round(min(90.0, max(50.0, fg_s)))}%, {86 if want_lighter else 18}%)",
                    "bg_hsl": f"hsl({round(bg_h)}, {round(min(95.0, bg_s + 4.0))}%, {round(new_bg_l)}%)",
                    "fg_hex": rgb_to_hex(solid_fg),
                    "bg_hex": rgb_to_hex(new_bg_rgb),
                    "contrast_ratio": round(cr, 2),
                })
                break

    flip_h = bg_h if bg_s >= 15.0 else fg_h
    flip_bg_s = min(92.0, max(50.0, bg_s + 10.0))
    flip_fg_s = min(88.0, max(55.0, bg_s + 8.0))
    flip_bg = hsl_to_rgb(flip_h, flip_bg_s, 95.0)
    flip_fg = hsl_to_rgb(flip_h, flip_fg_s, 19.0)
    flip_cr = contrast_ratio(flip_fg, flip_bg)
    if flip_cr >= target:
        suggestions.append({
            "strategy": "flip_contrast_dark_text_on_light_tint",
            "reference": "Refactoring UI Ch 5 (pp. 163-164)",
            "fg_hsl": f"hsl({round(flip_h)}, {round(flip_fg_s)}%, 19%)",
            "bg_hsl": f"hsl({round(flip_h)}, {round(flip_bg_s)}%, 95%)",
            "fg_hex": rgb_to_hex(flip_fg),
            "bg_hex": rgb_to_hex(flip_bg),
            "contrast_ratio": round(flip_cr, 2),
        })
    return suggestions

def cmd_contrast(args: argparse.Namespace) -> int:
    fg_raw = parse_color(args.fg)
    bg_raw = parse_color(args.bg)
    if bg_raw[3] < 1.0:
        print("Warning: semi-transparent --bg composited over #ffffff.", file=sys.stderr)
        bg_rgb = alpha_composite(bg_raw, (255, 255, 255))
    else:
        bg_rgb = bg_raw[:3]
    fg_rgb = alpha_composite(fg_raw, bg_rgb) if fg_raw[3] < 1.0 else fg_raw[:3]

    ratio = contrast_ratio(fg_rgb, bg_rgb)
    ratio_display = math.floor(ratio * 100) / 100.0
    thresholds = {"normal": 4.5, "large": 3.0, "ui": 3.0, "aaa-normal": 7.0, "aaa-large": 4.5}
    req = thresholds[args.level]
    passed = ratio >= req

    result: dict[str, Any] = {
        "command": "contrast",
        "fg_input": args.fg,
        "bg_input": args.bg,
        "fg_composited_hex": rgb_to_hex(fg_rgb),
        "bg_hex": rgb_to_hex(bg_rgb),
        "fg_alpha": round(fg_raw[3], 3),
        "contrast_ratio": ratio_display,
        "contrast_ratio_exact": round(ratio, 4),
        "wcag": {
            "aa_normal_4_5": ratio >= 4.5,
            "aa_large_3_0": ratio >= 3.0,
            "aa_ui_3_0": ratio >= 3.0,
            "aaa_normal_7_0": ratio >= 7.0,
            "aaa_large_4_5": ratio >= 4.5,
        },
        "target_level": args.level,
        "target_ratio": req,
        "passed": passed,
    }
    if not passed:
        result["remediations"] = suggest_remediations(fg_rgb, bg_rgb, req)
    print(json.dumps(result, indent=2))
    return 0 if passed else 1

def cmd_hsp(args: argparse.Namespace) -> int:
    r, g, b, _ = parse_color(args.color)
    h, s, l = rgb_to_hsl(r, g, b)
    pb = hsp_perceived_brightness((r, g, b))
    bright_t, bright_d = nearest_target_hue(h, BRIGHT_PEAKS)
    dark_t, dark_d = nearest_target_hue(h, DARK_TROUGHS)
    result = {
        "command": "hsp",
        "input": args.color,
        "hex": rgb_to_hex((r, g, b)),
        "hsl": f"hsl({round(h)}, {round(s)}%, {round(l)}%)",
        "hsp_brightness_255": round(pb, 2),
        "hsp_brightness_pct": round(pb / 255.0 * 100.0, 1),
        "wcag_relative_luminance": round(relative_luminance((r, g, b)), 4),
        "hue_rotation_guidance": {
            "max_safe_rotation_deg": 30,
            "to_lighten_rotate_toward_deg": bright_t,
            "lighten_recommended_hue_deg": round((h + max(-25.0, min(25.0, bright_d * 0.5))) % 360.0, 1),
            "to_darken_rotate_toward_deg": dark_t,
            "darken_recommended_hue_deg": round((h + max(-25.0, min(25.0, dark_d * 0.5))) % 360.0, 1),
        },
    }
    print(json.dumps(result, indent=2))
    return 0

def cmd_check_scale(args: argparse.Namespace) -> int:
    try:
        vals = sorted({float(v.strip().rstrip("px")) for v in args.values.split(",") if v.strip()})
    except ValueError as exc:
        print(f"Error parsing --values: {exc}", file=sys.stderr)
        return 2
    if len(vals) < 2:
        print("Error: provide at least two comma-separated numeric values.", file=sys.stderr)
        return 2

    steps = []
    has_fail = False
    for a, b in zip(vals, vals[1:]):
        if a <= 0:
            continue
        pct = (b - a) / a * 100.0
        if pct < args.hard_min_pct:
            status = "fail"
            has_fail = True
        elif pct < args.min_step_pct:
            status = "warn"
        else:
            status = "pass"
        steps.append({"from_px": a, "to_px": b, "increase_pct": round(pct, 1), "status": status})

    result = {
        "command": "check-scale",
        "min_step_pct": args.min_step_pct,
        "hard_min_pct": args.hard_min_pct,
        "count": len(vals),
        "passed": not has_fail,
        "steps": steps,
    }
    print(json.dumps(result, indent=2))
    return 0 if not has_fail else 1

def cmd_generate_palette(args: argparse.Namespace) -> int:
    r, g, b, _ = parse_color(args.base)
    base_h, base_s, base_l = rgb_to_hsl(r, g, b)
    _, light_delta = nearest_target_hue(base_h, BRIGHT_PEAKS)
    _, dark_delta = nearest_target_hue(base_h, DARK_TROUGHS)
    max_shift = min(30.0, abs(args.max_hue_shift))

    shades_cfg = [
        (100, 95.0, +12.0, +1.0),
        (200, 86.0, +8.0,  +0.75),
        (300, 74.0, +4.0,  +0.50),
        (400, min(68.0, base_l + (74.0 - base_l) * 0.5), +1.0, +0.25),
        (500, base_l, 0.0, 0.0),
        (600, max(32.0, base_l - (base_l - 17.0) * 0.25), +2.0, -0.25),
        (700, max(25.0, base_l - (base_l - 17.0) * 0.50), +5.0, -0.50),
        (800, max(20.0, base_l - (base_l - 17.0) * 0.75), +8.0, -0.75),
        (900, 16.0, +11.0, -1.0),
    ]

    shades: dict[str, Any] = {}
    for step, target_l, s_boost, h_frac in shades_cfg:
        if h_frac > 0:
            shift = max(-max_shift, min(max_shift, light_delta * 0.45 * h_frac))
        elif h_frac < 0:
            shift = max(-max_shift, min(max_shift, dark_delta * 0.45 * abs(h_frac)))
        else:
            shift = 0.0
        h = (base_h + shift) % 360.0
        s = max(0.0, min(96.0, base_s + s_boost if base_s > 5 else base_s))
        l = max(8.0, min(97.0, target_l))
        rgb = hsl_to_rgb(h, s, l)
        shades[str(step)] = {
            "hsl": f"hsl({round(h)}, {round(s)}%, {round(l)}%)",
            "hex": rgb_to_hex(rgb),
            "hsp": round(hsp_perceived_brightness(rgb), 1),
            "contrast_vs_white": round(contrast_ratio(rgb, (255, 255, 255)), 2),
        }

    c900 = parse_color(shades["900"]["hex"])[:3]
    c100 = parse_color(shades["100"]["hex"])[:3]
    result = {
        "command": "generate-palette",
        "name": args.name,
        "base_input": args.base,
        "max_hue_shift_deg": max_shift,
        "flipped_alert_900_on_100_contrast": round(contrast_ratio(c900, c100), 2),
        "shades": shades,
    }
    print(json.dumps(result, indent=2))
    return 0

def _strip_css_comments_preserve_lines(css: str) -> str:
    def repl(match: re.Match[str]) -> str:
        return "\n" * match.group(0).count("\n")
    return re.sub(r"/\*.*?\*/", repl, css, flags=re.DOTALL)

def cmd_lint_css(args: argparse.Namespace) -> int:
    path = Path(args.file)
    if not path.is_file():
        print(f"Error: file not found: {path}", file=sys.stderr)
        return 2
    raw = path.read_text(encoding="utf-8")
    cleaned = _strip_css_comments_preserve_lines(raw)
    findings: list[dict[str, Any]] = []

    def add(rule: str, severity: str, line: int, message: str, ref: str) -> None:
        findings.append({"rule": rule, "severity": severity, "line": line, "message": message, "reference": ref})

    zero_radius_lines: list[int] = []
    large_radius_lines: list[int] = []
    for idx, line in enumerate(cleaned.splitlines(), start=1):
        stripped = line.strip()
        if not stripped or stripped.startswith("@") or stripped.startswith("--"):
            continue

        if re.search(r"\bfont-size\s*:\s*[^;]*\b\d*\.?\d+em\b", stripped, re.I):
            add("RUI-TYPE-001", "error", idx, "Avoid `em` units for font-size; nested em values drift off the type scale. Use px or rem.", "Ch 4, pp. 106-107")

        m_fs = re.search(r"\bfont-size\s*:\s*(\d+(?:\.\d+)?)px\b", stripped, re.I)
        if m_fs:
            val = float(m_fs.group(1))
            if val not in CANONICAL_TYPE_PX:
                add("RUI-TYPE-002", "warning", idx, f"font-size {val:g}px is not in canonical hand-crafted scale {sorted(CANONICAL_TYPE_PX)}.", "Ch 4, p. 105")

        m_fw = re.search(r"\bfont-weight\s*:\s*(100|200|300|lighter)\b", stripped, re.I)
        if m_fw:
            add("RUI-HIER-001", "warning", idx, f"font-weight {m_fw.group(1)} (<400) reduces UI legibility; de-emphasize with softer color or smaller size instead.", "Ch 2, pp. 40-41")

        if re.search(r":\s*[^;]*(#000000\b|#000\b|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\)|hsl\(\s*\d+\s*,\s*0%\s*,\s*0%\s*\))", stripped, re.I):
            if "box-shadow" not in stripped.lower() and "text-shadow" not in stripped.lower() and "linear-gradient" not in stripped.lower():
                add("RUI-COLOR-001", "warning", idx, "Avoid pure #000000 black for UI surfaces/text; use a dark tinted grey (900 shade).", "Ch 5, p. 144")

        if re.search(r"(?<![a-z-])color\s*:\s*(rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0?\.\d+\s*\)|hsla\(\s*\d+\s*,\s*\d+%\s*,\s*100%\s*,\s*0?\.\d+\s*\))", stripped, re.I):
            add("RUI-COLOR-002", "warning", idx, "Avoid low-opacity white text on colored surfaces; hand-pick a solid same-hue lighter shade.", "Ch 2, pp. 43-45")

        m_zgrey = re.search(r"hsl\(\s*\d+\s*,\s*0%\s*,\s*(\d+)%\s*\)", stripped, re.I)
        if m_zgrey and m_zgrey.group(1) not in ("0", "100"):
            add("RUI-COLOR-003", "info", idx, f"0%-saturation grey ({m_zgrey.group(0)}) feels sterile; consider subtle cool (~210°) or warm (~35°) tint.", "Ch 5, pp. 158-160")

        m_sp = re.search(r"\b(?:margin|padding|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|inline|block))?\s*:\s*([^;]+)", stripped, re.I)
        if m_sp:
            for m_px in re.finditer(r"(\d+(?:\.\d+)?)px\b", m_sp.group(1)):
                px_val = float(m_px.group(1))
                if px_val not in CANONICAL_SPACING_PX:
                    add("RUI-SPACE-001", "warning", idx, f"Arbitrary spacing value {px_val:g}px is off the 16px non-linear scale.", "Ch 3, pp. 70-74")

        m_br = re.search(r"\bborder-radius\s*:\s*([^;]+)", stripped, re.I)
        if m_br:
            val_br = m_br.group(1).strip()
            if re.fullmatch(r"0(?:px)?", val_br):
                zero_radius_lines.append(idx)
            else:
                px_nums = [float(x) for x in re.findall(r"(\d+(?:\.\d+)?)px", val_br)]
                if any(8.0 <= v < 100.0 for v in px_nums):
                    large_radius_lines.append(idx)

    for m_block in re.finditer(r"\{([^{}]*)\}", cleaned):
        block = m_block.group(1)
        start_line = cleaned[:m_block.start()].count("\n") + 1
        if re.search(r"\btext-align\s*:\s*justify\b", block, re.I) and not re.search(r"\bhyphens\s*:\s*auto\b", block, re.I):
            add("RUI-TYPE-003", "error", start_line, "text-align: justify used without `hyphens: auto`; causes uneven word-spacing rivers.", "Ch 4, pp. 130-131")
        if re.search(r"\btext-transform\s*:\s*uppercase\b", block, re.I):
            m_ls = re.search(r"\bletter-spacing\s*:\s*([+-]?\d*\.?\d+)", block, re.I)
            if not m_ls or float(m_ls.group(1)) <= 0:
                add("RUI-TYPE-004", "warning", start_line, "All-caps text (`text-transform: uppercase`) lacks positive `letter-spacing` (e.g., 0.05em-0.1em).", "Ch 4, p. 134")

    if zero_radius_lines and large_radius_lines:
        add(
            "RUI-PERS-001",
            "warning",
            large_radius_lines[0],
            f"Mixed corner personality: square border-radius:0 (line {zero_radius_lines[0]}) mixed with large rounded corners >=8px (line {large_radius_lines[0]}).",
            "Ch 1, pp. 24-25",
        )

    errors = sum(1 for f in findings if f["severity"] == "error")
    warnings = sum(1 for f in findings if f["severity"] == "warning")
    infos = sum(1 for f in findings if f["severity"] == "info")
    passed = (errors == 0) and (not args.strict or warnings == 0)
    result = {
        "command": "lint-css",
        "file": str(path),
        "strict": args.strict,
        "summary": {"errors": errors, "warnings": warnings, "info": infos, "total": len(findings)},
        "passed": passed,
        "findings": findings,
    }
    print(json.dumps(result, indent=2))
    return 0 if passed else 1

def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="audit_ui_tokens.py",
        description="Deterministic Refactoring UI WCAG contrast, HSP hue-rotation, spacing-scale, and CSS linter.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_c = sub.add_parser("contrast", help="Calculate WCAG 2.1 contrast ratio (with alpha blending) and suggest Refactoring UI fixes.")
    p_c.add_argument("--fg", required=True, help="Foreground color (#hex, rgb/rgba, hsl/hsla).")
    p_c.add_argument("--bg", required=True, help="Background color (#hex, rgb/rgba, hsl/hsla).")
    p_c.add_argument("--level", choices=("normal", "large", "ui", "aaa-normal", "aaa-large"), default="normal", help="WCAG threshold (default: normal 4.5:1).")
    p_c.set_defaults(func=cmd_contrast)

    p_h = sub.add_parser("hsp", help="Compute HSP perceived brightness and <=30° hue-rotation advice.")
    p_h.add_argument("--color", required=True, help="Input color (#hex, rgb, hsl).")
    p_h.set_defaults(func=cmd_hsp)

    p_s = sub.add_parser("check-scale", help="Verify spacing/sizing scale enforces >=25% step jumps.")
    p_s.add_argument("--values", required=True, help="Comma-separated px values, e.g. 4,8,12,16,24,32,48.")
    p_s.add_argument("--min-step-pct", type=float, default=25.0, help="Ideal minimum jump %% (default: 25).")
    p_s.add_argument("--hard-min-pct", type=float, default=20.0, help="Hard failure threshold %% (default: 20, allows canonical 640->768).")
    p_s.set_defaults(func=cmd_check_scale)

    p_p = sub.add_parser("generate-palette", help="Generate a 9-shade (100-900) HSL palette with saturation boost and <=30° hue rotation.")
    p_p.add_argument("--base", required=True, help="Base 500 color (#hex, rgb, hsl).")
    p_p.add_argument("--name", default="brand", help="Palette token prefix (default: brand).")
    p_p.add_argument("--max-hue-shift", type=float, default=18.0, help="Max hue shift per direction in degrees (<=30, default: 18).")
    p_p.set_defaults(func=cmd_generate_palette)

    p_l = sub.add_parser("lint-css", help="Lint a CSS/SCSS stylesheet for Refactoring UI anti-patterns.")
    p_l.add_argument("file", help="Path to CSS/SCSS file.")
    p_l.add_argument("--strict", action="store_true", help="Exit 1 on warnings as well as errors.")
    p_l.set_defaults(func=cmd_lint_css)

    return parser

def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return args.func(args)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

if __name__ == "__main__":
    raise SystemExit(main())
