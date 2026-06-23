"""
InternMatch Router - Fit Scoring & Resume Parsing
==================================================
Endpoints:
- POST /ml/resume-parse: Parse resume PDF → structured profile
- POST /ml/fit-score: Compute cosine similarity fit score
- POST /ml/embed-profile: Generate 384-dim embedding for profile text
- POST /ml/skill-gaps: Identify missing skills
- POST /ml/email-draft: Generate cold outreach email
"""

import logging
from typing import List, Optional

import numpy as np
from fastapi import APIRouter, File, UploadFile, HTTPException, Request
from pydantic import BaseModel, Field

from models.model_loader import ModelRegistry
from utils.pdf_parser import extract_text_from_pdf
from utils.text_cleaner import clean_text
from utils.embedding_cache import EmbeddingCache

logger = logging.getLogger("campusiq-ml.fit_score")
router = APIRouter()

# Initialize embedding cache
embedding_cache = EmbeddingCache()


# ──────────────────────────────────────────────
# Request/Response Models
# ──────────────────────────────────────────────

class FitScoreRequest(BaseModel):
    user_embedding: List[float] = Field(..., description="384-dim user profile embedding")
    jd_embedding: List[float] = Field(..., description="384-dim job description embedding")


class FitScoreResponse(BaseModel):
    score: float = Field(..., description="Fit score 0-100")
    confidence: str = Field(..., description="Confidence level: low/medium/high")
    breakdown: dict = Field(default_factory=dict)


class EmbedProfileRequest(BaseModel):
    text: str = Field(..., description="Profile text to embed")


class EmbedProfileResponse(BaseModel):
    embedding: List[float] = Field(..., description="384-dimensional embedding vector")
    model: str = Field(default="all-MiniLM-L6-v2")
    dimensions: int = Field(default=384)


class SkillGapsRequest(BaseModel):
    user_skills: List[str] = Field(..., description="Skills the user has")
    jd_skills: List[str] = Field(..., description="Skills required by job description")


class SkillGapsResponse(BaseModel):
    missing_skills: List[str] = Field(..., description="Skills user is missing")
    matching_skills: List[str] = Field(..., description="Skills that match")
    match_percentage: float = Field(..., description="Percentage of JD skills user has")
    priority_gaps: List[str] = Field(..., description="Top priority skills to acquire")


class EmailDraftRequest(BaseModel):
    user_name: str = Field(..., description="User's full name")
    user_role: str = Field(..., description="User's current role or target role")
    user_skills: List[str] = Field(default_factory=list, description="Key skills")
    company_name: str = Field(..., description="Target company name")
    hiring_manager: Optional[str] = Field(None, description="Hiring manager name")
    job_title: str = Field(..., description="Target job title")
    fit_score: Optional[float] = Field(None, description="Computed fit score")


class EmailDraftResponse(BaseModel):
    subject: str
    body: str
    tips: List[str]


class ResumeParseResponse(BaseModel):
    raw_text: str = Field(..., description="Full extracted text")
    skills: List[str] = Field(default_factory=list)
    organizations: List[str] = Field(default_factory=list)
    education: List[str] = Field(default_factory=list)
    persons: List[str] = Field(default_factory=list)
    locations: List[str] = Field(default_factory=list)
    experience_years: Optional[int] = None
    email: Optional[str] = None
    phone: Optional[str] = None


# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────

