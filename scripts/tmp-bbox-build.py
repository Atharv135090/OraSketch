import sys, json, pathlib
sys.path.insert(0, r"C:\Users\athar\Downloads\final_year_project\backend")
from app.services.svg_factory import build_svg

cases = [
    ("square", [], "DRAW_SHAPE"),
    ("rectangle", [], "DRAW_SHAPE"),
    ("triangle", [], "DRAW_SHAPE"),
    ("circle", [], "DRAW_SHAPE"),
    ("human heart", [], "SHOW_DIAGRAM"),
    ("human brain", [], "SHOW_DIAGRAM"),
    ("solar system", [], "SHOW_DIAGRAM"),
    ("graph of y = x^2", [], "SHOW_DIAGRAM"),
    ("photosynthesis", [], "SHOW_DIAGRAM"),
    ("water cycle", [], "SHOW_DIAGRAM"),
    ("plant cell", [], "SHOW_DIAGRAM"),
    ("atom", [], "SHOW_DIAGRAM"),
    ("flowchart", ["Start", "Collect input", "Process data", "Check result?", "End"], "SHOW_DIAGRAM"),
    ("compare plant and animal cells", [], "COMPARE_CONCEPTS"),
    ("newton's second law", ["Force", "Mass", "Acceleration"], "SHOW_FORMULA"),
    ("volcano", ["Magma", "Crater", "Lava"], "SHOW_DIAGRAM"),
]
cards = []
for index, (topic, labels, intent) in enumerate(cases):
    result = build_svg(topic, labels, "ILLUSTRATION", intent)
    cards.append(f'<div class="item" data-kind="{result["kind"]}" data-topic="{topic}">{result["svg"]}</div>')

html = """<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#111}
.item{position:absolute;left:-9999px;top:0;width:960px;height:640px}
svg{width:960px;height:640px}
</style></head><body>""" + "".join(cards) + """</body></html>"""
pathlib.Path(r"C:\Users\athar\AppData\Local\Temp\os-bbox.html").write_text(html, encoding="utf-8")
print("ok")
