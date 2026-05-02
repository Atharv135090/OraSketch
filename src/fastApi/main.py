from fastapi import FastAPI, UploadFile, File,Form,Depends
from fastapi.security import HTTPBearer,HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from fastapi import HTTPException
from fastapi.responses import StreamingResponse
from unstructured.partition.auto import partition
from unstructured.partition.docx import partition_docx

from passlib.context import CryptContext

from urllib.parse import urlparse


from jose import jwt,JWTError

from azure.storage.blob import (
    BlobServiceClient,
    ContentSettings,
    generate_blob_sas,
    BlobSasPermissions,
)



from datetime import datetime, timedelta, timezone

from copy import deepcopy
from docx.enum.text import WD_COLOR_INDEX
from docx.shared import RGBColor
from docx.shared import Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

from pydantic import EmailStr

from dotenv import load_dotenv
load_dotenv()

from PIL import Image, ImageOps
from reportlab.lib.utils import ImageReader


from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.pdfgen import canvas as rl_canvas

import psycopg
import fitz
import re
import os
import io
import spacy
import tempfile
from docx import Document

security=HTTPBearer()
blob_service=BlobServiceClient.from_connection_string(os.getenv("AZURE_STORAGE_CONNECTION_STRING"))
UNMASKED_CONTAINER=os.getenv("AZURE_STORAGE_UNMASKED_CONTAINER_NAME")
MASKED_CONTAINER=os.getenv("AZURE_STORAGE_MASKED_CONTAINER_NAME")
JWT_SECRET=os.getenv("JWT_SECRET")
JWT_ALGORITHM="HS256"
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://resume-redacter-wnf2.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


nlp = spacy.load("en_core_web_sm")

pwd_context=CryptContext(schemes=['bcrypt'],deprecated='auto')

LOGO_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "logo.png"))



# ── Helpers 

def normalize_filename(filename: str) -> str:
    safe_name = os.path.basename(filename or "").strip()
    return safe_name.replace(" ", "_")


def create_temp_file_path(suffix: str) -> str:
    fd, path = tempfile.mkstemp(suffix=suffix)
    os.close(fd)
    return path


def build_unmasked_blob_name(user_id: int | str, filename: str) -> str:
    safe_name = normalize_filename(filename)
    return f"users/{user_id}/resumes/{safe_name}"


def build_masked_blob_name(user_id: int | str, filename: str) -> str:
    safe_name = normalize_filename(filename)
    return f"users/{user_id}/resumes/masked_{safe_name}"

def upload_bytes_to_container(container_name: str, blob_name: str, data: bytes, content_type: str) -> str:
    blob_client = blob_service.get_blob_client(container=container_name, blob=blob_name)

    try:
     blob_client.upload_blob(
        data,
        overwrite=True,
        content_settings=ContentSettings(content_type=content_type),
     )
     return blob_client.url

    
    except Exception as e:
        raise HTTPException(status_code=401,detail=str(e))


def insert_resume_urls(user_id: int | str, masked_url: str, unmasked_url: str) -> int:
    with psycopg.connect(
        dbname=os.getenv("POSTGRES_DATABASE"),
        user=os.getenv("POSTGRES_USER"),
        password=os.getenv("POSTGRES_PASSWORD"),
        host=os.getenv("POSTGRES_HOST"),
        port=os.getenv("POSTGRES_PORT"),
        sslmode="require",
    ) as dbConnection:
        with dbConnection.cursor() as cur:
            cur.execute(
                """
                INSERT INTO profile_parsing_resumes (user_id, masked_resumes, unmasked_resumes)
                VALUES (%s, %s, %s)
                RETURNING id
                """,
                (user_id, masked_url, unmasked_url),
            )
            inserted_id = cur.fetchone()[0]
            dbConnection.commit()
            return inserted_id


