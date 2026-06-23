"""
CampusIQ ML Service - Main Application Entry Point
===================================================
FastAPI application serving all ML pipelines for:
- InternMatch (resume parsing, fit scoring, embeddings)
- StudyBot (quiz generation, answer evaluation)
- AttendanceAI (timetable parsing, attendance prediction)
- MentorLink (mentor matching, QA search)
"""

import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from routers import fit_score, quiz_gen, attendance, mentor_match
from models.model_loader import ModelRegistry

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("campusiq-ml")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan handler.
    Models are loaded lazily on first request, but we initialize
    the registry here and optionally pre-warm critical models.
    """
    logger.info("🚀 CampusIQ ML Service starting up...")
    
    # Initialize model registry (singleton)
    registry = ModelRegistry()
    app.state.model_registry = registry
    
    # Optionally pre-warm the embedding model (most frequently used)
    prewarm = os.getenv("PREWARM_MODELS", "false").lower() == "true"
    if prewarm:
        logger.info("Pre-warming embedding model...")
        registry.get_embedding_model()
        logger.info("✅ Embedding model loaded")
    
    logger.info("✅ CampusIQ ML Service ready to serve requests")
    yield
    
    # Cleanup on shutdown
    logger.info("🛑 CampusIQ ML Service shutting down...")
    registry.cleanup()


# Create FastAPI application
app = FastAPI(
    title="CampusIQ ML Service",
    description=(
        "Unified ML backend for CampusIQ platform. "
        "Provides resume parsing, fit scoring, quiz generation, "
        "attendance prediction, and mentor matching capabilities."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS Configuration
ALLOWED_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://localhost:5173,http://localhost:8080"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(fit_score.router, tags=["InternMatch - Fit Scoring"])
app.include_router(quiz_gen.router, tags=["StudyBot - Quiz Generation"])
app.include_router(attendance.router, tags=["AttendanceAI - Attendance"])
app.include_router(mentor_match.router, tags=["MentorLink - Mentor Matching"])


# ──────────────────────────────────────────────
# Health & Status Endpoints
# ──────────────────────────────────────────────

@app.get("/health", tags=["System"])
async def health_check():
    """Health check endpoint for load balancers and monitoring."""
    registry: ModelRegistry = app.state.model_registry
    return {
        "status": "healthy",
        "service": "campusiq-ml",
        "version": "1.0.0",
        "models_loaded": registry.get_loaded_models(),
        "device": registry.device,
    }


@app.get("/", tags=["System"])
async def root():
    """Root endpoint with service information."""
    return {
        "service": "CampusIQ ML Service",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
        "endpoints": {
            "intern_match": [
                "POST /ml/resume-parse",
                "POST /ml/fit-score",
                "POST /ml/embed-profile",
                "POST /ml/skill-gaps",
                "POST /ml/email-draft",
            ],
            "study_bot": [
                "POST /ml/generate-questions",
                "POST /ml/evaluate-answer",
                "POST /ml/weakness-analysis",
            ],
            "attendance_ai": [
                "POST /ml/parse-timetable",
                "POST /ml/predict-attendance",
            ],
            "mentor_link": [
                "POST /ml/match-mentor",
                "POST /ml/search-qa",
            ],
        },
    }


if __name__ == "__main__":
    import uvicorn
    
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    reload_flag = os.getenv("RELOAD", "false").lower() == "true"
    
    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=reload_flag,
        log_level="info",
    )
