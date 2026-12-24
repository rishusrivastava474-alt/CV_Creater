# Medical CV Resume Builder

A React + Vite frontend and FastAPI backend for saving medical candidate details, previewing CVs with four templates, and downloading PDF resumes.

## Requirements
- Python 3.10–3.12 recommended
- Node.js 18+
- npm

## Backend (Windows)
Open a terminal in `backend`:

```bat
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API health check: http://127.0.0.1:8000/api/health
Swagger docs: http://127.0.0.1:8000/docs

SQLite database is created automatically as `backend/medical_cv.db`.

## Frontend
Open a second terminal in `frontend`:

```bat
npm install
npm run dev
```

Open http://localhost:5173

Vite proxies `/api` requests to the FastAPI server on port 8000.

## Features
- Candidate details: name, address, contact, email, qualification, languages, registration number
- MBBS, PG and SuperSpeciality education details
- Add, edit, delete and search candidates
- Four resume templates
- Live CV preview and PDF download
- Legacy qualification correction for records saved as `M, B, B, S`


## Education details display fix
The frontend now accepts `qualification_details` from the API as either a JSON object or JSON text. This fixes the issue where a saved college name was present in the API response but the preview showed the generic “College / University” placeholder.


## Branding watermark
Generated PDF CVs include the supplied Space Consultant logo as a subtle centered watermark on every page. The logo asset is stored at `backend/app/assets/space_consultant_logo.png`.


## Doctor CV format update
The CV layout now places Specialization/Department at the top, before the doctor's name, and supports professional summary, core competencies, experience, education, publications, presentations, workshops/CME, outreach, personal details and references. These additional sections are stored in the existing qualification_details JSON field under `_cv`; no database migration is required.