def create_access_token(user_id: int, email: str):
    payload = {
        "sub": str(user_id),
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=5),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials

    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    try:
        with psycopg.connect(
            dbname=os.getenv("POSTGRES_DATABASE"),
            user=os.getenv("POSTGRES_USER"),
            password=os.getenv("POSTGRES_PASSWORD"),
            host=os.getenv("POSTGRES_HOST"),
            port=os.getenv("POSTGRES_PORT"),
            sslmode="require",
        ) as dbConnection:
            with dbConnection.cursor() as cur:
                cur.execute(
                    "SELECT auth_tkn, email FROM profile_parsing_users WHERE id = %s",
                    (user_id,)
                )
                user = cur.fetchone()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    stored_token, email = user

    if not stored_token or stored_token != token:
        raise HTTPException(status_code=401, detail="Session expired or logged out")

    return {"user_id": user_id, "email": email}



def extract_name(text: str) -> str | None:
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    top_lines = lines[:8]
    top_text = " ".join(top_lines)

    blacklist = {
        "engineer", "developer", "resume", "cv",
        "limited", "pvt", "ltd",
        "email", "phone", "contact", "mobile",
        "linkedin", "github", "portfolio"
    }

    def is_valid(name: str) -> bool:
        words = name.split()
        return (
            1 < len(words) <= 4
            and all(w.replace(".", "").replace("-", "").isalpha() for w in words)
            and not any(w.lower() in blacklist for w in words)
            and not any(len(w) > 15 for w in words)
        )

    def smart_title(name):
        return " ".join(w.capitalize() if w.isupper() else w for w in name.split())

    #spaCy
    doc = nlp(top_text)
    candidates = [
        ent.text.strip()
        for ent in doc.ents
        if ent.label_ == "PERSON" and is_valid(ent.text.strip())
    ]

    if candidates:
        best = max(candidates, key=lambda x: len(x.split()))
        return smart_title(best)

    #fallback
    candidates_to_check = []

    for i, line in enumerate(top_lines):
        candidates_to_check.append(line)

        if i + 1 < len(top_lines):
            candidates_to_check.append(f"{line} {top_lines[i + 1]}")

        if i + 2 < len(top_lines):
            candidates_to_check.append(f"{line} {top_lines[i + 1]} {top_lines[i + 2]}")

    candidates_to_check = list(dict.fromkeys(candidates_to_check))

    for candidate in candidates_to_check:
        candidate = " ".join(candidate.split())

        if is_valid(candidate):
            return smart_title(candidate)

    return None


def extract_email(text: str) -> str | None:
    match = re.search(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}", text)
    return match.group(0) if match else None


def extract_phone(text: str) -> str | None:
    match = re.search(
        r"(\+?\d{1,3}[\s\-]?)?(\d{10}|\d{5}[\s\-]?\d{5}|\d{4}[\s\-]?\d{3}[\s\-]?\d{3})",
        text,
    )
    return match.group(0).strip() if match else None


def extract_links(text: str) -> list[str]:
    raw_links = re.findall(
        r"([^\s]*https?[^\s]*|[^\s]*\.(?:com|app)[^\s]*)",
        text,
    )
    return [link.rstrip(".,)") for link in raw_links]


def clean_text(text: str, pii_items: list[str]) -> str:
    for item in pii_items:
        if not item:
            continue

        parts = [re.escape(part) for part in item.split()]
        pattern = r"\s+".join(parts)
        text = re.sub(pattern, "[REDACTED]", text, flags=re.IGNORECASE)

    return text



#watermark

def build_watermark_canvas(watermark:bytes|None):
    def make_watermark_canvas(canvas: rl_canvas.Canvas, doc: SimpleDocTemplate):
        width, height = A4
        draw_angled_watermark(canvas, width, height, watermark)
    return make_watermark_canvas

