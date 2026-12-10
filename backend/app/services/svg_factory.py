"""Deterministic SVG diagram generation for common educational topics.

These diagrams are editable vector objects on the whiteboard. Gemini is used
for command understanding, not for inventing factual geometry or labels.
"""
import math
import re
from html import escape

W, H = 960, 640
INK = "#0f172a"
MUTED = "#475569"
BLUE = "#2563eb"
PURPLE = "#7c3aed"
GREEN = "#059669"
ROSE = "#e11d48"
AMBER = "#d97706"

FORMULAS = {
    "square": "Area = a²  •  Perimeter = 4a",
    "rectangle": "Area = l × w  •  Perimeter = 2(l + w)",
    "circle": "Area = πr²  •  Circumference = 2πr",
    "triangle": "Area = ½ × b × h",
    "trapezium": "Area = ½ × (a + b) × h",
    "cube": "Volume = a³  •  Surface area = 6a²",
    "cylinder": "Volume = πr²h",
    "cone": "Volume = ⅓πr²h",
    "sphere": "Volume = 4/3πr³  •  Surface area = 4πr²",
    "pythagorean theorem": "a² + b² = c²",
    "newton's second law": "F = m × a",
    "speed": "Speed = distance ÷ time",
    "density": "Density = mass ÷ volume",
    "ohm's law": "V = I × R",
    "kinetic energy": "KE = ½mv²",
    "potential energy": "PE = mgh",
}

MARKER_COLORS = {
    INK: "ink",
    MUTED: "muted",
    BLUE: "blue",
    PURPLE: "purple",
    GREEN: "green",
    ROSE: "rose",
    AMBER: "amber",
}


def _marker(color):
    return f"arrow-{MARKER_COLORS.get(color, 'muted')}"


def _text(x, y, value, size=18, fill=INK, weight=600, anchor="start"):
    return (
        f'<text x="{x}" y="{y}" font-family="Arial, Helvetica, sans-serif" '
        f'font-size="{size}" font-weight="{weight}" fill="{fill}" '
        f'text-anchor="{anchor}" paint-order="stroke" stroke="#ffffff" '
        f'stroke-width="1.2" stroke-linejoin="round">{escape(str(value))}</text>'
    )


def _label(x, y, value, size=16, fill=INK, weight=600, anchor="start"):
    """Callout text with a transparent-friendly white halo."""
    return (
        f'<text x="{x}" y="{y}" font-family="Arial, Helvetica, sans-serif" '
        f'font-size="{size}" font-weight="{weight}" fill="{fill}" '
        f'text-anchor="{anchor}" paint-order="stroke" stroke="#ffffff" '
        f'stroke-width="2.2" stroke-linejoin="round">{escape(str(value))}</text>'
    )


def _line(x1, y1, x2, y2, color=MUTED, width=2, dash=""):
    extra = f' stroke-dasharray="{dash}"' if dash else ""
    return (
        f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" '
        f'stroke="{color}" stroke-width="{width}"{extra}/>'
    )


def _callout(px, py, tx, ty, label, color=MUTED, anchor="start", size=16):
    return (
        f'<circle cx="{px}" cy="{py}" r="5" fill="{color}"/>'
        f'<line x1="{px}" y1="{py}" x2="{tx}" y2="{ty}" stroke="{color}" '
        f'stroke-width="2"/>'
        f'{_label(tx, ty - 8, label, size=size, fill=INK, weight=600, anchor=anchor)}'
    )


def _right_angle(x, y, dx, dy, color=INK, size=15):
    """Small square marker for a 90° corner at (x, y)."""
    return (
        f'<path d="M {x + dx * size} {y} L {x + dx * size} {y + dy * size} '
        f'L {x} {y + dy * size}" fill="none" stroke="{color}" '
        f'stroke-width="2" opacity="0.55"/>'
    )


def _dimension_h(x1, x2, y, label, color=INK, text_offset=-10):
    return (
        f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="{color}" '
        f'stroke-width="2" marker-start="url(#{_marker(color)})" '
        f'marker-end="url(#{_marker(color)})"/>'
        f'{_line(x1, y - 7, x1, y + 7, color, 2)}'
        f'{_line(x2, y - 7, x2, y + 7, color, 2)}'
        f'{_text((x1 + x2) / 2, y + text_offset, label, 17, color, 700, "middle")}'
    )


def _dimension_v(x, y1, y2, label, color=INK, text_offset=12):
    return (
        f'<line x1="{x}" y1="{y1}" x2="{x}" y2="{y2}" stroke="{color}" '
        f'stroke-width="2" marker-start="url(#{_marker(color)})" '
        f'marker-end="url(#{_marker(color)})"/>'
        f'{_line(x - 7, y1, x + 7, y1, color, 2)}'
        f'{_line(x - 7, y2, x + 7, y2, color, 2)}'
        f'{_text(x + text_offset, (y1 + y2) / 2 + 6, label, 17, color, 700, "start")}'
    )


def _defs():
    markers = "".join(
        f'<marker id="arrow-{name}" viewBox="0 0 10 10" refX="9" refY="5" '
        f'markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
        f'<path d="M 0 0 L 10 5 L 0 10 z" fill="{color}"/></marker>'
        for color, name in MARKER_COLORS.items()
    )
    return f"<defs>{markers}</defs>"


