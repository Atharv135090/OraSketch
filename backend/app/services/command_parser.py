"""Deterministic fallback parsing plus merging with ML and Gemini results."""
import re

INTENTS = [
    "GENERATE_DIAGRAM",
    "EXPLAIN_CONCEPT",
    "SHOW_FORMULA",
    "COMPARE_CONCEPTS",
    "RETRIEVE_IMAGE",
    "ADD_ANNOTATION",
    "REMOVE_VISUAL",
    "MODIFY_VISUAL",
    "CLEAR_CANVAS",
]

KNOWN_TOPICS = [
    "solar system",
    "human heart",
    "human brain",
    "photosynthesis",
    "water cycle",
    "plant cell",
    "animal cell",
    "mitosis",
    "meiosis",
    "human eye",
    "respiratory system",
    "digestive system",
    "electric circuit",
    "nitrogen cycle",
    "rock cycle",
    "food chain",
    "food web",
    "pythagorean theorem",
    "newton's second law",
    "periodic table",
    "eiffel tower",
    "taj mahal",
    "great wall of china",
    "mount everest",
    "statue of liberty",
    "amazon rainforest",
    "human skeleton",
    "red blood cell",
    "square",
    "rectangle",
    "circle",
    "triangle",
    "graph",
    "atom",
    "heart",
    "brain",
    "sun",
    "earth",
    "moon",
    "galaxy",
    "volcano",
    "tornado",
    "butterfly",
    "penguin",
    "lion",
    "laptop",
    "satellite",
]

SHAPES = ["square", "rectangle", "circle", "triangle"]

SUBJECT_KEYWORDS = {
    "Mathematics": [
        "square",
        "rectangle",
        "circle",
        "triangle",
        "graph",
        "formula",
        "equation",
        "theorem",
        "area",
        "volume",
        "perimeter",
        "number",
        "algebra",
        "geometry",
    ],
    "Biology": [
        "heart",
        "brain",
        "cell",
        "photosynthesis",
        "mitosis",
        "meiosis",
        "plant",
        "animal",
        "blood",
        "respiratory",
        "digestive",
        "food chain",
        "skeleton",
        "butterfly",
        "virus",
        "bacteria",
        "dna",
        "rna",
    ],
    "Physics": [
        "force",
        "motion",
        "gravity",
        "energy",
        "electric",
        "circuit",
        "newton",
        "speed",
        "velocity",
        "density",
        "light",
        "lens",
        "atom",
        "electron",
        "voltage",
        "current",
    ],
    "Chemistry": [
        "acid",
        "base",
        "compound",
        "element",
        "periodic",
        "gas",
        "chemical",
        "reaction",
        "molecule",
        "water",
    ],
    "Geography": [
        "earth",
        "atmosphere",
        "climate",
        "weather",
        "rock",
        "volcano",
        "earthquake",
        "ocean",
        "river",
        "mountain",
        "rainforest",
        "map",
    ],
    "Computer Science": [
        "computer",
        "software",
        "hardware",
        "internet",
        "network",
        "algorithm",
        "data",
        "machine learning",
        "artificial intelligence",
    ],
}

LABEL_SETS = {
    "heart": [
        "Right atrium",
        "Left atrium",
        "Right ventricle",
        "Left ventricle",
        "Aorta",
        "Pulmonary artery",
    ],
    "brain": [
        "Frontal lobe",
        "Parietal lobe",
        "Temporal lobe",
        "Occipital lobe",
        "Cerebellum",
        "Brainstem",
    ],
    "square": ["Side A", "Side B", "Side C", "Side D"],
    "rectangle": ["Length", "Width"],
    "circle": ["Center", "Radius", "Diameter"],
    "triangle": ["Vertex A", "Vertex B", "Vertex C"],
    "photosynthesis": [
        "Sunlight",
        "Carbon dioxide",
        "Water",
        "Glucose",
        "Oxygen",
    ],
    "water cycle": [
        "Evaporation",
        "Condensation",
        "Precipitation",
        "Collection",
    ],
    "plant cell": [
        "Cell wall",
        "Nucleus",
        "Chloroplast",
        "Vacuole",
        "Mitochondria",
    ],
    "atom": ["Proton", "Neutron", "Electron", "Nucleus"],
    "solar system": [
        "Sun",
        "Mercury",
        "Venus",
        "Earth",
        "Mars",
        "Jupiter",
        "Saturn",
    ],
}


