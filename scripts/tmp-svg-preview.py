import sys
import pathlib

sys.path.insert(0, r"C:\Users\athar\Downloads\final_year_project\backend")
from app.services.svg_factory import build_svg

cases = [
    ("square", ["Side A", "Side B", "Side C", "Side D"], "DRAW_SHAPE"),
    ("rectangle", ["Length", "Width"], "DRAW_SHAPE"),
    ("triangle", ["Vertex A", "Vertex B", "Vertex C"], "DRAW_SHAPE"),
    ("circle", ["Center", "Radius", "Diameter"], "DRAW_SHAPE"),
    ("human heart", [], "SHOW_DIAGRAM"),
    ("human brain", [], "SHOW_DIAGRAM"),
    ("solar system", [], "SHOW_DIAGRAM"),
    ("graph of y = x²", [], "SHOW_DIAGRAM"),
    ("graph of y = 2x + 1", [], "SHOW_DIAGRAM"),
    ("photosynthesis", [], "SHOW_DIAGRAM"),
    ("flowchart", ["Start", "Collect input", "Process data", "Check result?", "End"], "SHOW_DIAGRAM"),
    ("water cycle", [], "SHOW_DIAGRAM"),
]

cards = []
for topic, labels, intent in cases:
    result = build_svg(topic, labels, "ILLUSTRATION", intent)
    cards.append(
        f'<figure><figcaption>{result["kind"]} — {topic}</figcaption>{result["svg"]}</figure>'
    )

html = """<!doctype html><html><head><meta charset="utf-8"><style>
body { margin:0; background:#1f2937; font-family:Arial; }
.grid { display:grid; grid-template-columns: repeat(2, 720px); gap:14px; padding:14px; }
figure { margin:0; background:#0b1220; border:1px solid #334155; border-radius:10px; overflow:hidden; }
figcaption { color:#cbd5e1; font-size:13px; padding:6px 10px; }
svg { display:block; width:720px; height:390px; }
</style></head><body><div class="grid">""" + "".join(cards) + "</div></body></html>"

path = pathlib.Path(r"C:\Users\athar\AppData\Local\Temp\os-svg-preview.html")
path.write_text(html, encoding="utf-8")
print(path)
