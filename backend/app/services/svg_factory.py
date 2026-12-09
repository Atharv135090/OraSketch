"""Deterministic SVG diagram generation for common educational topics.

These diagrams are editable vector objects on the whiteboard. Gemini is used
for command understanding, not for inventing factual geometry.
"""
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
    "square": "Area = a²     Perimeter = 4a",
    "rectangle": "Area = l × w     Perimeter = 2(l + w)",
    "circle": "Area = πr²     Circumference = 2πr",
    "triangle": "Area = ½ × b × h",
    "trapezium": "Area = ½ × (a + b) × h",
    "cube": "Volume = a³     Surface area = 6a²",
    "cylinder": "Volume = πr²h",
    "cone": "Volume = ⅓πr²h",
    "sphere": "Volume = 4/3πr³     Surface area = 4πr²",
    "pythagorean theorem": "a² + b² = c²",
    "newton's second law": "F = m × a",
    "speed": "Speed = distance ÷ time",
    "density": "Density = mass ÷ volume",
    "ohm's law": "V = I × R",
    "kinetic energy": "KE = ½mv²",
    "potential energy": "PE = mgh",
}


def _text(x, y, value, size=18, fill=INK, weight=600, anchor="start"):
    return (
        f'<text x="{x}" y="{y}" font-family="Arial, Helvetica, sans-serif" '
        f'font-size="{size}" font-weight="{weight}" fill="{fill}" '
        f'text-anchor="{anchor}">{escape(str(value))}</text>'
    )


def _line(x1, y1, x2, y2, color=MUTED, width=2, dash=""):
    extra = f' stroke-dasharray="{dash}"' if dash else ""
    return (
        f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" '
        f'stroke="{color}" stroke-width="{width}"{extra}/>'
    )


def _callout(px, py, tx, ty, label, color=MUTED):
    return (
        f'<circle cx="{px}" cy="{py}" r="5" fill="{color}"/>'
        f'<line x1="{px}" y1="{py}" x2="{tx}" y2="{ty}" stroke="{color}" '
        f'stroke-width="2"/>'
        f'{_text(tx, ty - 8, label, size=16, fill=INK, weight=600)}'
    )


