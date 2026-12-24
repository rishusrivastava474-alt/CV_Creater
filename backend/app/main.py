import io, os, re, json, base64
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import or_
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Image as RLImage
from xml.sax.saxutils import escape
from .database import Base, engine, get_db
from .models import Candidate, ExportRecord
from .schemas import CandidateCreate, CandidateUpdate, CandidateOut, ResumePDFRequest

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Medical CV Resume Builder API", version="2.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_origin_regex=r"https://.*\.onrender\.com",
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
)

def normalize_qualifications(value):
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    parts = [x.strip() for x in str(value or "").split(",") if x.strip()]
    # Repair old records where MBBS was accidentally split into individual letters.
    if len(parts) > 1 and all(len(x) == 1 for x in parts):
        joined = "".join(parts).upper()
        if joined in {"MBBS", "MDMS", "DM", "MCH"}:
            return [joined]
    return parts

def safe_details(value):
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}
    return {}


@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db)):
    return {
        "total_candidates": db.query(Candidate).count(),
        "resumes_generated": db.query(ExportRecord).count(),
        "saved_templates": 8,
        "recent_exports": []
    }

def serialize_candidate(c):
    return {
        "id": c.id, "name": c.name, "address": c.address or "",
        "contact_number": c.contact_number, "email_id": c.email_id,
        "qualification": ", ".join(normalize_qualifications(c.qualification)),
        "qualification_details": safe_details(c.qualification_details),
        "languages_known": c.languages_known or "",
        "registration_number": c.registration_number or ""
    }

@app.get("/api/candidates", response_model=list[CandidateOut])
def list_candidates(search: str = "", db: Session = Depends(get_db)):
    q = db.query(Candidate)
    if search.strip():
        term = f"%{search.strip()}%"
        q = q.filter(or_(Candidate.name.ilike(term), Candidate.contact_number.ilike(term),
                         Candidate.email_id.ilike(term), Candidate.registration_number.ilike(term)))
    return [serialize_candidate(c) for c in q.order_by(Candidate.id.desc()).all()]

@app.post("/api/candidates", response_model=CandidateOut, status_code=201)
def create_candidate(payload: CandidateCreate, db: Session = Depends(get_db)):
    data = payload.model_dump()
    data["qualification"] = ", ".join(data["qualification"])
    c = Candidate(**data)
    db.add(c); db.commit(); db.refresh(c)
    return serialize_candidate(c)

@app.put("/api/candidates/{candidate_id}", response_model=CandidateOut)
def update_candidate(candidate_id: int, payload: CandidateUpdate, db: Session = Depends(get_db)):
    c = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not c:
        raise HTTPException(404, "Candidate not found.")
    data = payload.model_dump()
    data["qualification"] = ", ".join(data["qualification"])
    for key, value in data.items():
        setattr(c, key, value)
    db.commit(); db.refresh(c)
    return serialize_candidate(c)

@app.delete("/api/candidates/{candidate_id}")
def delete_candidate(candidate_id: int, db: Session = Depends(get_db)):
    c = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not c:
        raise HTTPException(404, "Candidate not found.")
    db.delete(c); db.commit()
    return {"message": "Candidate deleted."}


def draw_logo_watermark(canvas, doc):
    """Draw the Space Consultant logo watermark on every generated PDF page."""
    logo_file = os.path.join(
        os.path.dirname(__file__),
        "assets",
        "space_consultant_watermark.png"
    )
    if not os.path.isfile(logo_file):
        # Fallback to the original logo if the translucent asset is missing.
        logo_file = os.path.join(
            os.path.dirname(__file__),
            "assets",
            "space_consultant_logo.png"
        )
    if not os.path.isfile(logo_file):
        print(f"WARNING: CV watermark logo not found: {logo_file}")
        return

    canvas.saveState()
    page_w, page_h = A4
    img_w, img_h = ImageReader(logo_file).getSize()

    # Large central watermark, kept translucent by the PNG asset.
    max_w = 105 * mm
    max_h = 105 * mm
    scale = min(max_w / img_w, max_h / img_h)
    draw_w = img_w * scale
    draw_h = img_h * scale

    canvas.drawImage(
        ImageReader(logo_file),
        (page_w - draw_w) / 2,
        (page_h - draw_h) / 2,
        width=draw_w,
        height=draw_h,
        preserveAspectRatio=True,
        mask="auto"
    )
    canvas.restoreState()