@router.post("/ml/resume-parse", response_model=ResumeParseResponse)
async def parse_resume(file: UploadFile = File(...)):
    """
    Parse a resume PDF and extract structured profile information.
    
    Uses PyPDF2 for text extraction and BERT NER (dslim/bert-base-NER)
    to identify skills, companies, education, and contact info.
    """
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    try:
        # Read file content
        file_bytes = await file.read()
        
        if len(file_bytes) == 0:
            raise HTTPException(status_code=400, detail="Empty file uploaded")
        
        if len(file_bytes) > 10 * 1024 * 1024:  # 10MB limit
            raise HTTPException(status_code=400, detail="File too large (max 10MB)")
        
        # Extract text from PDF
        raw_text = extract_text_from_pdf(file_bytes)
        
        if not raw_text.strip():
            raise HTTPException(
                status_code=422,
                detail="Could not extract text from PDF. File may be image-based."
            )
        
        cleaned_text = clean_text(raw_text)
        
        # Run BERT NER
        registry = ModelRegistry()
        ner_pipeline = registry.get_ner_pipeline()
        
        # NER has token limit, process in chunks
        max_chunk_size = 512
        text_chunks = [
            cleaned_text[i:i + max_chunk_size]
            for i in range(0, len(cleaned_text), max_chunk_size)
        ]
        
        # Collect entities
        skills = set()
        organizations = set()
        education = set()
        persons = set()
        locations = set()
        
        for chunk in text_chunks[:10]:  # Limit to first 10 chunks
            try:
                entities = ner_pipeline(chunk)
                for entity in entities:
                    label = entity.get("entity_group", "")
                    word = entity.get("word", "").strip()
                    score = entity.get("score", 0)
                    
                    if score < 0.7 or len(word) < 2:
                        continue
                    
                    if label == "ORG":
                        organizations.add(word)
                    elif label == "PER":
                        persons.add(word)
                    elif label == "LOC":
                        locations.add(word)
                    elif label == "MISC":
                        # MISC often captures skills/technologies
                        skills.add(word)
            except Exception as e:
                logger.warning(f"NER chunk processing error: {e}")
                continue
        
        # Extract skills using pattern matching (supplement NER)
        import re
        skill_patterns = [
            r"\b(Python|Java|JavaScript|TypeScript|C\+\+|C#|Go|Rust|Ruby|PHP|Swift|Kotlin)\b",
            r"\b(React|Angular|Vue|Node\.js|Django|Flask|Spring|Express|FastAPI)\b",
            r"\b(AWS|Azure|GCP|Docker|Kubernetes|Terraform|Jenkins|CI/CD)\b",
            r"\b(SQL|PostgreSQL|MongoDB|Redis|Elasticsearch|MySQL|DynamoDB)\b",
            r"\b(TensorFlow|PyTorch|scikit-learn|Pandas|NumPy|Spark|Hadoop)\b",
            r"\b(Git|Linux|REST|GraphQL|Microservices|Agile|Scrum)\b",
            r"\b(Machine Learning|Deep Learning|NLP|Computer Vision|Data Science)\b",
        ]
        
        for pattern in skill_patterns:
            matches = re.findall(pattern, cleaned_text, re.IGNORECASE)
            skills.update(matches)
        
        # Extract contact info
        email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", cleaned_text)
        phone_match = re.search(
            r"[\+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{7,15}", cleaned_text
        )
        
        # Extract education keywords
        edu_patterns = re.findall(
            r"\b(B\.?S\.?|M\.?S\.?|Ph\.?D\.?|Bachelor|Master|MBA|B\.?Tech|M\.?Tech"
            r"|Computer Science|Engineering|Mathematics|Physics|Statistics)\b",
            cleaned_text, re.IGNORECASE
        )
        education.update(edu_patterns)
        
        # Estimate experience years
        year_matches = re.findall(r"(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience)?", cleaned_text, re.IGNORECASE)
        experience_years = max([int(y) for y in year_matches], default=None) if year_matches else None
        
        return ResumeParseResponse(
            raw_text=raw_text[:5000],  # Limit response size
            skills=sorted(list(skills)),
            organizations=sorted(list(organizations)),
            education=sorted(list(education)),
            persons=sorted(list(persons)),
            locations=sorted(list(locations)),
            experience_years=experience_years,
            email=email_match.group(0) if email_match else None,
            phone=phone_match.group(0).strip() if phone_match else None,
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Resume parsing failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Resume parsing failed: {str(e)}")


@router.post("/ml/fit-score", response_model=FitScoreResponse)
async def compute_fit_score(request: FitScoreRequest):
    """
    Compute fit score between user profile and job description embeddings.
    
    Uses cosine similarity on 384-dim vectors, scaled to 0-100.
    """
    try:
        user_vec = np.array(request.user_embedding, dtype=np.float32)
        jd_vec = np.array(request.jd_embedding, dtype=np.float32)
        
        # Validate dimensions
        if user_vec.shape[0] != 384 or jd_vec.shape[0] != 384:
            raise HTTPException(
                status_code=400,
                detail=f"Expected 384-dim vectors, got {user_vec.shape[0]} and {jd_vec.shape[0]}"
            )
        
        # Compute cosine similarity
        dot_product = np.dot(user_vec, jd_vec)
        norm_user = np.linalg.norm(user_vec)
        norm_jd = np.linalg.norm(jd_vec)
        
        if norm_user == 0 or norm_jd == 0:
            raise HTTPException(status_code=400, detail="Zero-norm embedding provided")
        
        cosine_sim = dot_product / (norm_user * norm_jd)
        
        # Scale to 0-100 (cosine similarity ranges from -1 to 1, but embeddings are usually 0-1)
        # Map from [0, 1] → [0, 100] with slight curve for better distribution
        raw_score = float(max(0.0, cosine_sim))  # Clamp negative
        score = round(raw_score * 100, 1)
        
        # Determine confidence
        if score >= 75:
            confidence = "high"
        elif score >= 50:
            confidence = "medium"
        else:
            confidence = "low"
        
        return FitScoreResponse(
            score=min(score, 100.0),
            confidence=confidence,
            breakdown={
                "cosine_similarity": round(float(cosine_sim), 4),
                "normalized_score": score,
                "interpretation": (
                    "Strong match" if score >= 75
                    else "Moderate match" if score >= 50
                    else "Weak match"
                ),
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Fit score computation failed: {e}")
        raise HTTPException(status_code=500, detail=f"Fit score computation failed: {str(e)}")


@router.post("/ml/embed-profile", response_model=EmbedProfileResponse)
async def embed_profile(request: EmbedProfileRequest):
    """
    Generate a 384-dimensional embedding for profile text.
    
    Uses sentence-transformers/all-MiniLM-L6-v2 model.
    Results are cached for repeated inputs.
    """
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Empty text provided")
    
    if len(request.text) > 50000:
        raise HTTPException(status_code=400, detail="Text too long (max 50000 chars)")
    
    try:
        # Check cache
        cached = embedding_cache.get(request.text)
        if cached is not None:
            return EmbedProfileResponse(
                embedding=cached.tolist(),
                model="all-MiniLM-L6-v2",
                dimensions=384,
            )
        
        # Generate embedding
        registry = ModelRegistry()
        model = registry.get_embedding_model()
        
        embedding = model.encode(
            request.text,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        
        # Cache result
        embedding_cache.put(request.text, embedding)
        
        return EmbedProfileResponse(
            embedding=embedding.tolist(),
            model="all-MiniLM-L6-v2",
            dimensions=len(embedding),
        )
        
    except Exception as e:
        logger.error(f"Embedding generation failed: {e}")
        raise HTTPException(status_code=500, detail=f"Embedding failed: {str(e)}")


@router.post("/ml/skill-gaps", response_model=SkillGapsResponse)
async def compute_skill_gaps(request: SkillGapsRequest):
    """
    Compute skill gaps between user skills and job description requirements.
    
    Performs fuzzy set difference with normalization.
    """
    try:
        # Normalize skills for comparison (lowercase, strip)
        user_skills_normalized = {s.lower().strip() for s in request.user_skills}
        jd_skills_normalized = {s.lower().strip() for s in request.jd_skills}
        
        # Create mapping back to original casing
        jd_skill_map = {s.lower().strip(): s for s in request.jd_skills}
        user_skill_map = {s.lower().strip(): s for s in request.user_skills}
        
        # Compute gaps
        missing_normalized = jd_skills_normalized - user_skills_normalized
        matching_normalized = jd_skills_normalized & user_skills_normalized
        
        # Map back to original casing
        missing_skills = [jd_skill_map[s] for s in missing_normalized]
        matching_skills = [jd_skill_map.get(s, user_skill_map.get(s, s)) for s in matching_normalized]
        
        # Match percentage
        total_jd = len(jd_skills_normalized)
        match_pct = (len(matching_normalized) / total_jd * 100) if total_jd > 0 else 0
        
        # Priority gaps (first 5 missing skills - in real system would rank by market demand)
        priority_gaps = missing_skills[:5]
        
        return SkillGapsResponse(
            missing_skills=sorted(missing_skills),
            matching_skills=sorted(matching_skills),
            match_percentage=round(match_pct, 1),
            priority_gaps=priority_gaps,
        )
        
    except Exception as e:
        logger.error(f"Skill gap analysis failed: {e}")
        raise HTTPException(status_code=500, detail=f"Skill gap analysis failed: {str(e)}")


@router.post("/ml/email-draft", response_model=EmailDraftResponse)
async def generate_email_draft(request: EmailDraftRequest):
    """
    Generate a cold outreach email template using rule-based generation.
    
    Produces a personalized email based on profile + company context.
    """
    try:
        # Determine greeting
        if request.hiring_manager:
            greeting = f"Dear {request.hiring_manager},"
        else:
            greeting = f"Dear Hiring Team at {request.company_name},"
        
        # Build skills mention
        skills_text = ""
        if request.user_skills:
            top_skills = request.user_skills[:4]
            if len(top_skills) > 1:
                skills_text = ", ".join(top_skills[:-1]) + f", and {top_skills[-1]}"
            else:
                skills_text = top_skills[0]
        
        # Build fit score mention
        fit_mention = ""
        if request.fit_score and request.fit_score >= 70:
            fit_mention = (
                f" Based on my background analysis, I believe there's a strong alignment "
                f"between my experience and the {request.job_title} role requirements."
            )
        
        # Generate email body
        subject = f"Application for {request.job_title} - {request.user_name}"
        
        body = f"""{greeting}

I hope this message finds you well. My name is {request.user_name}, and I am writing to express my strong interest in the {request.job_title} position at {request.company_name}.

{"With expertise in " + skills_text + ", I" if skills_text else "I"} am confident that my background aligns well with the needs of your team.{fit_mention}

What excites me most about {request.company_name} is the opportunity to contribute to innovative projects while continuing to grow professionally. I am particularly drawn to the collaborative culture and the impact your team is making in the industry.

I would welcome the opportunity to discuss how my skills and experiences can contribute to {request.company_name}'s continued success. I am available for a conversation at your convenience.

Thank you for considering my application. I look forward to hearing from you.

Best regards,
{request.user_name}
{request.user_role}"""

        # Generate tips
        tips = [
            "Personalize the opening by mentioning a recent company achievement or news",
            "Add a specific project or accomplishment that demonstrates relevant skills",
            "Keep the email under 200 words for higher response rates",
            "Include a clear call-to-action (specific meeting time suggestion)",
            "Follow up within 5-7 business days if no response",
        ]
        
        return EmailDraftResponse(
            subject=subject,
            body=body,
            tips=tips,
        )
        
    except Exception as e:
        logger.error(f"Email draft generation failed: {e}")
        raise HTTPException(status_code=500, detail=f"Email generation failed: {str(e)}")
