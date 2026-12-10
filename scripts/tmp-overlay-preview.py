import sys
import pathlib

sys.path.insert(0, r"C:\Users\athar\Downloads\final_year_project\backend")
from app.services.svg_factory import build_svg

cases = [
    ("square", "square", [], "DRAW_SHAPE"),
    ("triangle", "triangle", [], "DRAW_SHAPE"),
    ("human heart", "heart", [], "SHOW_DIAGRAM"),
    ("human brain", "brain", [], "SHOW_DIAGRAM"),
]

cards = []
for topic, name, labels, intent in cases:
    result = build_svg(topic, labels, "ILLUSTRATION", intent)
    for size in ("desktop", "mobile"):
        cards.append(
            f'<div class="cam {size}"><div class="mock-teacher">TEACHER CAMERA FEED</div>'
            f'<div class="overlay {size}">{result["svg"]}</div></div>'
        )

html = """<!doctype html><html><head><meta charset="utf-8"><style>
body { margin:0; background:#0f172a; font-family:Arial; }
.wrap { display:grid; grid-template-columns: repeat(2, 500px); gap:16px; padding:16px; }
.cam { position:relative; width:500px; height:340px; border-radius:12px; overflow:hidden;
  background: linear-gradient(160deg,#334155,#1e293b 60%,#0b1220); }
.cam.mobile { width:390px; height:300px; }
.mock-teacher { position:absolute; inset:0; display:grid; place-items:center; color:#94a3b8;
  font-size:13px; letter-spacing:.2em; }
.overlay { position:absolute; left:12px; top:12px; overflow:hidden; }
.overlay.desktop { width:400px; height:276px; }
.overlay.mobile { width:300px; height:207px; }
.overlay svg { display:block; width:100%; height:100%; overflow:visible; }
</style></head><body><div class="wrap">""" + "".join(cards) + "</div></body></html>"

path = pathlib.Path(r"C:\Users\athar\AppData\Local\Temp\os-overlay-preview.html")
path.write_text(html, encoding="utf-8")
print(path)
