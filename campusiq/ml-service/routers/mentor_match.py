"""
MentorLink Router - Mentor Matching & QA Search
=================================================
Endpoints:
- POST /ml/match-mentor: Embed profiles and find top-K mentor matches
- POST /ml/search-qa: FAISS index search over Q&A pairs
"""

import logging
from typing import List, Optional

import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from models.model_loader import ModelRegistry
from utils.embedding_cache import EmbeddingCache

logger = logging.getLogger("campusiq-ml.mentor_match")
router = APIRouter()

# Initialize embedding cache
embedding_cache = EmbeddingCache()


# ──────────────────────────────────────────────
# Request/Response Models
# ──────────────────────────────────────────────

class MentorProfile(BaseModel):
    id: str = Field(..., description="Mentor unique ID")
    name: str = Field(..., description="Mentor name")
    bio: str = Field(..., description="Mentor bio/description")
    expertise: List[str] = Field(default_factory=list, description="Areas of expertise")
    experience_years: int = Field(default=0, description="Years of experience")
    availability: str = Field(default="available", description="Availability status")
    rating: Optional[float] = Field(None, description="Average mentor rating (0-5)")


class MatchMentorRequest(BaseModel):
    student_profile: str = Field(..., description="Student profile text (interests, goals, skills)")
    student_skills: List[str] = Field(default_factory=list, description="Student's current skills")
    student_goals: List[str] = Field(default_factory=list, description="Student's learning goals")
    mentor_profiles: List[MentorProfile] = Field(..., description="Available mentor profiles")
    top_k: int = Field(default=5, ge=1, le=20, description="Number of top matches to return")


class MentorMatch(BaseModel):
    mentor_id: str
    mentor_name: str
    similarity_score: float = Field(..., description="Cosine similarity (0-1)")
    match_percentage: float = Field(..., description="Match score 0-100")
    skill_overlap: List[str] = Field(default_factory=list, description="Overlapping skills")
    reasoning: str = Field(default="", description="Why this mentor is a good match")


class MatchMentorResponse(BaseModel):
    matches: List[MentorMatch]
    total_mentors_evaluated: int
    embedding_model: str = "all-MiniLM-L6-v2"


class QAEntry(BaseModel):
    id: str = Field(..., description="QA entry ID")
    question: str = Field(..., description="Question text")
    answer: str = Field(..., description="Answer text")
    topic: str = Field(default="", description="Topic/category")
    upvotes: int = Field(default=0, description="Community upvotes")


class SearchQARequest(BaseModel):
    query: str = Field(..., description="Search query text")
    qa_entries: List[QAEntry] = Field(..., description="QA database entries")
    top_k: int = Field(default=5, ge=1, le=50, description="Number of results to return")
    topic_filter: Optional[str] = Field(None, description="Filter by topic")


class QASearchResult(BaseModel):
    id: str
    question: str
    answer: str
    topic: str
    similarity_score: float
    relevance_rank: int
    upvotes: int


class SearchQAResponse(BaseModel):
    results: List[QASearchResult]
    total_searched: int
    query_embedding_dims: int = 384
    index_type: str = "FAISS-FlatIP"


# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────