def draw_angled_watermark(canvas: rl_canvas.Canvas,
    page_width: float,
    page_height: float,
    watermark_bytes: bytes | None,):
     if watermark_bytes:
        img = Image.open(io.BytesIO(watermark_bytes)).convert("RGBA")
     elif os.path.exists(LOGO_PATH):
        img = Image.open(LOGO_PATH).convert("RGBA")
     else:
        return

     r, g, b, alpha = img.split()
     grey = Image.merge("RGB", (r, g, b)).convert("L")
     grey_rgb = Image.merge("RGB", (grey, grey, grey))
     bw_img = Image.merge("RGBA", (*grey_rgb.split(), alpha))
     image_reader = ImageReader(bw_img)

     wm_w, wm_h = 100, 100
     gap_x, gap_y = 150, 150

     canvas.saveState()
     canvas.setFillAlpha(0.50)

     margin = max(page_width, page_height)
     x = -margin
     while x < page_width + margin:
        y = -margin
        while y < page_height + margin:
            canvas.saveState()
            canvas.translate(x, y)
            canvas.rotate(45)
            canvas.drawImage(
                image_reader,
                -wm_w / 2,
                -wm_h / 2,
                width=wm_w,
                height=wm_h,
                mask="auto",
                preserveAspectRatio=True,
            )
            canvas.restoreState()
            y += gap_y
        x += gap_x



     canvas.restoreState()

# pdf rebuild

def rebuild_pdf_with_reportlab(cleaned_text: str, watermark: bytes | None) -> io.BytesIO:
    """
    Rebuild a clean PDF from plain text using ReportLab.
    Applies watermark on every page.
    """
    output = io.BytesIO()

    doc = SimpleDocTemplate(
        output,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
    )

    styles = getSampleStyleSheet()

    # Custom body style — monospace-ish, readable
    body_style = ParagraphStyle(
        "ResumeBody",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.black,
        spaceAfter=2,
    )

    heading_style = ParagraphStyle(
        "ResumeHeading",
        parent=styles["Heading2"],
        fontSize=11,
        leading=15,
        textColor=colors.HexColor("#1a1a2e"),
        spaceBefore=8,
        spaceAfter=4,
    )

    story = []

    HEADING_KEYWORDS = {
        "experience", "education", "skills", "projects",
        "certifications", "summary", "objective", "achievements",
        "publications", "languages", "interests", "references",
    }

    for line in cleaned_text.split("\n"):
        stripped = line.strip()
        if not stripped:
            story.append(Spacer(1, 4))
            continue

        # Heuristic: short ALL-CAPS or known section keyword → heading
        lower = stripped.lower()
        is_heading = (
            (stripped.isupper() and len(stripped.split()) <= 5)
            or any(lower.startswith(kw) for kw in HEADING_KEYWORDS)
        )

        # Escape XML special chars for ReportLab
        safe = stripped.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

        if is_heading:
            story.append(Paragraph(safe, heading_style))
        else:
            story.append(Paragraph(safe, body_style))

    make_watermark_canvas = build_watermark_canvas(watermark)

    doc.build(
        story,
        onFirstPage=make_watermark_canvas,
        onLaterPages=make_watermark_canvas,
    )

    output.seek(0)
    return output

def build_pii_patterns(pii_items: list[str]) -> list[re.Pattern]:
    patterns = []

    for item in pii_items:
        if not item:
            continue

        parts = [re.escape(part) for part in item.split()]
        if parts:
            patterns.append(re.compile(r"\s+".join(parts), re.IGNORECASE))

    return patterns

def merge_spans(spans: list[tuple[int, int]]) -> list[tuple[int, int]]:
    if not spans:
        return []

    spans.sort()
    merged = [list(spans[0])]

    for start, end in spans[1:]:
        last = merged[-1]
        if start <= last[1]:
            last[1] = max(last[1], end)
        else:
            merged.append([start, end])

    return [(start, end) for start, end in merged]


def copy_run_format(src_run, dst_run) -> None:
    if src_run.style:
        dst_run.style = src_run.style

    if src_run._element.rPr is not None:
        dst_run._element.insert(0, deepcopy(src_run._element.rPr))