def _normalise_intent(value: str | None) -> str:
    if not value:
        return ""
    candidate = str(value).strip().upper().replace(" ", "_")
    return candidate if candidate in INTENTS else ""


def infer_intent(text: str) -> str:
    value = text.lower().strip()

    if any(
        phrase in value
        for phrase in [
            "clear the canvas",
            "clear the whiteboard",
            "remove everything",
            "erase everything",
            "reset the page",
            "start over",
            "wipe the board",
            "wipe everything",
            "clear all",
            "empty the canvas",
        ]
    ):
        return "CLEAR_CANVAS"

    if any(
        phrase in value
        for phrase in [
            "remove the",
            "remove this",
            "delete the",
            "delete this",
            "erase the",
            "take down",
            "get rid of",
            "remove previous",
            "remove last",
        ]
    ):
        return "REMOVE_VISUAL"

    if any(
        phrase in value
        for phrase in [
            "move the",
            "move it",
            "make it bigger",
            "make it smaller",
            "make the",
            "resize",
            "rotate",
            "change the color",
            "change the colour",
            "zoom",
            "align",
            "flip the",
            "increase the size",
        ]
    ):
        return "MODIFY_VISUAL"

    if any(
        phrase in value
        for phrase in [
            "add label",
            "add labels",
            "label the",
            "annotate",
            "caption",
            "legend",
            "add a note",
            "add arrows",
            "add the formula",
            "add a title",
        ]
    ):
        return "ADD_ANNOTATION"

    if any(
        phrase in value
        for phrase in ["compare", "difference between", " versus ", " vs ", " and rectangle"]
    ):
        return "COMPARE_CONCEPTS"

    if any(
        phrase in value
        for phrase in [
            "formula",
            "equation",
            "area of",
            "volume of",
            "perimeter of",
            "theorem",
            "what is the area",
        ]
    ):
        return "SHOW_FORMULA"

    if any(
        phrase in value
        for phrase in [
            "picture of",
            "photo of",
            "photograph of",
            "image of",
            "find a picture",
            "find an image",
            "retrieve",
            "show me a picture",
            "show a picture",
        ]
    ):
        return "RETRIEVE_IMAGE"

    if any(
        phrase in value
        for phrase in [
            "explain",
            "what is",
            "what are",
            "how does",
            "how do",
            "describe",
            "tell me about",
            "why does",
        ]
    ):
        return "EXPLAIN_CONCEPT"

    return "GENERATE_DIAGRAM"


def detect_topic(text: str) -> str:
    value = text.lower()

    for topic in sorted(KNOWN_TOPICS, key=len, reverse=True):
        if re.search(rf"\b{re.escape(topic)}\b", value):
            return topic

    if " and " in value:
        found_shapes = [shape for shape in SHAPES if shape in value]
        if len(found_shapes) >= 2:
            return f"{found_shapes[0]} vs {found_shapes[1]}"

    cleaned = re.sub(
        r"\b(show|display|draw|create|generate|make|give|me|a|an|the|of|for|"
        r"explain|describe|tell|about|please|can|could|you|on|the|whiteboard|"
        r"canvas|diagram|image|picture|photo)\b",
        " ",
        value,
    )
    cleaned = re.sub(r"[^a-zA-Z0-9' ]+", " ", cleaned)
    words = [word for word in cleaned.split() if len(word) > 2]
    return " ".join(words[-3:]) if words else "concept"