@app.post("/api/resumes/pdf")
def generate_resume(payload: ResumePDFRequest, db: Session = Depends(get_db)):
    candidate = db.query(Candidate).filter(Candidate.id == payload.candidate_id).first()
    if not candidate:
        raise HTTPException(404, "Candidate not found.")
    template_name = payload.template_name
    palette = {
        "Modern Medical": colors.HexColor("#167f82"),
        "Classic Professional": colors.HexColor("#25364a"),
        "Minimal": colors.HexColor("#327568"),
        "Elegant Blue": colors.HexColor("#3d72a4"),
        "Executive Navy": colors.HexColor("#183653"),
        "Clinical Teal": colors.HexColor("#07847d"),
        "Academic CV": colors.HexColor("#465c72"),
        "Corporate Grey": colors.HexColor("#596675")
    }
    if template_name not in palette:
        raise HTTPException(400, "Invalid resume template.")
    accent = palette[template_name]
    quals = normalize_qualifications(candidate.qualification)
    details = safe_details(candidate.qualification_details)
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=19*mm, leftMargin=19*mm,
                            topMargin=17*mm, bottomMargin=17*mm,
                            title=f"{candidate.name} - Medical CV", author="MedCV Studio")
    styles = getSampleStyleSheet()
    name_style = ParagraphStyle("CVName", parent=styles["Title"], fontName="Helvetica-Bold",
                                fontSize=23, leading=28, textColor=colors.HexColor("#203348"), spaceAfter=4)
    role_style = ParagraphStyle("CVRole", parent=styles["Normal"], fontSize=10, leading=14,
                                textColor=accent, spaceAfter=10)
    contact_style = ParagraphStyle("Contact", parent=styles["Normal"], fontSize=8.5, leading=12,
                                   textColor=colors.HexColor("#526273"))
    heading = ParagraphStyle("Section", parent=styles["Heading2"], fontSize=10.5, leading=14,
                             textColor=accent, spaceBefore=14, spaceAfter=6, fontName="Helvetica-Bold")
    body = ParagraphStyle("BodyCV", parent=styles["BodyText"], fontSize=9.3, leading=14,
                          textColor=colors.HexColor("#344456"), spaceAfter=4)
    small = ParagraphStyle("SmallCV", parent=body, fontSize=8.5, textColor=colors.HexColor("#647487"))
    safe = lambda x: escape(str(x or "")).replace("\n", "<br/>")
    cv_extra = details.get("_cv", {}) if isinstance(details.get("_cv", {}), dict) else {}
    specialization = safe(cv_extra.get("specialization", ""))
    story = [
        Paragraph("CURRICULUM VITAE", ParagraphStyle("CVLabel", parent=small, textColor=accent, fontName="Helvetica-Bold", fontSize=8, spaceAfter=5))
    ]
    # All eight templates share the same reference-style header hierarchy:
    # doctor name, specialization, then qualification / additional degrees.
    degree = str(cv_extra.get("degree") or "").strip()
    photo_data = str(cv_extra.get("photo") or "").strip()
    qualification_line = "  •  ".join(safe(q) for q in quals) + (" &nbsp; · &nbsp; " + safe(degree) if degree else "") or "Medical Professional"
    heading_content = [Paragraph(safe(candidate.name), name_style)]
    if specialization:
        heading_content.append(Paragraph(specialization, ParagraphStyle(
            "CVSpecialization", parent=role_style, fontName="Helvetica-Bold",
            fontSize=11.5, leading=15, textColor=accent, spaceAfter=4
        )))
    heading_content.append(Paragraph(qualification_line, role_style))
    photo_flowable = None
    if photo_data.startswith("data:image/") and "," in photo_data:
        try:
            raw_photo = base64.b64decode(photo_data.split(",", 1)[1], validate=True)
            photo_flowable = RLImage(io.BytesIO(raw_photo), width=27*mm, height=33*mm, kind="proportional")
        except Exception:
            photo_flowable = None
    if photo_flowable:
        header_table = Table([[heading_content, photo_flowable]], colWidths=[145*mm, 27*mm])
        header_table.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"), ("ALIGN", (1, 0), (1, 0), "RIGHT"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)
        ]))
        story.append(header_table)
    else:
        story.extend(heading_content)
    story.append(HRFlowable(width="100%", thickness=1.3, color=accent, spaceAfter=10))
    contacts = [candidate.address, candidate.contact_number, candidate.email_id]
    contacts = [safe(x) for x in contacts if x]
    if contacts:
        story.extend([Paragraph(" &nbsp;&nbsp; | &nbsp;&nbsp; ".join(contacts), contact_style), Spacer(1, 8)])

    def add_text_section(title, value, bullet=False):
        value = str(value or "").strip()
        if not value:
            return
        story.append(Paragraph(title.upper(), heading))
        lines = [line.strip() for line in value.splitlines() if line.strip()]
        for line in lines:
            if bullet and not line.startswith(("•", "-", "–")):
                line = "• " + line
            story.append(Paragraph(safe(line), body))

    add_text_section("Professional Summary", cv_extra.get("professional_summary"))
    add_text_section("Core Surgical Competencies", cv_extra.get("core_competencies"), bullet=True)

    skills = cv_extra.get("skills", [])
    if isinstance(skills, list):
        skills = [item for item in skills if isinstance(item, dict) and str(item.get("name") or "").strip()]
    else:
        skills = []
    if skills:
        story.append(Paragraph("CLINICAL / PROCEDURAL SKILLS", heading))
        skill_rows = [[Paragraph("<b>Skill</b>", body), Paragraph("<b>Proficiency level</b>", body)]]
        for item in skills:
            skill_rows.append([Paragraph(safe(item.get("name")), body), Paragraph(safe(item.get("proficiency") or "Not handled"), body)])
        skill_table = Table(skill_rows, colWidths=[85*mm, 87*mm], repeatRows=1, hAlign="LEFT")
        skill_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eaf1f4")),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#d7e0e5")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 7), ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)
        ]))
        story.append(skill_table)

    if str(cv_extra.get("experience") or "").strip():
        add_text_section("Professional Experience", cv_extra.get("experience"))

    story.append(Paragraph("EDUCATION &amp; QUALIFICATIONS", heading))
    for q in quals:
        item = details.get(q, {}) or {}
        title = safe(q)
        college = safe(item.get("college", ""))
        specialization_detail = safe(item.get("specialization", ""))
        year = safe(item.get("year", ""))
        story.append(Paragraph(f"<b>{title}</b>{(' &nbsp; | &nbsp; ' + specialization_detail) if specialization_detail else ''}{(' &nbsp; | &nbsp; ' + year) if year else ''}", body))
        if college:
            story.append(Paragraph(college, small))
        story.append(Spacer(1, 4))

    add_text_section("Research & Publications", cv_extra.get("research_publications"), bullet=True)
    add_text_section("Paper & Poster Presentations", cv_extra.get("presentations"), bullet=True)
    add_text_section("Workshops, Fellowships & CME", cv_extra.get("workshops"), bullet=True)
    add_text_section("Outreach & Social Activities", cv_extra.get("outreach"), bullet=True)

    additional = []
    if candidate.registration_number:
        additional.append(("Medical Registration", candidate.registration_number))
    if candidate.languages_known:
        additional.append(("Languages", candidate.languages_known))
    personal = str(cv_extra.get("personal_details") or "").strip()
    if personal:
        additional.append(("Personal Details", personal))
    if additional:
        story.append(Paragraph("PERSONAL &amp; ADDITIONAL DETAILS", heading))
        for label, value in additional:
            story.append(Paragraph(f"<b>{safe(label)}:</b> {safe(value)}", body))

    add_text_section("References", cv_extra.get("references"), bullet=True)
    doc.build(story, onFirstPage=draw_logo_watermark, onLaterPages=draw_logo_watermark)
    buffer.seek(0)
    filename = re.sub(r"[^A-Za-z0-9_-]+", "_", candidate.name).strip("_") + "_CV.pdf"
    db.add(ExportRecord(filename=filename, template_name=template_name, candidate_count=1))
    db.commit()
    return StreamingResponse(buffer, media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'})