def clear_paragraph_runs(paragraph) -> None:
    p = paragraph._element
    for child in list(p):
        if not child.tag.endswith("}pPr"):
            p.remove(child)

def redact_pdf_file(pdf_path: str, pii_items: list[str]) -> io.BytesIO:
    doc = fitz.open(pdf_path)

    for page in doc:
        for item in pii_items:
            if not item:
                continue

            matches = page.search_for(item)
            for rect in matches:
                page.add_redact_annot(
                    rect,
                    text="[REDACTED]",
                    fill=(1, 1, 1),
                    text_color=(0, 0, 0),
                )

        page.apply_redactions()

    output = io.BytesIO()
    doc.save(output)
    output.seek(0)
    doc.close()
    return output



def redact_paragraph_preserve_format(paragraph, pii_items: list[str]) -> None:
    source_runs = list(paragraph.runs)
    if not source_runs:
        return

    full_text = "".join(run.text for run in source_runs)
    if not full_text:
        return

    spans = []
    for pattern in build_pii_patterns(pii_items):
        spans.extend((m.start(), m.end()) for m in pattern.finditer(full_text))

    spans = merge_spans(spans)
    if not spans:
        return

    char_run_map = []
    for run_index, run in enumerate(source_runs):
        char_run_map.extend([run_index] * len(run.text))

    pieces = []
    cursor = 0

    for start, end in spans:
        if cursor < start:
            pieces.append(("text", cursor, start))
        pieces.append(("redact", start, end))
        cursor = end

    if cursor < len(full_text):
        pieces.append(("text", cursor, len(full_text)))

    clear_paragraph_runs(paragraph)

    for kind, start, end in pieces:
        if kind == "redact":
            style_run = source_runs[char_run_map[start]]
            new_run = paragraph.add_run("[REDACTED]")
            copy_run_format(style_run, new_run)

            # Optional: make the replacement visually obvious
            new_run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
            new_run.font.highlight_color = WD_COLOR_INDEX.BLACK
            continue

        segment_start = start
        while segment_start < end:
            run_index = char_run_map[segment_start]
            segment_end = segment_start + 1

            while segment_end < end and char_run_map[segment_end] == run_index:
                segment_end += 1

            text_part = full_text[segment_start:segment_end]
            if text_part:
                new_run = paragraph.add_run(text_part)
                copy_run_format(source_runs[run_index], new_run)

            segment_start = segment_end


def redact_docx_paragraphs(paragraphs, pii_items: list[str]) -> None:
    for para in paragraphs:
        redact_paragraph_preserve_format(para, pii_items)

def redact_docx_tables(tables, pii_items: list[str]) -> None:
    for table in tables:
        for row in table.rows:
            for cell in row.cells:
                redact_docx_paragraphs(cell.paragraphs, pii_items)
                redact_docx_tables(cell.tables, pii_items)


def redact_docx_file(docx_path: str, pii_items: list[str], watermark_bytes: bytes | None) -> str:
    doc = Document(docx_path)

    redact_docx_paragraphs(doc.paragraphs, pii_items)
    redact_docx_tables(doc.tables, pii_items)

    for section in doc.sections:
        redact_docx_paragraphs(section.header.paragraphs, pii_items)
        redact_docx_tables(section.header.tables, pii_items)

        redact_docx_paragraphs(section.footer.paragraphs, pii_items)
        redact_docx_tables(section.footer.tables, pii_items)

        add_docx_watermark_to_section(section, watermark_bytes)

    cleaned_path = create_temp_file_path(".docx")
    doc.save(cleaned_path)
    return cleaned_path


def make_watermark_overlay_pdf(
    page_width: float,
    page_height: float,
    watermark_bytes: bytes | None,
) -> io.BytesIO:
    overlay = io.BytesIO()
    c = rl_canvas.Canvas(overlay, pagesize=(page_width, page_height))

    draw_angled_watermark(c, page_width, page_height, watermark_bytes)

    c.showPage()
    c.save()

    overlay.seek(0)
    return overlay