def detect_subject(topic: str, text: str) -> str:
    value = f"{topic} {text}".lower()
    for subject, keywords in SUBJECT_KEYWORDS.items():
        if any(keyword in value for keyword in keywords):
            return subject
    return "General Science"


def detect_labels(topic: str) -> list[str]:
    value = topic.lower()
    for key, labels in LABEL_SETS.items():
        if key in value:
            return list(labels)
    return []


def detect_visual_type(intent: str, topic: str, text: str) -> str:
    if intent == "RETRIEVE_IMAGE":
        return "IMAGE"
    if intent == "COMPARE_CONCEPTS":
        return "COMPARISON"
    if any(shape in topic.lower() for shape in SHAPES):
        return "GEOMETRIC_DIAGRAM"
    if intent == "SHOW_FORMULA":
        return "FORMULA"
    if any(
        keyword in f"{topic} {text}".lower()
        for keyword in [
            "flow",
            "cycle",
            "process",
            "system",
            "cell",
            "heart",
            "brain",
            "atom",
            "circuit",
            "photosynthesis",
        ]
    ):
        return "SCIENCE_DIAGRAM"
    return "ILLUSTRATION"


def detect_display_mode(text: str, gemini: dict | None = None) -> str:
    if gemini and str(gemini.get("display_mode", "")).upper() in {
        "WHITEBOARD",
        "CAMERA_OVERLAY",
    }:
        return str(gemini["display_mode"]).upper()
    if any(word in text.lower() for word in ["camera", "overlay", "over me", "on me"]):
        return "CAMERA_OVERLAY"
    return "WHITEBOARD"


def parse_command(
    text: str,
    ml_result: dict | None = None,
    gemini_result: dict | None = None,
) -> dict:
    ml_result = ml_result or {}
    gemini_result = gemini_result or {}

    heuristic_intent = infer_intent(text)
    ml_intent = _normalise_intent(ml_result.get("intent"))
    gemini_intent = _normalise_intent(gemini_result.get("intent"))
    ml_confidence = float(ml_result.get("confidence") or 0.0)

    intent = ml_intent or heuristic_intent
    if not ml_intent or ml_confidence < 0.34:
        intent = gemini_intent or heuristic_intent
    elif gemini_intent and gemini_intent != ml_intent and ml_confidence < 0.52:
        intent = gemini_intent

    topic = str(gemini_result.get("topic") or "").strip() or detect_topic(text)
    if intent == "CLEAR_CANVAS":
        topic = ""

    subject = (
        str(gemini_result.get("subject") or "").strip()
        or detect_subject(topic, text)
    )
    labels = gemini_result.get("labels")
    if not isinstance(labels, list) or not labels:
        labels = detect_labels(topic)
    labels = [str(label).strip() for label in labels if str(label).strip()]

    visual_type = (
        str(gemini_result.get("visual_type") or "").strip().upper()
        or detect_visual_type(intent, topic, text)
    )
    display_mode = detect_display_mode(text, gemini_result)
    action = str(gemini_result.get("action") or "").strip()

    if intent == "MODIFY_VISUAL" and not action:
        action = text

    source_parts = []
    if ml_intent:
        source_parts.append("ml")
    if gemini_result:
        source_parts.append("gemini")
    if not source_parts:
        source_parts.append("rules")

    confidence = ml_confidence
    if gemini_result:
        confidence = max(confidence, 0.8)
    elif not ml_intent:
        confidence = 0.55

    explanation = str(gemini_result.get("explanation") or "").strip()
    if not explanation:
        explanation = f"Understood as {intent.lower().replace('_', ' ')} for {topic or 'the canvas'}."

    return {
        "intent": intent,
        "subject": subject,
        "topic": topic,
        "visual_type": visual_type,
        "display_mode": display_mode,
        "labels": labels,
        "action": action,
        "confidence": round(confidence, 4),
        "source": "+".join(source_parts),
        "explanation": explanation,
        "raw_text": text,
    }
