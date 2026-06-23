# 🎓 CampusIQ

> AI-powered campus intelligence platform that transforms the student experience through intelligent job matching, adaptive quiz generation, attendance tracking, mentorship connections, and academic analytics.

[![CI/CD](https://github.com/your-org/campusiq/actions/workflows/ci.yml/badge.svg)](https://github.com/your-org/campusiq/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green.svg)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)](https://python.org/)

---

## 📐 Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CAMPUSIQ PLATFORM                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────┐     ┌──────────────────┐     ┌────────────────┐  │
│  │   Frontend   │────▶│   Backend API    │────▶│   ML Service   │  │
│  │  React/Vite  │     │  Node/Express    │     │  FastAPI/Python │  │
│  │  Port: 3000  │     │  Port: 5000      │     │  Port: 8000    │  │
│  └──────────────┘     └────────┬─────────┘     └────────────────┘  │
│                                 │                        │           │
│                                 │                        │           │
│                                 ▼                        ▼           │
│                        ┌──────────────┐        ┌────────────────┐  │
│                        │    MySQL     │        │  Model Cache   │  │
│                        │   8.0       │        │  (spaCy, SBERT)│  │
│                        │  Port: 3306  │        │                │  │
│                        └──────────────┘        └────────────────┘  │
│                                                                      │
├─────────────────────────────────────────────────────────────────────┤
│                      Docker Compose Network                          │
└─────────────────────────────────────────────────────────────────────┘
```

### Request Flow

```
Client Request → Frontend (React SPA)
                    ↓
              Backend API (Express)
              ├── Auth middleware (JWT)
              ├── Route handlers
              ├── MySQL queries
              └── ML Service calls (HTTP)
                       ↓
                 ML Service (FastAPI)
                 ├── Resume parsing (spaCy)
                 ├── Job matching (SBERT embeddings)
                 ├── Quiz generation (NLI)
                 ├── Q&A similarity search
                 └── Attendance predictions
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18, Vite, TailwindCSS, React Query | SPA with responsive UI |
| **Backend** | Node.js 20, Express, Knex.js | REST API, auth, business logic |
| **ML Service** | Python 3.11, FastAPI, spaCy, Sentence-Transformers | NLP, embeddings, predictions |
| **Database** | MySQL 8.0 | Relational data storage |
| **Infrastructure** | Docker, Docker Compose, GitHub Actions | Containerization, CI/CD |

---

## ✨ Features

- **🎯 Smart Job Matching** — Resume parsing + semantic similarity to match students with relevant opportunities
- **📝 AI Quiz Generation** — NLI-based question generation with adaptive difficulty and spaced repetition flashcards
- **📊 Attendance Tracking** — Subject-wise attendance with predictions and shortage alerts
- **👨‍🏫 Mentorship Platform** — Connect students with industry mentors, schedule sessions
- **❓ Q&A Forum** — Semantic search-powered academic Q&A with upvoting
- **📈 Academic Analytics** — Marks tracking, GPA calculation, performance trends
- **🔔 Smart Alerts** — Attendance warnings, job deadlines, mentor availability

---

## 🚀 Quick Start

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) (v20.10+)
- [Docker Compose](https://docs.docker.com/compose/install/) (v2.0+)

### One-Command Launch

```bash
# Clone the repository
git clone https://github.com/your-org/campusiq.git
cd campusiq

# Copy environment template
cp .env.example .env

# Launch all services
docker-compose up --build
```

Once running:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **ML Service**: http://localhost:8000/docs (Swagger UI)
- **MySQL**: localhost:3306

### Default Credentials (Development)

| User | Email | Password |
|------|-------|----------|
| Admin | admin@campusiq.com | admin123 |
| Student | john.doe@university.edu | password123 |

---

## 🔧 Manual Setup (Development)

### 1. Database

```bash
# Start MySQL (or use local installation)
docker-compose up mysql -d

# Wait for health check to pass
docker-compose exec mysql mysqladmin ping -h localhost -u root -prootpassword
```

### 2. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run migrate
npm run seed
npm run dev    # Starts on port 5000
```

### 3. ML Service

```bash
cd ml-service
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m spacy download en_core_web_md
uvicorn app.main:app --reload --port 8000
```

### 4. Frontend

```bash
cd frontend
npm install
npm run dev    # Starts on port 3000
```

---

## 📡 API Documentation

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login (returns JWT) |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/auth/verify/:token` | Verify email |
| POST | `/api/auth/logout` | Invalidate refresh token |

### Users & Profile

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users/me` | Get current user profile |
| PUT | `/api/users/me` | Update profile |
| POST | `/api/users/me/resume` | Upload resume (triggers ML parsing) |
| GET | `/api/users/me/dashboard` | Aggregated dashboard data |

### Jobs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/jobs` | List jobs (paginated, filterable) |
| GET | `/api/jobs/recommended` | AI-matched jobs for user |
| GET | `/api/jobs/:id` | Job details |
| POST | `/api/jobs/:id/apply` | Apply to job |
| GET | `/api/applications` | User's applications |

### Attendance

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/attendance` | Attendance summary |
| POST | `/api/attendance/mark` | Mark attendance |
| GET | `/api/attendance/subjects/:id` | Subject-wise attendance |
| GET | `/api/attendance/predictions` | Shortage predictions |

### Quiz & Flashcards

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/quiz/generate` | Generate quiz from topic |
| POST | `/api/quiz/sessions` | Start quiz session |
| PUT | `/api/quiz/sessions/:id` | Submit answers |
| GET | `/api/flashcards` | Due flashcards (spaced repetition) |
| PUT | `/api/flashcards/:id/review` | Update flashcard after review |

### Mentorship

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/mentors` | Browse mentors |
| POST | `/api/mentors/sessions` | Book a session |
| PUT | `/api/mentors/sessions/:id` | Update session status |

### Q&A Forum

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/qa` | List questions |
| POST | `/api/qa` | Post question |
| POST | `/api/qa/:id/answers` | Answer a question |
| GET | `/api/qa/search` | Semantic search |

### ML Service Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/parse-resume` | Extract skills/info from resume |
| POST | `/embed-text` | Generate text embedding |
| POST | `/match-jobs` | Compute job-profile similarity |
| POST | `/generate-questions` | NLI-based question generation |
| POST | `/compute-similarity` | Cosine similarity between texts |
| GET | `/health` | Service health check |

---

## 🏗️ Project Structure

```
campusiq/
├── docker-compose.yml          # Multi-service orchestration
├── package.json                # Root workspace config
├── .env.example                # Environment template
├── .gitignore                  # Git ignore rules
├── README.md                   # This file
│
├── db/
│   ├── init.sql                # Database schema
│   └── seed.sql                # Sample data
│
├── backend/
│   ├── Dockerfile              # Multi-stage Node build
│   ├── package.json
│   └── src/
│       ├── index.js            # Entry point
│       ├── config/             # DB, auth, app config
│       ├── middleware/         # Auth, validation, error handling
│       ├── routes/             # Express route definitions
│       ├── controllers/        # Request handlers
│       ├── models/             # Knex models
│       ├── services/           # Business logic
│       └── utils/              # Helpers
│
├── ml-service/
│   ├── Dockerfile              # Python ML build
│   ├── requirements.txt
│   └── app/
│       ├── main.py             # FastAPI app
│       ├── routers/            # API endpoints
│       ├── services/           # ML logic
│       └── models/             # Pydantic schemas
│
├── frontend/
│   ├── Dockerfile              # Multi-stage Vite build
│   ├── nginx.conf              # Production server config
│   ├── package.json
│   └── src/
│       ├── main.jsx            # Entry point
│       ├── App.jsx             # Root component
│       ├── components/         # Reusable UI
│       ├── pages/              # Route pages
│       ├── hooks/              # Custom hooks
│       ├── services/           # API clients
│       └── store/              # State management
│
└── .github/
    └── workflows/
        └── ci.yml              # GitHub Actions pipeline
```

---

## 🚢 Deployment Guide

### Production with Docker Compose

```bash
# Set production environment
export NODE_ENV=production
export BUILD_TARGET=production
export FRONTEND_TARGET=production

# Update .env with production values
vim .env

# Deploy
docker-compose -f docker-compose.yml up --build -d
```

### Cloud Deployment (AWS/GCP/Azure)

1. **Database**: Use managed MySQL (RDS, Cloud SQL, Azure Database)
2. **Backend**: Deploy as container to ECS/Cloud Run/Container Apps
3. **ML Service**: Deploy with GPU instance if needed, or CPU with model caching
4. **Frontend**: Deploy to CDN (CloudFront, Cloud CDN) with nginx

### Environment Variables for Production

```bash
# Critical — change these!
JWT_SECRET=<generate-256-bit-random-string>
MYSQL_ROOT_PASSWORD=<strong-password>
MYSQL_PASSWORD=<strong-password>
NODE_ENV=production
CORS_ORIGIN=https://your-domain.com
```

### SSL/TLS

For production, add a reverse proxy (Traefik/Nginx) with Let's Encrypt:

```yaml
# Add to docker-compose.prod.yml
services:
  traefik:
    image: traefik:v2.10
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./traefik/acme.json:/acme.json
```

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Backend unit tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# ML service tests
cd ml-service && pytest tests/ -v --cov=app

# Integration tests (requires running services)
npm run test:integration
```

---

## 🤝 Contributing

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m 'feat: add amazing feature'`
4. **Push** to the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

### Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` — New feature
- `fix:` — Bug fix
- `docs:` — Documentation
- `style:` — Formatting (no code change)
- `refactor:` — Code restructuring
- `test:` — Adding tests
- `chore:` — Maintenance

### Code Style

- **Backend**: ESLint + Prettier (Node.js)
- **Frontend**: ESLint + Prettier (React)
- **ML Service**: Ruff + Black (Python)

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [spaCy](https://spacy.io/) — NLP processing
- [Sentence-Transformers](https://www.sbert.net/) — Semantic embeddings
- [Vite](https://vitejs.dev/) — Frontend tooling
- [FastAPI](https://fastapi.tiangolo.com/) — ML service framework

---

<p align="center">
  Built with ❤️ for students, by students
</p>