def add_angled_watermark_to_pdf(
    pdf_stream: io.BytesIO,
    watermark_bytes: bytes | None,
) -> io.BytesIO:
    if not watermark_bytes and not os.path.exists(LOGO_PATH):
        pdf_stream.seek(0)
        return pdf_stream

    pdf_stream.seek(0)
    doc = fitz.open(stream=pdf_stream.read(), filetype="pdf")

    for page in doc:
        overlay_stream = make_watermark_overlay_pdf(
            page.rect.width,
            page.rect.height,
            watermark_bytes,
        )
        overlay_doc = fitz.open(stream=overlay_stream.read(), filetype="pdf")

        # overlay=False keeps it behind the page content
        page.show_pdf_page(page.rect, overlay_doc, 0, overlay=False)
        overlay_doc.close()

    output = io.BytesIO()
    doc.save(output)
    output.seek(0)
    doc.close()
    return output

def build_docx_watermark_stream(watermark_bytes: bytes | None) -> io.BytesIO | None:
    if watermark_bytes:
        img = Image.open(io.BytesIO(watermark_bytes)).convert("RGBA")
    elif os.path.exists(LOGO_PATH):
        img = Image.open(LOGO_PATH).convert("RGBA")
    else:
        return None

    r, g, b, alpha = img.split()
    grey = Image.merge("RGB", (r, g, b)).convert("L")
    grey_rgb = Image.merge("RGB", (grey, grey, grey))

    faint_alpha = alpha.point(lambda px: int(px * 0.18))
    final_img = Image.merge("RGBA", (*grey_rgb.split(), faint_alpha))

    output = io.BytesIO()
    final_img.save(output, format="PNG")
    output.seek(0)
    return output


def add_docx_watermark_to_section(section, watermark_bytes: bytes | None) -> None:
    watermark_stream = build_docx_watermark_stream(watermark_bytes)
    if watermark_stream is None:
        return

    header = section.header
    if header.is_linked_to_previous:
        header.is_linked_to_previous = False

    paragraph = header.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER

    run = paragraph.add_run()
    run.add_picture(watermark_stream, width=Inches(5.8))


def create_hashed_password(password:str):
    return pwd_context.hash(password)



def verify_hashed_password(password_send:str,password_hashed:str):
  return  pwd_context.verify(password_send,password_hashed)


def build_blob_sas_url(blob_url: str, download_name: str | None = None, inline: bool = False) -> str:
    account_name = os.getenv("AZURE_ACCOUNT_NAME")
    account_key = os.getenv("ACCOUNT_KEY")

    if not blob_url:
        raise HTTPException(status_code=400, detail="Missing blob URL")

    clean_url = blob_url.split("?", 1)[0]
    parsed = urlparse(clean_url)

    path_parts = parsed.path.lstrip("/").split("/", 1)
    if len(path_parts) != 2:
        raise HTTPException(status_code=400, detail="Invalid Azure blob URL stored in database")

    container_name, blob_name = path_parts

    start = datetime.now(timezone.utc) - timedelta(minutes=5)
    expiry = datetime.now(timezone.utc) + timedelta(minutes=10)

    sas = generate_blob_sas(
        account_name=account_name,
        container_name=container_name,
        blob_name=blob_name,
        account_key=account_key,
        permission=BlobSasPermissions(read=True),
        start=start,
        expiry=expiry,
        protocol="https",
        content_disposition=(
            f'inline; filename="{download_name}"'
            if inline and download_name
            else f'attachment; filename="{download_name}"'
            if download_name
            else None
        ),
    )

    return f"{clean_url}?{sas}"





#Route