def _wrap(title, content, box="0 100 960 520"):
    # Transparent overlay-friendly SVG: no paper background, title bar, or
    # footer. Only the diagram, labels, arrows, and annotations are emitted.
    # Each diagram passes a viewBox cropped to its real content bounds so the
    # overlay is filled at small sizes instead of showing wide empty margins.
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" '
        f'role="img" aria-label="{escape(title)}">{_defs()}{content}</svg>'
    )


def _shape_formula(topic):
    return FORMULAS.get(topic.lower(), "")


def _pick_labels(labels, defaults, keyword_groups):
    """Keep a supplied label only when it names the right diagram part.

    Gemini can suggest generic or unrelated labels; positional use of those
    would mislabel the diagram, so each slot only accepts a semantic match.
    """
    picked = list(defaults)
    used = set()
    for index, keywords in enumerate(keyword_groups):
        for label in labels:
            if label in used:
                continue
            lowered = label.lower()
            if any(word in lowered for word in keywords):
                picked[index] = label
                used.add(label)
                break
    return picked


def _measured_label(labels, keywords, fallback, max_length=30):
    for label in labels:
        if not any(word in label.lower() for word in keywords):
            continue
        if len(label) <= max_length and (re.search(r"\d", label) or "=" in label):
            return label
    return fallback


def _square(labels):
    side = _measured_label(labels, ("side", "length", "edge"), "a")
    content = f'''
  <rect x="320" y="170" width="320" height="320" fill="#dbeafe" stroke="{BLUE}" stroke-width="4"/>
  <path d="M 334 170 L 334 184 L 320 184 M 626 170 L 626 184 L 640 184
           M 320 490 L 334 490 L 334 476 M 640 490 L 626 490 L 626 476"
        fill="none" stroke="{INK}" stroke-width="2" opacity="0.5"/>
  {_line(480, 162, 480, 178, BLUE, 2)}
  {_line(480, 482, 480, 498, BLUE, 2)}
  {_line(312, 330, 328, 330, BLUE, 2)}
  {_line(632, 330, 648, 330, BLUE, 2)}
  {_text(480, 156, side, size=20, fill=BLUE, weight=700, anchor="middle")}
  {_text(480, 518, "a", size=20, fill=BLUE, weight=700, anchor="middle")}
  {_text(300, 336, "a", size=20, fill=BLUE, weight=700, anchor="end")}
  {_text(660, 336, "a", size=20, fill=BLUE, weight=700)}
  {_text(480, 548, "Four equal sides (a) • Four right angles (90°)", size=17, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 588, _shape_formula("square"), size=21, fill=PURPLE, weight=700, anchor="middle")}
'''
    return _wrap("Square", content, "272 122 416 486")


def _rectangle(labels):
    length = _measured_label(labels, ("length", "long side"), "l")
    width = _measured_label(labels, ("width", "wide", "short side"), "w")
    content = f'''
  <rect x="280" y="210" width="400" height="250" fill="#dcfce7" stroke="{GREEN}" stroke-width="4"/>
  <path d="M 294 210 L 294 224 L 280 224 M 666 210 L 666 224 L 680 224
           M 280 460 L 294 460 L 294 446 M 680 460 L 666 460 L 666 446"
        fill="none" stroke="{INK}" stroke-width="2" opacity="0.5"/>
  {_dimension_h(280, 680, 182, length, GREEN, -10)}
  {_dimension_v(706, 210, 460, width, GREEN, 12)}
  {_text(480, 520, "Opposite sides are equal • All four angles are 90°", size=17, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 560, _shape_formula("rectangle"), size=21, fill=PURPLE, weight=700, anchor="middle")}
'''
    return _wrap("Rectangle", content, "262 140 486 440")


def _circle(labels):
    radius = _measured_label(labels, ("radius",), "r")
    diameter = _measured_label(labels, ("diameter",), "d")
    content = f'''
  <circle cx="450" cy="300" r="145" fill="#fef3c7" stroke="{AMBER}" stroke-width="4"/>
  <circle cx="450" cy="300" r="5" fill="{INK}"/>
  {_line(450, 300, 595, 300, color=ROSE, width=3)}
  {_text(522, 290, radius, size=18, fill=ROSE, weight=700, anchor="middle")}
  {_text(438, 324, "O", size=15, fill=INK, weight=700, anchor="end")}
  {_dimension_h(305, 595, 478, diameter, BLUE, 24)}
  {_text(480, 542, "Every point on the circle is a distance r from the centre O.", size=16, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 582, _shape_formula("circle"), size=21, fill=PURPLE, weight=700, anchor="middle")}
'''
    return _wrap("Circle", content, "258 138 442 466")


def _triangle(labels):
    base = _measured_label(labels, ("base", "bottom"), "b")
    height = _measured_label(labels, ("height", "altitude"), "h")
    content = f'''
  <polygon points="480,160 250,470 710,470" fill="#ede9fe" stroke="{PURPLE}" stroke-width="4"/>
  {_line(480, 160, 480, 470, color=MUTED, width=2, dash="8 6")}
  {_right_angle(480, 470, 1, -1, MUTED, 14)}
  {_text(495, 318, height, size=18, fill=MUTED, weight=700)}
  {_dimension_h(250, 710, 505, base, PURPLE, 24)}
  {_text(480, 146, "A", size=18, fill=PURPLE, weight=700, anchor="middle")}
  {_text(236, 462, "B", size=18, fill=PURPLE, weight=700, anchor="end")}
  {_text(724, 462, "C", size=18, fill=PURPLE, weight=700)}
  {_text(480, 552, "The dashed height h is perpendicular to base b.", size=16, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 592, _shape_formula("triangle"), size=21, fill=PURPLE, weight=700, anchor="middle")}
'''
    return _wrap("Triangle", content, "205 112 550 500")


