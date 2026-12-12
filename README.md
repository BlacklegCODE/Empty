# GapGuru — AI-Powered Personalised Learning Platform with MINDTRACE

**Product Promise:** *Understand the thinking. Transform the learning.*

GapGuru is a 24-hour hackathon MVP for college and university students, featuring diagnostic assessments, skill-gap insights, a multilingual AI tutor (`en`, `hi`, `mr`), and **MINDTRACE**—an evidence-based misconception detection, challenge, teach-back, and transfer verification loop.

## Repository Structure

```text
├── apps/
│   ├── web/    # Next.js App Router (TypeScript, Tailwind CSS, shadcn/ui)
│   └── api/    # FastAPI (Python, Pydantic, SQLAlchemy 2.x, Alembic, Gemini)
├── docs/       # PRD, SRS, architecture decisions, and implementation status
└── .github/    # CI workflows
```

## Quick Start

### Backend (`apps/api`)
1. `cd apps/api`
2. Create a virtual environment and install dependencies:
   ```bash
   python -m venv .venv
   # Windows PowerShell: .venv\Scripts\Activate.ps1
   pip install -e ".[dev]"
   ```
3. Copy `.env.example` to `.env` and fill in Supabase and Gemini credentials.
4. Run API:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
5. Run tests:
   ```bash
   pytest
   ```

### Frontend (`apps/web`)
1. `cd apps/web`
2. Copy `.env.example` to `.env.local` and fill in public Supabase & API URLs.
3. Install dependencies and start dev server:
   ```bash
   npm install
   npm run dev
   ```

   

## Specifications
- [SRS_GapGuru_Final.md](docs/SRS_GapGuru_Final.md) — 24-hour execution specification
- [PRD_GapGuru_Final.md](docs/PRD_GapGuru_Final.md) — Product requirements
- [agents_hackthon.md](agents_hackthon.md) — Team & agent execution rules