@app.post("/logout")
async def logout(current_user=Depends(get_current_user)):
    user_id = current_user["user_id"]

    try:
        with psycopg.connect(
            dbname=os.getenv("POSTGRES_DATABASE"),
            user=os.getenv("POSTGRES_USER"),
            password=os.getenv("POSTGRES_PASSWORD"),
            host=os.getenv("POSTGRES_HOST"),
            port=os.getenv("POSTGRES_PORT"),
            sslmode="require",
        ) as dbConnection:
            with dbConnection.cursor() as cur:
                cur.execute(
                    "UPDATE profile_parsing_users SET auth_tkn = NULL WHERE id = %s",
                    (user_id,)
                )
                dbConnection.commit()

        return {"message": "Logged out successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/resumes")
async def get_user_resumes(current_user=Depends(get_current_user)):
    user_id=current_user['user_id']

    try:
        with psycopg.connect(dbname=os.getenv("POSTGRES_DATABASE"),
            user=os.getenv("POSTGRES_USER"),
            password=os.getenv("POSTGRES_PASSWORD"),
            host=os.getenv("POSTGRES_HOST"),
            port=os.getenv("POSTGRES_PORT"),
            sslmode="require") as dbConnection:
            with dbConnection.cursor() as cur:
                cur.execute('SELECT id,masked_resumes,unmasked_resumes FROM profile_parsing_resumes WHERE user_id=%s ORDER BY id DESC',(user_id,))
                rows=cur.fetchall()
    except Exception as e:
        raise HTTPException(status_code=500,detail=str(e)) 

    resumes = []

    for row in rows:
     resume_id = row[0]
     masked_url = row[2]
     unmasked_url = row[1]

     masked_name = os.path.basename(urlparse(masked_url.split("?", 1)[0]).path)
     unmasked_name = os.path.basename(urlparse(unmasked_url.split("?", 1)[0]).path)

     resumes.append({
        "id": resume_id,

        "masked_resumes": masked_url,
        "unmasked_resumes": unmasked_url,

        "masked_file_name": masked_name,
        "unmasked_file_name": unmasked_name,

        "masked_preview_url": build_blob_sas_url(
            masked_url,
            download_name=masked_name,
            inline=True,
        ),
        "masked_download_url": build_blob_sas_url(
            masked_url,
            download_name=masked_name,
            inline=False,
        ),

        "unmasked_preview_url": build_blob_sas_url(
            unmasked_url,
            download_name=unmasked_name,
            inline=True,
        ),
        "unmasked_download_url": build_blob_sas_url(
            unmasked_url,
            download_name=unmasked_name,
            inline=False,
        ),
    })

    return {"resumes": resumes}
         


