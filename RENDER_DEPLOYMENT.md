# Render deployment — Medical CV Resume Builder

## Deploy with Blueprint (recommended)
1. Push this entire project folder to a GitHub repository. Keep `render.yaml` at the repository root.
2. In Render, choose **New + → Blueprint**, connect the GitHub repository, and apply the blueprint.
3. Blueprint creates `medical-cv-api`, `medical-cv-frontend`, and `medical-cv-db`.
4. After deployment, open the frontend URL. API requests are configured to use `https://medical-cv-api.onrender.com/api`.

## Important production notes
- The project uses Render PostgreSQL via `DATABASE_URL`; SQLite is only the local fallback.
- The frontend is a static Vite site. The backend is a Python FastAPI web service.
- CORS allows Render-hosted frontend origins and local Vite development. If you rename services, update `VITE_API_URL` in the frontend service and `CORS_ORIGINS` in the backend service.
- Render free web services may spin down when idle, so the first request can take time. Free PostgreSQL availability, expiry, and storage limits can change; check the current Render dashboard before relying on it for production candidate data. For real recruitment records, use a paid persistent database and keep regular backups.
- The watermark PNGs are bundled in `backend/app/assets/` and are used by the PDF endpoint.

## Local run
Backend (from `backend/`):
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Frontend (from `frontend/`, second terminal):
```bash
npm install
npm run dev
```
Open `http://localhost:5173`.


## Neon PostgreSQL configuration
This Blueprint does not create a Render PostgreSQL database. In the `medical-cv-api` service, add `DATABASE_URL` using the Neon connection string from Neon Console → Connect. Keep the `?sslmode=require` parameter. Do not commit the connection string to GitHub.


## Use Neon PostgreSQL (not Render PostgreSQL)
1. Open Render Dashboard → `medical-cv-api` → Environment.
2. Set `DATABASE_URL` to the connection string copied from Neon Console → Connect. Include `sslmode=require`.
3. Save and redeploy the backend. The application reads `DATABASE_URL` from the Render environment; it does not hardcode a Render database URL.
4. Do not put the real connection string in GitHub or source files. If a database password has been shared publicly, rotate it in Neon and update the Render environment variable.


## Doctor CV format update
The CV layout now places Specialization/Department at the top, before the doctor's name, and supports professional summary, core competencies, experience, education, publications, presentations, workshops/CME, outreach, personal details and references. These additional sections are stored in the existing qualification_details JSON field under `_cv`; no database migration is required.


## Blank frontend screen fix
The frontend preview previously had a self-referencing `previewExtra` declaration. This caused a JavaScript ReferenceError during React render. The declaration is fixed in `frontend/src/App.jsx`. Redeploy the frontend after pushing this version.