def _heart(labels):
    defaults = [
        "Right atrium",
        "Left atrium",
        "Right ventricle",
        "Left ventricle",
        "Aorta",
        "Pulmonary artery",
    ]
    groups = [
        ("right atrium",),
        ("left atrium",),
        ("right ventricle",),
        ("left ventricle",),
        ("aorta",),
        ("pulmonary",),
    ]
    right_atrium, left_atrium, right_ventricle, left_ventricle, aorta, pulmonary = (
        _pick_labels(labels, defaults, groups)
    )
    content = f'''
  <!-- Great vessels (drawn first so the heart body overlaps their roots). -->
  <path d="M 520 320 C 530 262 530 226 551 205 C 573 183 607 186 621 207"
        fill="none" stroke="#be123c" stroke-width="38" stroke-linecap="round"/>
  <path d="M 520 320 C 530 262 530 226 551 205 C 573 183 607 186 621 207"
        fill="none" stroke="#fda4af" stroke-width="29" stroke-linecap="round"/>
  <path d="M 375 292 C 368 250 366 215 368 188"
        fill="none" stroke="#1e40af" stroke-width="26" stroke-linecap="round"/>
  <path d="M 375 292 C 368 250 366 215 368 188"
        fill="none" stroke="#93c5fd" stroke-width="19" stroke-linecap="round"/>
  <path d="M 438 322 C 430 286 430 254 443 234"
        fill="none" stroke="#1d4ed8" stroke-width="30" stroke-linecap="round"/>
  <path d="M 443 234 C 414 214 388 205 360 206 M 443 234 C 470 209 498 202 526 207"
        fill="none" stroke="#1d4ed8" stroke-width="24" stroke-linecap="round"/>
  <path d="M 438 322 C 430 286 430 254 443 234"
        fill="none" stroke="#bfdbfe" stroke-width="22" stroke-linecap="round"/>
  <path d="M 443 234 C 414 214 388 205 360 206 M 443 234 C 470 209 498 202 526 207"
        fill="none" stroke="#bfdbfe" stroke-width="17" stroke-linecap="round"/>

  <!-- Atria sit behind the ventricles; only their upper lobes remain visible. -->
  <ellipse cx="398" cy="276" rx="60" ry="46" transform="rotate(-12 398 276)"
           fill="#fecdd3" stroke="#be123c" stroke-width="3"/>
  <ellipse cx="552" cy="266" rx="64" ry="44" transform="rotate(10 552 266)"
           fill="#fecdd3" stroke="#be123c" stroke-width="3"/>

  <!-- Ventricular mass. The apex points to the patient's left (viewer right). -->
  <path d="M 350 305 C 322 340 324 388 350 426 C 378 470 430 510 492 540
           C 514 552 538 552 552 532 C 592 502 628 460 646 414
           C 660 376 656 330 640 304 C 624 278 596 272 568 278
           C 532 286 502 306 470 306 C 436 306 402 290 376 294 Z"
        fill="#ffe4e6" stroke="#be123c" stroke-width="4" stroke-linejoin="round"/>

  <!-- Interventricular sulcus and coronary vessels. -->
  <path d="M 455 312 C 470 372 500 452 540 522" fill="none"
        stroke="#9f1239" stroke-width="3" opacity="0.6"/>
  <path d="M 374 316 C 448 342 540 342 626 314" fill="none"
        stroke="#f59e0b" stroke-width="3" opacity="0.7"/>
  <path d="M 474 340 C 484 386 508 438 530 486" fill="none"
        stroke="#f59e0b" stroke-width="2.2" opacity="0.6"/>

  {_callout(396, 270, 255, 232, right_atrium, color=ROSE, anchor="end")}
  {_callout(554, 262, 705, 228, left_atrium, color=BLUE)}
  {_callout(420, 400, 255, 400, right_ventricle, color=ROSE, anchor="end")}
  {_callout(576, 400, 715, 408, left_ventricle, color=BLUE)}
  {_callout(594, 194, 705, 162, aorta, color=AMBER)}
  {_callout(430, 220, 250, 168, pulmonary, color=GREEN, anchor="end")}
  {_text(480, 578, "Anterior view (simplified) • Four chambers • Valves prevent backflow", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Human heart (anterior schematic)", content, "100 122 732 477")


def _brain(labels):
    defaults = [
        "Frontal lobe",
        "Parietal lobe",
        "Temporal lobe",
        "Occipital lobe",
        "Cerebellum",
        "Brainstem",
    ]
    groups = [
        ("frontal",),
        ("parietal",),
        ("temporal",),
        ("occipital",),
        ("cerebell",),
        ("brainstem", "brain stem", "medulla", "pons"),
    ]
    frontal, parietal, temporal, occipital, cerebellum, brainstem = _pick_labels(
        labels, defaults, groups
    )
    content = f'''
  <path d="M 306 306 C 292 246 330 194 390 176 C 430 164 466 176 500 162
           C 562 142 636 166 674 218 C 702 256 708 310 690 350
           C 678 378 658 398 634 410 C 612 438 578 450 548 440
           C 526 468 484 474 456 454 C 432 474 396 470 378 446
           C 344 442 318 416 310 386 C 302 360 298 330 306 306 Z"
        fill="#fce7f3" stroke="#be185d" stroke-width="4" stroke-linejoin="round"/>
  <path d="M 338 392 C 396 374 448 388 492 370 C 514 362 530 354 544 346"
        fill="none" stroke="#be185d" stroke-width="2.6" opacity="0.55"
        stroke-linecap="round"/>
  <path d="M 340 288 C 380 270 420 290 456 272 M 350 330 C 394 312 430 334 466 314
           M 480 218 C 512 196 552 212 584 196 M 500 258 C 540 236 580 252 616 236
           M 470 372 C 508 354 548 370 582 356 M 604 292 C 640 276 664 292 682 284
           M 382 422 C 414 410 446 426 476 414 M 410 404 C 442 392 472 408 500 396"
        fill="none" stroke="#db2777" stroke-width="2.4" opacity="0.45"
        stroke-linecap="round"/>
  <ellipse cx="622" cy="458" rx="76" ry="48" fill="#fbcfe8" stroke="#be185d" stroke-width="3"/>
  <path d="M 558 452 C 586 442 618 464 650 450 M 562 474 C 592 462 626 486 658 470"
        fill="none" stroke="#be185d" stroke-width="2" opacity="0.5"/>
  <path d="M 492 472 C 490 498 488 524 495 548 L 523 548 C 518 520 518 494 521 470 Z"
        fill="#f9a8d4" stroke="#be185d" stroke-width="3"/>
  {_callout(360, 266, 195, 236, frontal, color=ROSE, anchor="end")}
  {_callout(540, 200, 702, 180, parietal, color=BLUE)}
  {_callout(392, 430, 195, 452, temporal, color=GREEN, anchor="end")}
  {_callout(660, 336, 746, 340, occipital, color=AMBER)}
  {_callout(622, 458, 736, 520, cerebellum, color=PURPLE)}
  {_callout(506, 528, 550, 584, brainstem, color=MUTED)}
  {_text(145, 580, "Lateral view (simplified)", size=15, fill=MUTED, weight=500)}