@app.post("/parse")
async def parse_resume(file: UploadFile = File(...),imageSend:UploadFile| None=File(None),current_user = Depends(get_current_user)):
    user_id=current_user["user_id"]
    contents = await file.read()
    filename = file.filename or ""
    watermark=await imageSend.read() if imageSend else None

    is_pdf = filename.lower().endswith(".pdf")
    is_docx = filename.lower().endswith(".docx")

    if not is_pdf and not is_docx:
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload a PDF or DOCX.")
    
    content_type = (
    "application/pdf"
    if is_pdf
    else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
         )

    unmasked_blob_name = build_unmasked_blob_name(user_id, filename)
    unmasked_url = upload_bytes_to_container(
     UNMASKED_CONTAINER,
     unmasked_blob_name,
     contents,
     content_type,
    )


    # Write temp file
    tmp_path = create_temp_file_path(".pdf" if is_pdf else ".docx")
    with open(tmp_path, "wb") as f:
        f.write(contents)

    cleaned_docx_path=None

    try:
        # Extract text via unstructured
        if is_pdf:
            elements = partition(filename=tmp_path)
        else:
            elements = partition_docx(filename=tmp_path)

        text = "\n".join([el.text for el in elements if hasattr(el, "text") and el.text])

        #Extract PII
        name   = extract_name(text)
        email  = extract_email(text)
        phone  = extract_phone(text)
        links  = extract_links(text)

        pii_items = [i for i in ([name, email, phone] + links) if i]

                #Clean text
        cleaned_text = clean_text(text, pii_items)

        if is_pdf:
            output_stream = rebuild_pdf_with_reportlab(cleaned_text, watermark)
            media_type = "application/pdf"
            download_name = "redacted_rebuilt.pdf"
        else:
            watermark_bytes = watermark if watermark else None
            cleaned_docx_path = redact_docx_file(tmp_path, pii_items, watermark_bytes)

            with open(cleaned_docx_path, "rb") as f:
                output_stream = io.BytesIO(f.read())

            output_stream.seek(0)
            media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            download_name = "redacted_rebuilt.docx"


        if is_pdf:
           masked_bytes = output_stream.getvalue()
        else:
          with open(cleaned_docx_path, "rb") as f:
           masked_bytes = f.read()

        masked_blob_name = build_masked_blob_name(user_id, filename)
        masked_url = upload_bytes_to_container(
           MASKED_CONTAINER,
           masked_blob_name,
           masked_bytes,
           content_type,
               )
        download_name = os.path.basename(masked_blob_name)

        resume_row_id = insert_resume_urls(user_id, masked_url, unmasked_url)
   

        return StreamingResponse(
            output_stream,
            media_type=media_type,
            headers={
                "Content-Disposition": f"attachment; filename={download_name}"
            },
        )


    except Exception as e:
        print("Error occurred:", e)
        raise HTTPException(status_code=500, detail=str(e))

    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

        if cleaned_docx_path and os.path.exists(cleaned_docx_path):
            os.remove(cleaned_docx_path)

@app.post('/login')
async def login_into_account(email: EmailStr = Form(...), password: str = Form(...)):
    try:
        with psycopg.connect(
            dbname=os.getenv("POSTGRES_DATABASE"),
            user=os.getenv("POSTGRES_USER"),
            password=os.getenv("POSTGRES_PASSWORD"),
            host=os.getenv("POSTGRES_HOST"),
            port=os.getenv("POSTGRES_PORT"),
            sslmode="require",
        ) as dbConnection:

            with dbConnection.cursor() as cur:
                cur.execute(
                    "SELECT id,email,password FROM profile_parsing_users WHERE email = %s",
                    (email,)
                )
                user = cur.fetchone()

            if not user:
                raise HTTPException(status_code=401, detail='Invalid email')

            user_id, email_of_user, password_of_user = user

            if not verify_hashed_password(password, password_of_user):
                raise HTTPException(status_code=401, detail='Invalid password')

            token = create_access_token(user_id, email_of_user)

            with dbConnection.cursor() as cur:
                cur.execute(
                    "UPDATE profile_parsing_users SET auth_tkn = %s WHERE id = %s",
                    (token, user_id),
                )
            dbConnection.commit()

            return {
                "access_token": token,
                "token_type": "bearer",
                "user_id": user_id,
            }

    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

 
 