def _wrap(title, content, subtitle="OraSketch generated educational visual"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="{escape(title)}">
  <rect width="{W}" height="{H}" rx="22" fill="#f8fafc"/>
  {_text(48, 60, title, size=32, fill=INK, weight=700)}
  {_text(48, 92, subtitle, size=16, fill=MUTED, weight=400)}
  {_line(48, 114, 912, 114, color="#cbd5e1", width=2)}
  {content}
  {_text(48, 610, "OraSketch • editable SVG diagram", size=13, fill="#94a3b8", weight=400)}
</svg>'''


def _shape_formula(topic):
    return FORMULAS.get(topic.lower(), "")


def _square(labels):
    labels = labels or ["Side A", "Side B", "Side C", "Side D"]
    content = f'''
  <rect x="330" y="180" width="300" height="300" rx="8" fill="#dbeafe" stroke="{BLUE}" stroke-width="4"/>
  {_callout(480, 180, 660, 160, labels[0] if len(labels) > 0 else "Side A")}
  {_callout(630, 330, 700, 350, labels[1] if len(labels) > 1 else "Side B")}
  {_callout(480, 480, 660, 520, labels[2] if len(labels) > 2 else "Side C")}
  {_callout(330, 330, 210, 350, labels[3] if len(labels) > 3 else "Side D", color=BLUE)}
  {_text(480, 535, "All four sides are equal • All angles are 90°", size=18, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 575, _shape_formula("square"), size=21, fill=PURPLE, weight=700, anchor="middle")}
'''
    return _wrap("Square", content)


def _rectangle(labels):
    labels = labels or ["Length", "Width"]
    content = f'''
  <rect x="270" y="215" width="420" height="240" rx="8" fill="#dcfce7" stroke="{GREEN}" stroke-width="4"/>
  {_callout(480, 215, 480, 175, labels[0] if labels else "Length", color=GREEN)}
  {_callout(690, 335, 760, 360, labels[1] if len(labels) > 1 else "Width", color=GREEN)}
  {_text(480, 515, "Opposite sides are equal • All angles are 90°", size=18, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 560, _shape_formula("rectangle"), size=21, fill=PURPLE, weight=700, anchor="middle")}
'''
    return _wrap("Rectangle", content)


def _circle(labels):
    labels = labels or ["Radius", "Diameter"]
    content = f'''
  <circle cx="430" cy="330" r="155" fill="#fef3c7" stroke="{AMBER}" stroke-width="4"/>
  <circle cx="430" cy="330" r="5" fill="{INK}"/>
  {_line(430, 330, 585, 330, color=ROSE, width=3)}
  {_text(500, 318, labels[0] if labels else "Radius", size=17, fill=ROSE, weight=700, anchor="middle")}
  {_line(275, 330, 585, 330, color=BLUE, width=2, dash="8 6")}
  {_text(430, 575, _shape_formula("circle"), size=21, fill=PURPLE, weight=700, anchor="middle")}
  {_text(700, 235, labels[1] if len(labels) > 1 else "Diameter", size=17, fill=BLUE, weight=700)}
  {_text(700, 270, "d = 2r", size=20, fill=INK, weight=600)}
  {_text(430, 330, "center", size=14, fill=INK, weight=600, anchor="middle")}
'''
    return _wrap("Circle", content)


def _triangle(labels):
    labels = labels or ["Vertex A", "Vertex B", "Vertex C"]
    content = f'''
  <polygon points="480,155 245,470 715,470" fill="#ede9fe" stroke="{PURPLE}" stroke-width="4"/>
  {_callout(480, 155, 610, 150, labels[0] if labels else "Vertex A", color=PURPLE)}
  {_callout(245, 470, 145, 510, labels[1] if len(labels) > 1 else "Vertex B", color=PURPLE)}
  {_callout(715, 470, 790, 510, labels[2] if len(labels) > 2 else "Vertex C", color=PURPLE)}
  {_line(480, 155, 480, 470, color=MUTED, width=2, dash="8 6")}
  {_text(495, 330, "height", size=15, fill=MUTED, weight=600)}
  {_text(480, 570, _shape_formula("triangle"), size=21, fill=PURPLE, weight=700, anchor="middle")}
'''
    return _wrap("Triangle", content)


def _heart(labels):
    labels = labels or [
        "Right atrium",
        "Left atrium",
        "Right ventricle",
        "Left ventricle",
        "Aorta",
        "Pulmonary artery",
    ]
    content = f'''
  <path d="M480 545 C255 395 235 235 370 195 C435 176 475 225 480 255 C485 225 525 176 590 195 C725 235 705 395 480 545 Z"
        fill="#ffe4e6" stroke="{ROSE}" stroke-width="5"/>
  <path d="M480 255 C465 300 465 390 480 455" fill="none" stroke="{ROSE}" stroke-width="3" opacity="0.6"/>
  <path d="M385 300 C430 285 530 285 575 300" fill="none" stroke="{ROSE}" stroke-width="2" opacity="0.5"/>
  {_callout(555, 275, 690, 255, labels[0] if len(labels) > 0 else "Right atrium")}
  {_callout(405, 275, 270, 255, labels[1] if len(labels) > 1 else "Left atrium", color=BLUE)}
  {_callout(555, 395, 700, 410, labels[2] if len(labels) > 2 else "Right ventricle")}
  {_callout(405, 395, 255, 410, labels[3] if len(labels) > 3 else "Left ventricle", color=BLUE)}
  {_callout(545, 225, 710, 180, labels[4] if len(labels) > 4 else "Aorta", color=AMBER)}
  {_callout(405, 225, 245, 180, labels[5] if len(labels) > 5 else "Pulmonary artery", color=GREEN)}
  {_text(480, 590, "Four chambers • Double circulation • Valves keep blood flowing one way", size=16, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Human heart", content)


def _brain(labels):
    labels = labels or [
        "Frontal lobe",
        "Parietal lobe",
        "Temporal lobe",
        "Occipital lobe",
        "Cerebellum",
        "Brainstem",
    ]
    content = f'''
  <path d="M300 310 C285 205 380 145 480 155 C580 145 675 205 660 310 C675 390 620 450 560 465 C530 505 500 520 480 520 C460 520 430 505 400 465 C340 450 285 390 300 310 Z"
        fill="#fce7f3" stroke="#be185d" stroke-width="4"/>
  <path d="M480 155 C465 230 465 310 480 385 C495 310 495 230 480 155" fill="none" stroke="#be185d" stroke-width="3" opacity="0.7"/>
  <path d="M310 290 C370 270 430 275 480 300" fill="none" stroke="#be185d" stroke-width="2" opacity="0.4"/>
  <path d="M650 290 C590 270 530 275 480 300" fill="none" stroke="#be185d" stroke-width="2" opacity="0.4"/>
  {_callout(380, 230, 205, 205, labels[0] if len(labels) > 0 else "Frontal lobe")}
  {_callout(555, 215, 715, 190, labels[1] if len(labels) > 1 else "Parietal lobe", color=BLUE)}
  {_callout(365, 420, 190, 455, labels[2] if len(labels) > 2 else "Temporal lobe", color=GREEN)}
  {_callout(600, 390, 750, 430, labels[3] if len(labels) > 3 else "Occipital lobe", color=AMBER)}
  {_callout(570, 490, 720, 525, labels[4] if len(labels) > 4 else "Cerebellum", color=PURPLE)}
  {_callout(480, 530, 480, 585, labels[5] if len(labels) > 5 else "Brainstem", color=MUTED)}
'''
    return _wrap("Human brain", content)


def _photosynthesis(labels):
    labels = labels or [
        "Sunlight",
        "Carbon dioxide",
        "Water",
        "Glucose",
        "Oxygen",
    ]
    content = f'''
  <circle cx="175" cy="205" r="62" fill="#fde68a" stroke="{AMBER}" stroke-width="4"/>
  {_text(175, 200, "☀", size=44, fill=AMBER, weight=700, anchor="middle")}
  {_text(175, 245, labels[0] if labels else "Sunlight", size=16, fill=AMBER, weight=700, anchor="middle")}
  <rect x="360" y="285" width="240" height="120" rx="18" fill="#dcfce7" stroke="{GREEN}" stroke-width="4"/>
  {_text(480, 335, "Leaf / chloroplast", size=22, fill=INK, weight=700, anchor="middle")}
  {_text(480, 368, "6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂", size=16, fill=MUTED, weight=600, anchor="middle")}
  <path d="M255 250 C310 265 335 290 360 315" fill="none" stroke="{AMBER}" stroke-width="4" marker-end="url(#arrow)"/>
  <path d="M165 285 C230 300 285 305 355 325" fill="none" stroke="{BLUE}" stroke-width="4" marker-end="url(#arrow)"/>
  {_text(125, 300, labels[1] if len(labels) > 1 else "Carbon dioxide", size=16, fill=BLUE, weight=700)}
  {_text(140, 335, labels[2] if len(labels) > 2 else "Water", size=16, fill=BLUE, weight=700)}
  <path d="M600 325 C680 315 730 305 800 285" fill="none" stroke="{GREEN}" stroke-width="4" marker-end="url(#arrow)"/>
  {_text(690, 305, labels[3] if len(labels) > 3 else "Glucose", size=16, fill=GREEN, weight=700)}
  <path d="M600 355 C680 380 730 410 795 435" fill="none" stroke="{ROSE}" stroke-width="4" marker-end="url(#arrow)"/>
  {_text(700, 455, labels[4] if len(labels) > 4 else "Oxygen", size=16, fill=ROSE, weight=700)}
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="{MUTED}"/>
    </marker>
  </defs>
  {_text(480, 575, "Plants use light energy to convert carbon dioxide and water into glucose and oxygen.", size=16, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Photosynthesis", content)


def _water_cycle(labels):
    labels = labels or ["Evaporation", "Condensation", "Precipitation", "Collection"]
    content = f'''
  <circle cx="795" cy="190" r="52" fill="#fde68a" stroke="{AMBER}" stroke-width="4"/>
  {_text(795, 183, "☀", size=38, fill=AMBER, weight=700, anchor="middle")}
  <path d="M250 300 C250 255 300 235 340 250 C360 210 425 210 445 250 C490 240 520 275 505 305 Z" fill="#e2e8f0" stroke="#64748b" stroke-width="3"/>
  {_text(375, 275, labels[1] if len(labels) > 1 else "Condensation", size=16, fill=INK, weight=700, anchor="middle")}
  <path d="M300 340 C260 380 220 405 180 420" fill="none" stroke="{BLUE}" stroke-width="4" marker-end="url(#arrow)"/>
  <path d="M370 345 C360 400 360 440 380 490" fill="none" stroke="{BLUE}" stroke-width="4" marker-end="url(#arrow)"/>
  <path d="M450 335 C500 370 540 395 590 415" fill="none" stroke="{BLUE}" stroke-width="4" marker-end="url(#arrow)"/>
  {_text(130, 350, labels[2] if len(labels) > 2 else "Precipitation", size=16, fill=BLUE, weight=700)}
  <path d="M160 500 C260 470 390 470 500 500 C620 535 745 525 825 490" fill="none" stroke="#0284c7" stroke-width="18" stroke-linecap="round" opacity="0.55"/>
  {_text(480, 555, labels[3] if len(labels) > 3 else "Collection", size=17, fill="#0369a1", weight=700, anchor="middle")}
  {_text(145, 455, labels[0] if labels else "Evaporation", size=16, fill=BLUE, weight=700)}
  {_text(480, 590, "Water moves through evaporation, condensation, precipitation, and collection.", size=15, fill=MUTED, weight=500, anchor="middle")}
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="{BLUE}"/>
    </marker>
  </defs>
'''
    return _wrap("Water cycle", content)


def _solar_system(labels):
    labels = labels or ["Sun", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn"]
    content = f'''
  <circle cx="150" cy="330" r="58" fill="#fbbf24" stroke="#d97706" stroke-width="4"/>
  {_text(150, 340, "Sun", size=18, fill=INK, weight=700, anchor="middle")}
  <ellipse cx="150" cy="330" rx="220" ry="150" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="7 7"/>
  <ellipse cx="150" cy="330" rx="330" ry="225" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="7 7"/>
  <ellipse cx="150" cy="330" rx="440" ry="300" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="7 7"/>
  <circle cx="300" cy="250" r="11" fill="#94a3b8"/>
  <circle cx="390" cy="410" r="17" fill="#f59e0b"/>
  <circle cx="520" cy="250" r="18" fill="#3b82f6"/>
  <circle cx="610" cy="470" r="14" fill="#ef4444"/>
  <circle cx="735" cy="335" r="30" fill="#f97316"/>
  <ellipse cx="820" cy="200" rx="36" ry="14" fill="#eab308" opacity="0.8"/>
  <circle cx="820" cy="200" r="22" fill="#fde68a" stroke="#d97706" stroke-width="2"/>
  {_callout(300, 250, 285, 200, labels[1] if len(labels) > 1 else "Mercury")}
  {_callout(390, 410, 385, 470, labels[2] if len(labels) > 2 else "Venus")}
  {_callout(520, 250, 560, 200, labels[3] if len(labels) > 3 else "Earth", color=BLUE)}
  {_callout(610, 470, 650, 525, labels[4] if len(labels) > 4 else "Mars", color=ROSE)}
  {_callout(735, 335, 750, 390, labels[5] if len(labels) > 5 else "Jupiter", color=AMBER)}
  {_callout(820, 200, 850, 150, labels[6] if len(labels) > 6 else "Saturn", color=AMBER)}
  {_text(560, 580, "Planets orbit the Sun in elliptical paths. Distances and sizes are not to scale.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Solar system", content)


def _plant_cell(labels):
    labels = labels or ["Cell wall", "Nucleus", "Chloroplast", "Vacuole", "Mitochondria"]
    content = f'''
  <rect x="225" y="165" width="510" height="370" rx="36" fill="#dcfce7" stroke="#15803d" stroke-width="6"/>
  <rect x="245" y="185" width="470" height="330" rx="28" fill="#f0fdf4" stroke="#86efac" stroke-width="3"/>
  <circle cx="405" cy="330" r="65" fill="#c7d2fe" stroke="#4f46e5" stroke-width="4"/>
  <circle cx="405" cy="330" r="24" fill="#4f46e5" opacity="0.65"/>
  <ellipse cx="595" cy="285" rx="78" ry="42" fill="#bae6fd" stroke="#0284c7" stroke-width="3"/>
  <ellipse cx="560" cy="430" rx="34" ry="18" fill="#86efac" stroke="#15803d" stroke-width="3" transform="rotate(-25 560 430)"/>
  <ellipse cx="650" cy="430" rx="34" ry="18" fill="#86efac" stroke="#15803d" stroke-width="3" transform="rotate(20 650 430)"/>
  <ellipse cx="320" cy="455" rx="30" ry="16" fill="#fca5a5" stroke="#b91c1c" stroke-width="3" transform="rotate(-15 320 455)"/>
  {_callout(405, 330, 175, 245, labels[1] if len(labels) > 1 else "Nucleus", color="#4f46e5")}
  {_callout(595, 285, 760, 250, labels[3] if len(labels) > 3 else "Vacuole", color="#0284c7")}
  {_callout(560, 430, 745, 445, labels[2] if len(labels) > 2 else "Chloroplast", color=GREEN)}
  {_callout(320, 455, 175, 490, labels[4] if len(labels) > 4 else "Mitochondria", color=ROSE)}
  {_text(480, 135, labels[0] if labels else "Cell wall", size=17, fill=GREEN, weight=700, anchor="middle")}
  {_text(480, 570, "Plant cells contain a cell wall, chloroplasts, a large vacuole, and a nucleus.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Plant cell", content)


def _atom(labels):
    labels = labels or ["Proton", "Neutron", "Electron", "Nucleus"]
    content = f'''
  <circle cx="480" cy="330" r="58" fill="#fecdd3" stroke="{ROSE}" stroke-width="4"/>
  {_text(480, 325, "nucleus", size=17, fill=INK, weight=700, anchor="middle")}
  <ellipse cx="480" cy="330" rx="230" ry="105" fill="none" stroke="{BLUE}" stroke-width="3" transform="rotate(25 480 330)"/>
  <ellipse cx="480" cy="330" rx="230" ry="105" fill="none" stroke="{PURPLE}" stroke-width="3" transform="rotate(-35 480 330)"/>
  <ellipse cx="480" cy="330" rx="230" ry="105" fill="none" stroke="{GREEN}" stroke-width="3" transform="rotate(85 480 330)"/>
  <circle cx="690" cy="270" r="12" fill="{BLUE}"/>
  <circle cx="275" cy="380" r="12" fill="{PURPLE}"/>
  <circle cx="470" cy="435" r="12" fill="{GREEN}"/>
  {_text(700, 250, labels[2] if len(labels) > 2 else "Electron", size=16, fill=BLUE, weight=700)}
  {_text(500, 450, labels[0] if labels else "Proton", size=16, fill=ROSE, weight=700)}
  {_text(380, 300, labels[1] if len(labels) > 1 else "Neutron", size=16, fill=MUTED, weight=700)}
  {_text(480, 575, "Protons and neutrons form the nucleus; electrons occupy energy levels around it.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Atom", content)


def _graph(labels):
    labels = labels or ["x-axis", "y-axis", "y = x²"]
    content = f'''
  {_line(180, 520, 820, 520, color=INK, width=3)}
  {_line(210, 545, 210, 165, color=INK, width=3)}
  {_text(825, 525, labels[0] if labels else "x-axis", size=16, fill=INK, weight=700)}
  {_text(210, 150, labels[1] if len(labels) > 1 else "y-axis", size=16, fill=INK, weight=700, anchor="middle")}
  {_line(210, 520, 285, 445, color=BLUE, width=4)}
  {_line(285, 445, 360, 370, color=BLUE, width=4)}
  {_line(360, 370, 435, 295, color=BLUE, width=4)}
  {_line(435, 295, 510, 220, color=BLUE, width=4)}
  {_line(510, 220, 585, 145, color=BLUE, width=4)}
  <path d="M210 520 Q480 520 610 150" fill="none" stroke="{PURPLE}" stroke-width="5"/>
  {_text(650, 205, labels[2] if len(labels) > 2 else "y = x²", size=22, fill=PURPLE, weight=700)}
  {_text(480, 595, "Plot points, draw axes, and label the relationship you want students to notice.", size=15, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap("Graph", content)


def _comparison(topic, labels):
    parts = []
    value = topic.lower()
    if " vs " in value:
        parts = topic.split(" vs ")
    elif " and " in value:
        parts = [piece.strip() for piece in topic.split(" and ", 1)]
    elif "difference between" in value:
        cleaned = topic.replace("difference between", "").strip()
        parts = [piece.strip() for piece in cleaned.split(" and ", 1)]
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
    return _wrap(f"Compare: {left} vs {right}", content)


def _formula_card(topic, labels):
    formula = FORMULAS.get(topic.lower(), "")
    if not formula:
        formula = "Formula will appear here"
    content = f'''
  <rect x="180" y="190" width="600" height="250" rx="24" fill="#f5f3ff" stroke="{PURPLE}" stroke-width="4"/>
  {_text(480, 285, topic.title(), size=30, fill=INK, weight=700, anchor="middle")}
  {_text(480, 365, formula, size=30, fill=PURPLE, weight=700, anchor="middle")}
  {_text(480, 490, "Use the labels below to connect the formula to each part of the diagram.", size=16, fill=MUTED, weight=500, anchor="middle")}
  {_text(480, 530, " • ".join(labels[:4]) if labels else "Add labels to identify each variable.", size=17, fill=INK, weight=600, anchor="middle")}
'''
    return _wrap(f"Formula: {topic.title()}", content)


def _default(topic, labels):
    chips = labels[:5] or ["Key idea", "Example", "Application", "Summary"]
    chip_markup = "".join(
        f'<rect x="{250 + (index % 2) * 260}" y="{330 + (index // 2) * 64}" width="220" height="42" rx="21" fill="#eef2ff" stroke="#c7d2fe" stroke-width="2"/>'
        f'{_text(360 + (index % 2) * 260, 357 + (index // 2) * 64, chip, size=15, fill="#3730a3", weight=600, anchor="middle")}'
        for index, chip in enumerate(chips)
    )
    content = f'''
  <rect x="180" y="170" width="600" height="380" rx="26" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
  <circle cx="480" cy="250" r="48" fill="#fef3c7" stroke="{AMBER}" stroke-width="3"/>
  {_text(480, 264, "✦", size=38, fill=AMBER, weight=700, anchor="middle")}
  {_text(480, 315, topic.title() or "Teaching visual", size=28, fill=INK, weight=700, anchor="middle")}
  {chip_markup}
  {_text(480, 585, "Ask the assistant to add labels, switch to the camera overlay, or generate a more specific diagram.", size=14, fill=MUTED, weight=500, anchor="middle")}
'''
    return _wrap(topic.title() or "Teaching visual", content)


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
    elif "graph" in lowered or "plot" in lowered:
        svg = _graph(labels)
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