@router.post("/ml/match-mentor", response_model=MatchMentorResponse)
async def match_mentor(request: MatchMentorRequest):
    """
    Find best mentor matches for a student using embedding similarity.
    
    Pipeline:
    1. Encode student profile with all-MiniLM-L6-v2
    2. Encode each mentor profile
    3. Compute cosine similarities
    4. Apply skill overlap boosting
    5. Return top-K ranked matches
    """
    if not request.student_profile.strip():
        raise HTTPException(status_code=400, detail="Empty student profile")
    
    if not request.mentor_profiles:
        raise HTTPException(status_code=400, detail="No mentor profiles provided")
    
    try:
        registry = ModelRegistry()
        model = registry.get_embedding_model()
        
        # Build student text (combine profile + skills + goals)
        student_text = request.student_profile
        if request.student_skills:
            student_text += f" Skills: {', '.join(request.student_skills)}"
        if request.student_goals:
            student_text += f" Goals: {', '.join(request.student_goals)}"
        
        # Build mentor texts
        mentor_texts = []
        for mentor in request.mentor_profiles:
            mentor_text = f"{mentor.name}. {mentor.bio}"
            if mentor.expertise:
                mentor_text += f" Expertise: {', '.join(mentor.expertise)}"
            mentor_texts.append(mentor_text)
        
        # Check cache for student embedding
        student_embedding = embedding_cache.get(student_text)
        if student_embedding is None:
            student_embedding = model.encode(
                student_text,
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False,
            )
            embedding_cache.put(student_text, student_embedding)
        
        # Batch encode mentor profiles
        all_texts = mentor_texts
        cached_embeddings, uncached_texts, uncached_indices = embedding_cache.get_batch(all_texts)
        
        if uncached_texts:
            new_embeddings = model.encode(
                uncached_texts,
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False,
                batch_size=32,
            )
            # Cache new embeddings
            embedding_cache.put_batch(uncached_texts, new_embeddings)
            
            # Reconstruct full embedding array
            mentor_embeddings = np.zeros((len(all_texts), 384), dtype=np.float32)
            for idx, emb in cached_embeddings.items():
                mentor_embeddings[idx] = emb
            for i, idx in enumerate(uncached_indices):
                mentor_embeddings[idx] = new_embeddings[i]
        else:
            mentor_embeddings = np.array(
                [cached_embeddings[i] for i in range(len(all_texts))],
                dtype=np.float32
            )
        
        # Compute cosine similarities (embeddings are already normalized)
        similarities = np.dot(mentor_embeddings, student_embedding)
        
        # Apply skill overlap boost
        student_skills_lower = {s.lower() for s in request.student_skills}
        
        boosted_scores = []
        for i, mentor in enumerate(request.mentor_profiles):
            base_sim = float(similarities[i])
            
            # Skill overlap boost (up to 0.15 extra)
            mentor_skills_lower = {s.lower() for s in mentor.expertise}
            overlap = student_skills_lower & mentor_skills_lower
            skill_boost = min(0.15, len(overlap) * 0.03)
            
            # Rating boost (up to 0.05 extra)
            rating_boost = 0
            if mentor.rating and mentor.rating > 4.0:
                rating_boost = (mentor.rating - 4.0) * 0.05
            
            final_score = min(1.0, base_sim + skill_boost + rating_boost)
            boosted_scores.append((i, final_score, list(overlap)))
        
        # Sort by score and take top-K
        boosted_scores.sort(key=lambda x: x[1], reverse=True)
        top_matches = boosted_scores[:request.top_k]
        
        # Build response
        matches = []
        for idx, score, overlap in top_matches:
            mentor = request.mentor_profiles[idx]
            
            # Generate reasoning
            reasons = []
            if overlap:
                reasons.append(f"Shares expertise in {', '.join(overlap[:3])}")
            if score > 0.7:
                reasons.append("Strong alignment with your profile and goals")
            elif score > 0.5:
                reasons.append("Good alignment with your learning objectives")
            if mentor.experience_years > 5:
                reasons.append(f"{mentor.experience_years} years of industry experience")
            if mentor.rating and mentor.rating >= 4.5:
                reasons.append(f"Highly rated mentor ({mentor.rating}/5.0)")
            
            matches.append(MentorMatch(
                mentor_id=mentor.id,
                mentor_name=mentor.name,
                similarity_score=round(score, 4),
                match_percentage=round(score * 100, 1),
                skill_overlap=[s.capitalize() for s in overlap],
                reasoning=". ".join(reasons) if reasons else "Profile compatibility match.",
            ))
        
        return MatchMentorResponse(
            matches=matches,
            total_mentors_evaluated=len(request.mentor_profiles),
            embedding_model="all-MiniLM-L6-v2",
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Mentor matching failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Mentor matching failed: {str(e)}")


@router.post("/ml/search-qa", response_model=SearchQAResponse)
async def search_qa(request: SearchQARequest):
    """
    Search Q&A database using FAISS vector similarity.
    
    Pipeline:
    1. Encode query with all-MiniLM-L6-v2
    2. Build FAISS index from Q&A entries
    3. Search for top-K most similar entries
    4. Return ranked results
    """
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Empty query")
    
    if not request.qa_entries:
        raise HTTPException(status_code=400, detail="No QA entries provided")
    
    try:
        import faiss
        
        registry = ModelRegistry()
        model = registry.get_embedding_model()
        
        # Apply topic filter if specified
        filtered_entries = request.qa_entries
        if request.topic_filter:
            filtered_entries = [
                qa for qa in request.qa_entries
                if request.topic_filter.lower() in qa.topic.lower()
            ]
            if not filtered_entries:
                # Fall back to all entries if filter yields nothing
                filtered_entries = request.qa_entries
        
        # Encode query
        query_embedding = model.encode(
            request.query,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        ).reshape(1, -1).astype(np.float32)
        
        # Encode QA entries (combine question + answer for richer representation)
        qa_texts = [
            f"{qa.question} {qa.answer}" for qa in filtered_entries
        ]
        
        # Check cache for batch
        cached, uncached_texts, uncached_indices = embedding_cache.get_batch(qa_texts)
        
        if uncached_texts:
            new_embeddings = model.encode(
                uncached_texts,
                convert_to_numpy=True,
                normalize_embeddings=True,
                show_progress_bar=False,
                batch_size=64,
            )
            embedding_cache.put_batch(uncached_texts, new_embeddings)
            
            qa_embeddings = np.zeros((len(qa_texts), 384), dtype=np.float32)
            for idx, emb in cached.items():
                qa_embeddings[idx] = emb
            for i, idx in enumerate(uncached_indices):
                qa_embeddings[idx] = new_embeddings[i]
        else:
            qa_embeddings = np.array(
                [cached[i] for i in range(len(qa_texts))],
                dtype=np.float32
            )
        
        # Build FAISS index (Inner Product for normalized vectors = cosine similarity)
        dimension = 384
        index = faiss.IndexFlatIP(dimension)
        index.add(qa_embeddings)
        
        # Search
        k = min(request.top_k, len(filtered_entries))
        distances, indices = index.search(query_embedding, k)
        
        # Build results
        results = []
        for rank, (idx, score) in enumerate(zip(indices[0], distances[0])):
            if idx < 0:  # FAISS returns -1 for unfilled slots
                continue
            
            qa_entry = filtered_entries[idx]
            results.append(QASearchResult(
                id=qa_entry.id,
                question=qa_entry.question,
                answer=qa_entry.answer,
                topic=qa_entry.topic,
                similarity_score=round(float(score), 4),
                relevance_rank=rank + 1,
                upvotes=qa_entry.upvotes,
            ))
        
        return SearchQAResponse(
            results=results,
            total_searched=len(filtered_entries),
            query_embedding_dims=dimension,
            index_type="FAISS-FlatIP",
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"QA search failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"QA search failed: {str(e)}")