@app.post("/signup")
async def createAccount(name:str=Form(...),email:EmailStr=Form(...),phone:str=Form(...),password:str=Form(...),image:UploadFile=File(None)):
    try:
        with psycopg.connect(
            dbname=os.getenv("POSTGRES_DATABASE"),
            user=os.getenv("POSTGRES_USER"),
            password=os.getenv("POSTGRES_PASSWORD"),
            host=os.getenv("POSTGRES_HOST"),
            port=os.getenv("POSTGRES_PORT"),
            sslmode="require",
        ) as dbConnection:
            with dbConnection.cursor() as cur:
                cur.execute(
                    "SELECT name,email,phone FROM profile_parsing_users WHERE email=%s OR phone=%s",
                    (email, phone)
                )
                user = cur.fetchone()

                if user:
                    raise HTTPException(status_code=409, detail="Credentials already taken")
                
                print("PASSWORD:", password)
                print("TYPE:", type(password))
                print("LEN:", len(password.encode()))

                hashed_password = create_hashed_password(password)
                image_path = None

                cur.execute(
                    "INSERT INTO profile_parsing_users(name,email,phone,password,image) VALUES(%s,%s,%s,%s,%s) RETURNING id",
                    (name, email, phone, hashed_password, image_path)
                )
                user_id=cur.fetchone()[0]
                token = create_access_token(user_id, email)

                cur.execute(
                 "UPDATE profile_parsing_users SET auth_tkn = %s WHERE id = %s",
                  (token, user_id),
                     )
                dbConnection.commit()

        return {
    "message": "Account Created",
    "access_token": token,
    "token_type": "bearer",
    "user_id": user_id,
}


    except Exception as e:
     print("SIGNUP ERROR:", repr(e))
     raise HTTPException(status_code=500, detail=str(e))






@app.post("/parse-original")     
async def parseReconstruct(file:UploadFile=File(...),imageSend:UploadFile|None=File(None),current_user=Depends(get_current_user)):
    user_id=current_user['user_id']
    contents=await file.read()
    filename = file.filename or ""
    watermark=await imageSend.read() if imageSend else None

    is_pdf = filename.lower().endswith(".pdf")
    is_docx = filename.lower().endswith(".docx")

    if not is_pdf and not is_docx:
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload a PDF or DOCX.")
    
    content_type = (
    "application/pdf"
    if is_pdf
    else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
         )

    unmasked_blob_name = build_unmasked_blob_name(user_id, filename)
    unmasked_url = upload_bytes_to_container(
     UNMASKED_CONTAINER,
     unmasked_blob_name,
     contents,
     content_type,
    )

    tmp_path = create_temp_file_path(".pdf" if is_pdf else ".docx")
    with open(tmp_path, "wb") as f:
        f.write(contents)

    cleaned_docx_path = None

    try:
        watermark_bytes = watermark if watermark else None

        if is_pdf:
            elements = partition(filename=tmp_path)
        else:
            elements = partition_docx(filename=tmp_path)

        text = "\n".join([el.text for el in elements if hasattr(el, "text") and el.text])

        name = extract_name(text)
        email = extract_email(text)
        phone = extract_phone(text)
        links = extract_links(text)

        pii_items = [i for i in ([name, email, phone] + links) if i]


        if is_pdf:
            redacted_pdf = redact_pdf_file(tmp_path, pii_items)
            output_stream = add_angled_watermark_to_pdf(redacted_pdf, watermark_bytes)
            media_type = "application/pdf"
            download_name = "redacted_original.pdf"
        else:
            cleaned_docx_path = redact_docx_file(tmp_path, pii_items, watermark_bytes)

            with open(cleaned_docx_path, "rb") as f:
                output_stream = io.BytesIO(f.read())

            output_stream.seek(0)
            media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            download_name = "redacted_original.docx"

        if is_pdf:
           masked_bytes = output_stream.getvalue()
        else:
          with open(cleaned_docx_path, "rb") as f:
           masked_bytes = f.read()

        masked_blob_name = build_masked_blob_name(user_id, filename)
        masked_url = upload_bytes_to_container(
           MASKED_CONTAINER,
           masked_blob_name,
           masked_bytes,
           content_type,
               )
        download_name = os.path.basename(masked_blob_name)

        resume_row_id = insert_resume_urls(user_id, masked_url, unmasked_url)    

        return StreamingResponse(
            output_stream,
            media_type=media_type,
            headers={
                "Content-Disposition": f"attachment; filename={download_name}"
            },
        )
    
        
    except Exception as e:
        print("Error occured", e)
        raise HTTPException(status_code=500, detail=str(e))

    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

        if cleaned_docx_path and os.path.exists(cleaned_docx_path):
            os.remove(cleaned_docx_path)


     

       