'''
    return _wrap("Human brain (lateral schematic)", content, "69 137 800 465")


def _photosynthesis(labels):
    defaults = ["Sunlight", "Carbon dioxide", "Water", "Glucose", "Oxygen"]
    groups = [
        ("sun", "light"),
        ("carbon", "co2", "co₂"),
        ("water", "h2o", "h₂o"),
        ("glucose", "sugar"),
        ("oxygen", "o2", "o₂"),
    ]
    sunlight, carbon_dioxide, water, glucose, oxygen = _pick_labels(
        labels, defaults, groups
    )
    content = f'''
  <circle cx="175" cy="205" r="62" fill="#fde68a" stroke="{AMBER}" stroke-width="4"/>
  {_text(175, 200, "☀", size=44, fill=AMBER, weight=700, anchor="middle")}
  {_text(175, 245, sunlight, size=16, fill=AMBER, weight=700, anchor="middle")}
  <rect x="360" y="285" width="240" height="120" rx="18" fill="#dcfce7" stroke="{GREEN}" stroke-width="4"/>
  {_text(480, 330, "Leaf / chloroplast", size=22, fill=INK, weight=700, anchor="middle")}
  {_text(480, 364, "6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂", size=16, fill=MUTED, weight=600, anchor="middle")}
  <path d="M 238 245 C 300 265 335 292 358 315" fill="none" stroke="{AMBER}" stroke-width="4" marker-end="url(#arrow-amber)"/>
  <path d="M 258 308 C 300 316 330 324 356 330" fill="none" stroke="{BLUE}" stroke-width="4" marker-end="url(#arrow-blue)"/>
  <path d="M 262 344 C 302 346 330 350 356 350" fill="none" stroke="{BLUE}" stroke-width="4" marker-end="url(#arrow-blue)"/>
  {_text(120, 306, carbon_dioxide, size=16, fill=BLUE, weight=700)}
  {_text(132, 342, water, size=16, fill=BLUE, weight=700)}
  <path d="M 600 322 C 678 314 728 304 796 288" fill="none" stroke="{GREEN}" stroke-width="4" marker-end="url(#arrow-green)"/>
  <path d="M 600 356 C 678 380 728 406 796 428" fill="none" stroke="{ROSE}" stroke-width="4" marker-end="url(#arrow-rose)"/>
  {_text(694, 300, glucose, size=16, fill=GREEN, weight=700)}
  {_text(700, 452, oxygen, size=16, fill=ROSE, weight=700)}
  {_text(480, 575, "Plants use light energy to convert carbon dioxide and water into glucose and oxygen.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Photosynthesis", content, "99 129 711 463")


def _water_cycle(labels):
    defaults = ["Evaporation", "Condensation", "Precipitation", "Collection"]
    groups = [
        ("evapor",),
        ("condens",),
        ("precipit", "rain", "snow", "hail"),
        ("collect", "accumul", "groundwater", "runoff"),
    ]
    evaporation, condensation, precipitation, collection = _pick_labels(
        labels, defaults, groups
    )
    content = f'''
  <circle cx="795" cy="190" r="52" fill="#fde68a" stroke="{AMBER}" stroke-width="4"/>
  {_text(795, 183, "☀", size=38, fill=AMBER, weight=700, anchor="middle")}
  <path d="M 250 300 C 250 255 300 235 340 250 C 360 210 425 210 445 250
           C 490 240 520 275 505 305 C 475 325 420 330 380 326
           C 340 332 285 322 250 300 Z"
        fill="#e2e8f0" stroke="#64748b" stroke-width="3"/>
  {_text(380, 280, condensation, size=16, fill=INK, weight=700, anchor="middle")}
  <path d="M 285 505 C 255 452 258 382 312 316" fill="none"
        stroke="{BLUE}" stroke-width="4" marker-end="url(#arrow-blue)"/>
  {_text(150, 398, evaporation, size=16, fill=BLUE, weight=700)}
  <path d="M 470 312 C 505 352 540 392 578 428" fill="none"
        stroke="#0284c7" stroke-width="4" marker-end="url(#arrow-blue)"/>
  <path d="M 520 305 C 570 340 620 382 664 420" fill="none"
        stroke="#0284c7" stroke-width="4" marker-end="url(#arrow-blue)"/>
  {_text(612, 438, precipitation, size=16, fill="#0369a1", weight=700)}
  <path d="M 145 512 C 260 476 390 474 500 502 C 620 534 745 526 825 490"
        fill="none" stroke="#0284c7" stroke-width="18" stroke-linecap="round" opacity="0.55"/>
  {_text(485, 552, collection, size=17, fill="#0369a1", weight=700, anchor="middle")}
  {_text(480, 590, "Water evaporates, condenses into clouds, falls as precipitation, and collects.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Water cycle", content, "131 124 730 483")


def _solar_system(labels):
    defaults = ["Sun", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn"]
    groups = [
        ("sun",),
        ("mercury",),
        ("venus",),
        ("earth",),
        ("mars",),
        ("jupiter",),
        ("saturn",),
    ]
    sun, mercury, venus, earth, mars, jupiter, saturn = _pick_labels(
        labels, defaults, groups
    )
    # Six concentric orbits, all fully inside the viewBox. Each planet sits
    # exactly on its own ellipse; the order from the Sun is astronomically
    # correct. Sizes and spacing are schematic.
    cx, cy = 480, 330
    orbits = [
        (120, 84),
        (160, 112),
        (200, 140),
        (240, 168),
        (290, 205),
        (340, 240),
    ]
    rings = "".join(
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" '
        f'stroke="#cbd5e1" stroke-width="2" stroke-dasharray="7 7"/>'
        for rx, ry in orbits
    )
    content = f'''
  {rings}
  <circle cx="{cx}" cy="{cy}" r="56" fill="#fbbf24" stroke="#d97706" stroke-width="4"/>
  {_text(cx, cy + 8, sun, size=18, fill=INK, weight=700, anchor="middle")}
  <circle cx="367" cy="301" r="9" fill="#94a3b8"/>
  <circle cx="583" cy="244" r="13" fill="#f59e0b"/>
  <circle cx="661" cy="389" r="14" fill="#3b82f6"/>
  <circle cx="360" cy="475" r="11" fill="#ef4444"/>
  <circle cx="314" cy="162" r="24" fill="#f97316"/>
  <ellipse cx="800" cy="248" rx="34" ry="10" fill="#eab308" opacity="0.8"
           transform="rotate(-18 800 248)"/>
  <circle cx="800" cy="248" r="19" fill="#fde68a" stroke="#d97706" stroke-width="2"/>
  {_callout(367, 301, 310, 285, mercury, color=MUTED, anchor="end")}
  {_callout(583, 244, 620, 192, venus, color=AMBER)}
  {_callout(661, 389, 704, 432, earth, color=BLUE)}
  {_callout(360, 475, 320, 528, mars, color=ROSE, anchor="end")}
  {_callout(314, 162, 250, 120, jupiter, color=AMBER, anchor="end")}
  {_callout(800, 248, 836, 300, saturn, color=AMBER)}
  {_text(480, 608, "Schematic: each planet is shown on its own orbit; sizes and distances are not to scale.", size=14, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Solar system", content, "122 72 783 557")


def _plant_cell(labels):
    defaults = ["Cell wall", "Nucleus", "Chloroplast", "Vacuole", "Mitochondria"]
    groups = [
        ("wall", "membrane"),
        ("nucleus", "nuclear"),
        ("chloroplast", "chlorophyll"),
        ("vacuole",),
        ("mitochond",),
    ]
    cell_wall, nucleus, chloroplast, vacuole, mitochondria = _pick_labels(
        labels, defaults, groups
    )
    content = f'''
  <rect x="225" y="165" width="510" height="370" rx="36" fill="#dcfce7" stroke="#15803d" stroke-width="6"/>
  <rect x="245" y="185" width="470" height="330" rx="28" fill="#f0fdf4" stroke="#86efac" stroke-width="3"/>
  <circle cx="405" cy="330" r="65" fill="#c7d2fe" stroke="#4f46e5" stroke-width="4"/>
  <circle cx="405" cy="330" r="24" fill="#4f46e5" opacity="0.65"/>
  <ellipse cx="595" cy="285" rx="78" ry="42" fill="#bae6fd" stroke="#0284c7" stroke-width="3"/>
  <ellipse cx="560" cy="430" rx="34" ry="18" fill="#86efac" stroke="#15803d" stroke-width="3" transform="rotate(-25 560 430)"/>
  <ellipse cx="650" cy="430" rx="34" ry="18" fill="#86efac" stroke="#15803d" stroke-width="3" transform="rotate(20 650 430)"/>
  <ellipse cx="320" cy="455" rx="30" ry="16" fill="#fca5a5" stroke="#b91c1c" stroke-width="3" transform="rotate(-15 320 455)"/>
  {_callout(405, 330, 175, 245, nucleus, color="#4f46e5", anchor="end")}
  {_callout(595, 285, 770, 250, vacuole, color="#0284c7")}
  {_callout(560, 430, 745, 445, chloroplast, color=GREEN)}
  {_callout(320, 455, 175, 490, mitochondria, color=ROSE, anchor="end")}
  {_text(480, 135, cell_wall, size=17, fill=GREEN, weight=700, anchor="middle")}
  {_text(480, 570, "Plant cells contain a cell wall, chloroplasts, a large vacuole, and a nucleus.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Plant cell", content, "61 106 788 481")


def _atom(labels):
    defaults = ["Proton", "Neutron", "Electron", "Nucleus"]
    groups = [("proton",), ("neutron",), ("electron",), ("nucleus", "nuclear")]
    proton, neutron, electron, nucleus = _pick_labels(labels, defaults, groups)
    content = f'''
  <ellipse cx="470" cy="330" rx="230" ry="105" fill="none" stroke="{BLUE}" stroke-width="3" transform="rotate(25 470 330)"/>
  <ellipse cx="470" cy="330" rx="230" ry="105" fill="none" stroke="{PURPLE}" stroke-width="3" transform="rotate(-35 470 330)"/>
  <ellipse cx="470" cy="330" rx="230" ry="105" fill="none" stroke="{GREEN}" stroke-width="3" transform="rotate(85 470 330)"/>
  <circle cx="455" cy="318" r="20" fill="#fecdd3" stroke="{ROSE}" stroke-width="3"/>
  <circle cx="496" cy="308" r="20" fill="#e2e8f0" stroke="{MUTED}" stroke-width="3"/>
  <circle cx="470" cy="348" r="20" fill="#fecdd3" stroke="{ROSE}" stroke-width="3"/>
  <circle cx="508" cy="338" r="20" fill="#e2e8f0" stroke="{MUTED}" stroke-width="3"/>
  <circle cx="680" cy="270" r="12" fill="{BLUE}"/>
  <circle cx="292" cy="382" r="12" fill="{PURPLE}"/>
  <circle cx="470" cy="436" r="12" fill="{GREEN}"/>
  {_callout(455, 318, 250, 232, proton, color=ROSE, anchor="end")}
  {_callout(496, 308, 612, 222, neutron, color=MUTED)}
  {_callout(680, 270, 700, 248, electron, color=BLUE)}
  {_callout(470, 348, 470, 505, nucleus, color=PURPLE, anchor="middle")}
  {_text(480, 568, "Protons and neutrons form the nucleus; electrons occupy energy levels around it.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Atom", content, "184 78 594 507")


def _format_number(value):
    if abs(value - round(value)) < 0.005:
        return str(int(round(value)))
    return f"{value:.2f}".rstrip("0").rstrip(".")


def _parse_graph(topic, labels):
    source = f"{topic} {' '.join(labels)}"
    normalized = (
        source.replace("²", "^2")
        .replace("³", "^3")
        .replace("×", "*")
        .replace("−", "-")
        .replace("÷", "/")
    )
    match = re.search(r"y\s*=\s*([0-9xX\.\*\+\-\/\(\)\s\^]+)", normalized)
    raw = match.group(1).strip().rstrip(".,;") if match else "x^2"
    if not raw:
        raw = "x^2"
    expression = raw.replace("^", "**")
    expression = re.sub(r"(?<=[0-9x)])\s*(?=[x(])", "*", expression)
    pretty = raw.replace("^2", "²").replace("^3", "³").replace("*", "")
    return expression, f"y = {pretty.strip()}"


def _sample_graph(expression):
    samples = []
    for index in range(121):
        x = 4.0 * index / 120
        try:
            y = eval(expression, {"__builtins__": {}}, {"x": x})
        except Exception:
            return None
        if not isinstance(y, (int, float)) or not math.isfinite(y):
            return None
        samples.append((x, float(y)))
    return samples


def _nice_step(span, target=5):
    raw = max(span / max(target, 1), 0.0001)
    magnitude = 10 ** math.floor(math.log10(raw))
    for factor in (1, 2, 2.5, 5, 10):
        if factor * magnitude >= raw:
            return factor * magnitude
    return 10 * magnitude


def _graph(topic, labels):
    expression, display = _parse_graph(topic, labels)
    samples = _sample_graph(expression) or _sample_graph("x**2")
    if not samples:
        samples = [(i / 30, (i / 30) ** 2) for i in range(31)]
        display = "y = x²"
    x_max = 4.0
    y_min = min(0.0, min(y for _, y in samples))
    y_max = max(0.0, max(y for _, y in samples))
    if abs(y_max - y_min) < 0.0001:
        y_max = y_min + 1
    left, right, top, bottom = 180, 840, 150, 520
    sx = (right - left) / x_max
    sy = (bottom - top) / (y_max - y_min)
    axis_y = bottom + y_min * sy
    axis_x = left

    def point(x, y):
        return left + x * sx, bottom - (y - y_min) * sy

    grids = []
    for tick in range(1, int(x_max) + 1):
        px, _ = point(tick, y_min)
        grids.append(_line(px, top, px, bottom, "#e2e8f0", 1))
        grids.append(_text(px, axis_y + 22, str(tick), 13, MUTED, 500, "middle"))
    step = _nice_step(y_max - y_min)
    tick = math.ceil(y_min / step) * step
    while tick <= y_max + 0.0001:
        _, py = point(0, tick)
        grids.append(_line(left, py, right, py, "#e2e8f0", 1))
        grids.append(_text(left - 10, py + 5, _format_number(tick), 13, MUTED, 500, "end"))
        tick += step

    path = [
        f"{point(x, y)[0]:.1f},{point(x, y)[1]:.1f}" for x, y in samples
    ]
    example = next((sample for sample in samples if abs(sample[0] - 2) < 0.001), None)
    example_markup = ""
    if example and y_min <= example[1] <= y_max:
        px, py = point(*example)
        example_markup = (
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="6" fill="{ROSE}"/>'
            f'{_label(px + 12, py - 12, f"({_format_number(example[0])}, {_format_number(example[1])})", size=14, fill=ROSE, weight=700)}'
        )

    content = f'''
  {''.join(grids)}
  {_line(164, axis_y, 856, axis_y, color=INK, width=3)}
  {_line(axis_x, 134, axis_x, 536, color=INK, width=3)}
  <polyline points="{' '.join(path)}" fill="none" stroke="{PURPLE}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
  {example_markup}
  {_text(862, axis_y - 10, "x", size=20, fill=INK, weight=700, anchor="start")}
  {_text(axis_x - 14, 148, "y", size=20, fill=INK, weight=700, anchor="end")}
  {_text(844, 134, display, size=24, fill=PURPLE, weight=700, anchor="end")}
  {_text(480, 580, "The curve is plotted from the equation; the marked point satisfies it exactly.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap(f"Graph of {display}", content, "140 98 748 500")


def _multiline_text(cx, cy, value, size=16, fill=INK, weight=600, max_chars=30):
    words = str(value).split()
    lines = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if len(candidate) > max_chars and current:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    lines = lines[:3] or [str(value)]
    start = cy - (len(lines) - 1) * size * 0.6
    return "".join(
        _text(cx, start + index * size * 1.25, line, size, fill, weight, "middle")
        for index, line in enumerate(lines)
    )


def _flowchart(labels):
    steps = [label for label in labels if label.strip()][:5]
    if not steps:
        steps = ["Start", "Process", "Decision", "End"]
    top = 132
    width = 300
    height = 64
    gap = 34
    left = (W - width) / 2
    cx = W / 2
    blocks = []
    arrows = []
    for index, step in enumerate(steps):
        y = top + index * (height + gap)
        cy = y + height / 2
        lowered = step.lower().strip()
        decision = index < len(steps) - 1 and (
            step.rstrip().endswith("?")
            or lowered.startswith(("decision", "check", "verify", "is ", "does ", "can ", "has "))
        )
        if decision:
            half = width / 2
            blocks.append(
                f'<polygon points="{cx},{y} {cx + half},{cy} {cx},{y + height} '
                f'{cx - half},{cy}" fill="#fffbeb" stroke="{AMBER}" stroke-width="3"/>'
                f'{_multiline_text(cx, cy + 6, step, 16, INK, 700, 22)}'
            )
        else:
            terminal = index == 0 and ("start" in lowered or "begin" in lowered)
            terminal = terminal or (
                index == len(steps) - 1
                and any(word in lowered for word in ("end", "finish", "result", "output"))
            )
            color = BLUE if index % 2 == 0 else PURPLE
            fill = "#eff6ff" if index % 2 == 0 else "#f5f3ff"
            radius = 32 if terminal else 14
            blocks.append(
                f'<rect x="{left}" y="{y}" width="{width}" height="{height}" '
                f'rx="{radius}" fill="{fill}" stroke="{color}" stroke-width="3"/>'
                f'{_multiline_text(cx, cy + 6, step, 17, INK, 700, 30)}'
            )
        if index < len(steps) - 1:
            next_top = top + (index + 1) * (height + gap)
            start_y = y + height
            arrows.append(
                f'<line x1="{cx}" y1="{start_y}" x2="{cx}" y2="{next_top - 4}" '
                f'stroke="{MUTED}" stroke-width="3" marker-end="url(#arrow-muted)"/>'
            )
            if decision:
                arrows.append(
                    _text(cx + 12, start_y + gap / 2 + 4, "Yes", 14, GREEN, 700)
                )
                if index > 0:
                    prev_cy = top + (index - 1) * (height + gap) + height / 2
                    loop_x = cx + width / 2 + 90
                    arrows.append(
                        f'<path d="M {cx + width / 2} {cy} L {loop_x} {cy} '
                        f'L {loop_x} {prev_cy} L {cx + width / 2 + 3} {prev_cy}" '
                        f'fill="none" stroke="{AMBER}" stroke-width="2.5" '
                        f'marker-end="url(#arrow-amber)"/>'
                        f'{_label(cx + width / 2 + 16, cy - 10, "No", 14, AMBER, 700)}'
                    )
    bottom = top + len(steps) * height + (len(steps) - 1) * gap
    note = ""
    if bottom < 570:
        note = _text(
            480,
            bottom + 42,
            "Follow the arrows from top to bottom.",
            15,
            MUTED,
            500,
            "middle",
        )
    return _wrap("Flowchart", "".join(blocks) + "".join(arrows) + note, "316 118 418 484")


def _comparison(topic, labels):
    parts = []
    value = topic.lower()
    if " vs " in value:
        parts = topic.split(" vs ")
    elif "difference between" in value:
        cleaned = value.replace("difference between", "", 1)
        if " and " in cleaned:
            parts = cleaned.split(" and ", 1)
        else:
            parts = cleaned.split(" vs ", 1)
    elif " and " in value:
        parts = [piece.strip() for piece in topic.split(" and ", 1)]
    if len(parts) < 2:
        parts = [topic or "Concept A", "Concept B"]
    left = parts[0].strip().title()
    right = parts[1].strip().title()
    half = max(1, len(labels) // 2)
    left_labels = labels[:half] or ["Key feature", "Example", "Use case"]
    right_labels = labels[half:] or ["Key feature", "Example", "Use case"]

    def panel(x, title, items, color, fill):
        rows = "".join(
            f'<circle cx="{x + 34}" cy="{310 + index * 52}" r="6" fill="{color}"/>'
            f'{_text(x + 54, 316 + index * 52, item, size=17, fill=INK, weight=500)}'
            for index, item in enumerate(items[:4])
        )
        return f'''
  <rect x="{x}" y="170" width="360" height="330" rx="18" fill="{fill}" stroke="{color}" stroke-width="3"/>
  {_text(x + 180, 220, title, size=25, fill=color, weight=700, anchor="middle")}
  {rows}
'''
    content = (
        panel(110, left, left_labels, BLUE, "#eff6ff")
        + panel(490, right, right_labels, PURPLE, "#f5f3ff")
        + _text(480, 555, "Compare the key similarities and differences, then discuss when each concept applies.", size=15, fill=MUTED, weight=500, anchor="middle")
    )
    return _wrap(f"Compare: {left} vs {right}", content, "96 156 768 416")


def _formula_card(topic, labels):
    formula = FORMULAS.get(topic.lower(), "")
    if not formula:
        return _default(topic, labels)
    content = f'''
  <rect x="180" y="190" width="600" height="250" rx="24" fill="#f5f3ff" stroke="{PURPLE}" stroke-width="4"/>
  {_text(480, 285, topic.title(), size=30, fill=INK, weight=700, anchor="middle")}
  {_text(480, 365, formula, size=30, fill=PURPLE, weight=700, anchor="middle")}
  {_text(480, 490, "Use the labels below to connect the formula to each part of the diagram.", size=16, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 530, " • ".join(labels[:4]) if labels else "Add labels to identify each variable.", size=17, fill=INK, weight=600, anchor="middle")}
'''
    return _wrap(f"Formula: {topic.title()}", content, "166 176 628 372")


def _default(topic, labels):
    chips = labels[:5]
    chip_markup = "".join(
        f'<rect x="{250 + (index % 2) * 260}" y="{330 + (index // 2) * 64}" width="220" height="42" rx="21" fill="#eef2ff" stroke="#c7d2fe" stroke-width="2"/>'
        f'{_text(360 + (index % 2) * 260, 357 + (index // 2) * 64, chip, size=15, fill="#3730a3", weight=600, anchor="middle")}'
        for index, chip in enumerate(chips)
    )
    content = f'''
  <circle cx="480" cy="250" r="48" fill="#fef3c7" stroke="{AMBER}" stroke-width="3"/>
  {_text(480, 264, "✦", size=38, fill=AMBER, weight=700, anchor="middle")}
  {_text(480, 315, topic.title() or "Teaching visual", size=28, fill=INK, weight=700, anchor="middle")}
  {chip_markup}
  {_text(480, 585, "Ask the assistant for a specific diagram type to get an accurate, labelled visual.", size=14, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap(topic.title() or "Teaching visual", content, "221 188 523 414")


def build_svg(
    topic: str,
    labels: list[str] | None = None,
    visual_type: str = "",
    intent: str = "",
) -> dict:
    topic = (topic or "concept").strip()
    labels = [str(label).strip() for label in (labels or []) if str(label).strip()]
    lowered = topic.lower()
    visual_type = (visual_type or "").upper()
    intent = (intent or "").upper()

    if intent == "COMPARE_CONCEPTS" or " vs " in lowered or lowered.startswith("compare"):
        svg = _comparison(topic, labels)
        kind = "comparison"
    elif "square" in lowered:
        svg = _square(labels)
        kind = "square"
    elif "rectangle" in lowered:
        svg = _rectangle(labels)
        kind = "rectangle"
    elif "circle" in lowered:
        svg = _circle(labels)
        kind = "circle"
    elif "triangle" in lowered:
        svg = _triangle(labels)
        kind = "triangle"
    elif "heart" in lowered:
        svg = _heart(labels)
        kind = "heart"
    elif "brain" in lowered:
        svg = _brain(labels)
        kind = "brain"
    elif "photosynthesis" in lowered:
        svg = _photosynthesis(labels)
        kind = "photosynthesis"
    elif "water cycle" in lowered:
        svg = _water_cycle(labels)
        kind = "water_cycle"
    elif "solar system" in lowered:
        svg = _solar_system(labels)
        kind = "solar_system"
    elif "plant cell" in lowered:
        svg = _plant_cell(labels)
        kind = "plant_cell"
    elif "atom" in lowered:
        svg = _atom(labels)
        kind = "atom"
    elif any(word in lowered for word in ("flowchart", "flow chart", "process diagram")):
        svg = _flowchart(labels)
        kind = "flowchart"
    elif "graph" in lowered or "plot" in lowered or "parabola" in lowered:
        svg = _graph(topic, labels)
        kind = "graph"
    elif intent == "SHOW_FORMULA" and lowered in FORMULAS:
        svg = _formula_card(topic, labels)
        kind = "formula"
    else:
        svg = _default(topic, labels)
        kind = "concept"

    return {
        "topic": topic,
        "kind": kind,
        "labels": labels,
        "formula": FORMULAS.get(lowered, ""),
        "visual_type": visual_type or "ILLUSTRATION",
        "svg": svg,
    }
