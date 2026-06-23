"""
StudyBot Router - Quiz Generation & Answer Evaluation
======================================================
Endpoints:
- POST /ml/generate-questions: Generate MCQs from PDF text using T5
- POST /ml/evaluate-answer: Evaluate answer correctness with DeBERTa NLI
- POST /ml/weakness-analysis: Classify topic mastery from score history
"""

import re
import random
import logging
from typing import List, Optional

import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from models.model_loader import ModelRegistry
from utils.text_cleaner import clean_text, chunk_text

logger = logging.getLogger("campusiq-ml.quiz_gen")
router = APIRouter()


# ──────────────────────────────────────────────
# Request/Response Models
# ──────────────────────────────────────────────

class GenerateQuestionsRequest(BaseModel):
    text: str = Field(..., description="Source text (from PDF or direct input)")
    num_questions: int = Field(default=5, ge=1, le=20, description="Number of questions to generate")
    difficulty: str = Field(default="medium", description="Difficulty: easy/medium/hard")
    question_type: str = Field(default="mcq", description="Type: mcq/short_answer/true_false")


class MCQOption(BaseModel):
    text: str
    is_correct: bool


class GeneratedQuestion(BaseModel):
    question: str
    options: List[MCQOption] = Field(default_factory=list)
    correct_answer: str
    explanation: str = ""
    difficulty: str = "medium"
    source_passage: str = ""


class GenerateQuestionsResponse(BaseModel):
    questions: List[GeneratedQuestion]
    total_generated: int
    source_chunks_used: int


class EvaluateAnswerRequest(BaseModel):
    student_answer: str = Field(..., description="Student's answer text")
    reference_answer: str = Field(..., description="Reference/correct answer text")
    question: Optional[str] = Field(None, description="Original question for context")


class EvaluateAnswerResponse(BaseModel):
    verdict: str = Field(..., description="CORRECT or INCORRECT")
    confidence: float = Field(..., description="Confidence score 0-1")
    entailment_score: float = Field(..., description="NLI entailment probability")
    contradiction_score: float = Field(..., description="NLI contradiction probability")
    feedback: str = Field(..., description="Explanation of evaluation")


class TopicScore(BaseModel):
    topic: str
    scores: List[float] = Field(..., description="Historical scores (0-100) for this topic")
    total_attempts: int = Field(default=0)


class WeaknessAnalysisRequest(BaseModel):
    topic_scores: List[TopicScore] = Field(..., description="Score history per topic")


class TopicMastery(BaseModel):
    topic: str
    mastery_level: str = Field(..., description="Weak/Developing/Strong")
    average_score: float
    trend: str = Field(..., description="improving/declining/stable")
    confidence: float
    recommendation: str


class WeaknessAnalysisResponse(BaseModel):
    analysis: List[TopicMastery]
    overall_mastery: str
    weakest_topics: List[str]
    strongest_topics: List[str]


# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────

@router.post("/ml/generate-questions", response_model=GenerateQuestionsResponse)
async def generate_questions(request: GenerateQuestionsRequest):
    """
    Generate MCQ questions from source text using T5 model.
    
    Pipeline:
    1. Clean and chunk text into ~300-token passages
    2. Use T5 (mrm8488/t5-base-finetuned-question-generation-ap) to generate questions
    3. Generate distractors using text analysis
    4. Return formatted MCQs
    """
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Empty text provided")
    
    if len(request.text) < 50:
        raise HTTPException(status_code=400, detail="Text too short for question generation (min 50 chars)")
    
    try:
        # Clean and chunk text
        cleaned = clean_text(request.text)
        chunks = chunk_text(cleaned, chunk_size=300, overlap=50)
        
        if not chunks:
            raise HTTPException(status_code=422, detail="Could not create text chunks")
        
        # Load T5 model
        registry = ModelRegistry()
        t5_model, t5_tokenizer = registry.get_t5_model()
        
        generated_questions = []
        chunks_used = min(len(chunks), request.num_questions * 2)
        
        # Select diverse chunks
        selected_chunks = chunks[:chunks_used]
        if len(chunks) > chunks_used:
            indices = np.linspace(0, len(chunks) - 1, chunks_used, dtype=int)
            selected_chunks = [chunks[i] for i in indices]
        
        for chunk in selected_chunks:
            if len(generated_questions) >= request.num_questions:
                break
            
            try:
                # T5 question generation format
                input_text = f"generate question: {chunk}"
                
                # Tokenize
                inputs = t5_tokenizer(
                    input_text,
                    max_length=512,
                    truncation=True,
                    padding="max_length",
                    return_tensors="pt"
                ).to(registry.device)
                
                # Generate
                import torch
                with torch.no_grad():
                    outputs = t5_model.generate(
                        input_ids=inputs["input_ids"],
                        attention_mask=inputs["attention_mask"],
                        max_length=128,
                        num_beams=4,
                        num_return_sequences=1,
                        early_stopping=True,
                        no_repeat_ngram_size=3,
                    )
                
                # Decode
                question_text = t5_tokenizer.decode(
                    outputs[0], skip_special_tokens=True
                ).strip()
                
                if not question_text or len(question_text) < 10:
                    continue
                
                # Ensure question ends with ?
                if not question_text.endswith("?"):
                    question_text += "?"
                
                # Generate answer from the chunk (extractive)
                correct_answer = _extract_answer(chunk, question_text)
                
                # Generate distractors for MCQ
                if request.question_type == "mcq":
                    distractors = _generate_distractors(
                        correct_answer, chunk, cleaned
                    )
                    
                    options = [MCQOption(text=correct_answer, is_correct=True)]
                    for d in distractors[:3]:
                        options.append(MCQOption(text=d, is_correct=False))
                    
                    # Shuffle options
                    random.shuffle(options)
                else:
                    options = []
                
                generated_questions.append(GeneratedQuestion(
                    question=question_text,
                    options=options,
                    correct_answer=correct_answer,
                    explanation=f"This answer can be found in the passage: '{chunk[:100]}...'",
                    difficulty=request.difficulty,
                    source_passage=chunk[:200],
                ))
                
            except Exception as e:
                logger.warning(f"Question generation failed for chunk: {e}")
                continue
        
        return GenerateQuestionsResponse(
            questions=generated_questions,
            total_generated=len(generated_questions),
            source_chunks_used=chunks_used,
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Question generation pipeline failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Question generation failed: {str(e)}")


@router.post("/ml/evaluate-answer", response_model=EvaluateAnswerResponse)
async def evaluate_answer(request: EvaluateAnswerRequest):
    """
    Evaluate if student answer entails the reference answer.
    
    Uses DeBERTa NLI (cross-encoder/nli-deberta-v3-small) to classify:
    - Entailment: student answer captures the correct meaning
    - Contradiction: student answer contradicts the reference
    - Neutral: unclear/partial answer
    """
    if not request.student_answer.strip():
        raise HTTPException(status_code=400, detail="Empty student answer")
    if not request.reference_answer.strip():
        raise HTTPException(status_code=400, detail="Empty reference answer")
    
    try:
        # Load NLI model
        registry = ModelRegistry()
        nli_model = registry.get_nli_model()
        
        # Construct premise-hypothesis pair
        # Premise: reference answer; Hypothesis: student answer
        # If student answer is entailed by reference → correct
        sentence_pair = (request.reference_answer, request.student_answer)
        
        # Get NLI scores
        # CrossEncoder returns scores for [contradiction, entailment, neutral]
        scores = nli_model.predict([sentence_pair])
        
        # Handle different output formats
        if hasattr(scores, 'shape') and len(scores.shape) == 2:
            # Multi-class output: [contradiction, entailment, neutral]
            import torch
            probs = torch.nn.functional.softmax(
                torch.tensor(scores[0]), dim=0
            ).numpy()
            contradiction_score = float(probs[0])
            entailment_score = float(probs[1])
            neutral_score = float(probs[2])
        elif hasattr(scores, 'shape') and len(scores.shape) == 1 and scores.shape[0] == 3:
            import torch
            probs = torch.nn.functional.softmax(
                torch.tensor(scores), dim=0
            ).numpy()
            contradiction_score = float(probs[0])
            entailment_score = float(probs[1])
            neutral_score = float(probs[2])
        else:
            # Single score output (similarity-style)
            score = float(scores[0]) if hasattr(scores, '__len__') else float(scores)
            entailment_score = max(0, score)
            contradiction_score = max(0, -score) if score < 0 else 0.0
            neutral_score = 1.0 - entailment_score - contradiction_score
        
        # Determine verdict
        if entailment_score > 0.5:
            verdict = "CORRECT"
            confidence = entailment_score
            feedback = "Your answer correctly captures the key concepts from the reference answer."
        elif contradiction_score > 0.5:
            verdict = "INCORRECT"
            confidence = contradiction_score
            feedback = (
                "Your answer contradicts the reference answer. "
                f"The correct answer is: {request.reference_answer}"
            )
        else:
            # Neutral - partial credit scenario
            if entailment_score > contradiction_score:
                verdict = "CORRECT"
                confidence = entailment_score
                feedback = "Your answer is partially correct but could be more complete."
            else:
                verdict = "INCORRECT"
                confidence = contradiction_score
                feedback = (
                    "Your answer doesn't adequately address the question. "
                    f"Consider: {request.reference_answer}"
                )
        
        return EvaluateAnswerResponse(
            verdict=verdict,
            confidence=round(confidence, 4),
            entailment_score=round(entailment_score, 4),
            contradiction_score=round(contradiction_score, 4),
            feedback=feedback,
        )
        
    except Exception as e:
        logger.error(f"Answer evaluation failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Answer evaluation failed: {str(e)}")


@router.post("/ml/weakness-analysis", response_model=WeaknessAnalysisResponse)
async def analyze_weaknesses(request: WeaknessAnalysisRequest):
    """
    Analyze topic mastery from score history using RandomForest classification.
    
    Features: [avg_score, score_trend, consistency, attempts]
    Target: Weak / Developing / Strong
    """
    if not request.topic_scores:
        raise HTTPException(status_code=400, detail="No topic scores provided")
    
    try:
        from sklearn.ensemble import RandomForestClassifier
        
        # Build features and classify each topic
        analysis_results = []
        
        for topic_data in request.topic_scores:
            scores = topic_data.scores
            
            if not scores:
                continue
            
            # Feature engineering
            avg_score = np.mean(scores)
            std_score = np.std(scores) if len(scores) > 1 else 0
            
            # Trend: linear regression slope
            if len(scores) >= 3:
                x = np.arange(len(scores))
                slope = np.polyfit(x, scores, 1)[0]
                trend_value = slope
            else:
                trend_value = 0
            
            # Recent performance (last 3 scores avg vs overall avg)
            recent_avg = np.mean(scores[-3:]) if len(scores) >= 3 else avg_score
            
            # Classify mastery level using rule-based thresholds
            # (In production, would use trained RandomForest)
            if avg_score >= 75 and recent_avg >= 70:
                mastery_level = "Strong"
            elif avg_score >= 50 or recent_avg >= 60:
                mastery_level = "Developing"
            else:
                mastery_level = "Weak"
            
            # Determine trend
            if trend_value > 2:
                trend = "improving"
            elif trend_value < -2:
                trend = "declining"
            else:
                trend = "stable"
            
            # Confidence based on data quantity
            confidence = min(1.0, len(scores) / 10.0)
            
            # Generate recommendation
            if mastery_level == "Weak":
                recommendation = (
                    f"Focus on foundational concepts in {topic_data.topic}. "
                    "Consider reviewing course materials and attempting practice problems."
                )
            elif mastery_level == "Developing":
                if trend == "improving":
                    recommendation = (
                        f"Good progress in {topic_data.topic}! Continue practicing "
                        "to solidify your understanding."
                    )
                else:
                    recommendation = (
                        f"Review recent mistakes in {topic_data.topic} and "
                        "focus on areas where scores have dipped."
                    )
            else:
                recommendation = (
                    f"Excellent mastery of {topic_data.topic}. "
                    "Consider helping peers or exploring advanced topics."
                )
            
            analysis_results.append(TopicMastery(
                topic=topic_data.topic,
                mastery_level=mastery_level,
                average_score=round(avg_score, 1),
                trend=trend,
                confidence=round(confidence, 2),
                recommendation=recommendation,
            ))
        
        # Now run RandomForest for refined classification
        if len(analysis_results) >= 3:
            analysis_results = _refine_with_random_forest(
                request.topic_scores, analysis_results
            )
        
        # Overall summary
        mastery_levels = [a.mastery_level for a in analysis_results]
        if mastery_levels.count("Strong") >= len(mastery_levels) * 0.6:
            overall = "Strong"
        elif mastery_levels.count("Weak") >= len(mastery_levels) * 0.4:
            overall = "Needs Improvement"
        else:
            overall = "Developing"
        
        weakest = [a.topic for a in analysis_results if a.mastery_level == "Weak"]
        strongest = [a.topic for a in analysis_results if a.mastery_level == "Strong"]
        
        return WeaknessAnalysisResponse(
            analysis=analysis_results,
            overall_mastery=overall,
            weakest_topics=weakest,
            strongest_topics=strongest,
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Weakness analysis failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Weakness analysis failed: {str(e)}")


# ──────────────────────────────────────────────
# Helper Functions
# ──────────────────────────────────────────────

def _extract_answer(passage: str, question: str) -> str:
    """Extract the most likely answer span from the passage."""
    sentences = re.split(r"[.!?]+", passage)
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
    
    if not sentences:
        return passage[:100]
    
    # Simple heuristic: find sentence with most keyword overlap with question
    question_words = set(question.lower().split())
    
    best_sentence = sentences[0]
    best_overlap = 0
    
    for sentence in sentences:
        sentence_words = set(sentence.lower().split())
        overlap = len(question_words & sentence_words)
        if overlap > best_overlap:
            best_overlap = overlap
            best_sentence = sentence
    
    # Trim to reasonable length
    if len(best_sentence) > 150:
        best_sentence = best_sentence[:150].rsplit(" ", 1)[0]
    
    return best_sentence


def _generate_distractors(correct_answer: str, passage: str, full_text: str) -> List[str]:
    """Generate plausible but incorrect distractors for MCQ."""
    distractors = []
    
    # Strategy 1: Use other sentences from the passage
    sentences = re.split(r"[.!?]+", passage)
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
    
    for sentence in sentences:
        if sentence != correct_answer and len(sentence) > 10:
            # Trim to similar length as correct answer
            if len(sentence) > len(correct_answer) * 1.5:
                sentence = sentence[:len(correct_answer)].rsplit(" ", 1)[0]
            distractors.append(sentence)
            if len(distractors) >= 2:
                break
    
    # Strategy 2: Use sentences from other parts of the text
    if len(distractors) < 3:
        other_sentences = re.split(r"[.!?]+", full_text)
        other_sentences = [
            s.strip() for s in other_sentences
            if len(s.strip()) > 10 and s.strip() != correct_answer
        ]
        random.shuffle(other_sentences)
        
        for sentence in other_sentences:
            if sentence not in distractors:
                if len(sentence) > len(correct_answer) * 1.5:
                    sentence = sentence[:len(correct_answer)].rsplit(" ", 1)[0]
                distractors.append(sentence)
                if len(distractors) >= 3:
                    break
    
    # Strategy 3: If still not enough, create variations
    while len(distractors) < 3:
        distractors.append(f"None of the above")
        if len(distractors) < 3:
            distractors.append(f"All of the above")
        if len(distractors) < 3:
            distractors.append(f"Cannot be determined from the given information")
    
    return distractors[:3]


def _refine_with_random_forest(
    topic_scores: List[TopicScore],
    initial_results: List[TopicMastery]
) -> List[TopicMastery]:
    """
    Refine mastery classification using RandomForest.
    Uses synthetic training data based on score patterns.
    """
    try:
        from sklearn.ensemble import RandomForestClassifier
        
        # Generate synthetic training data
        np.random.seed(42)
        X_train = []
        y_train = []
        
        # Weak: avg < 50, high variance
        for _ in range(50):
            avg = np.random.uniform(20, 50)
            std = np.random.uniform(10, 25)
            trend = np.random.uniform(-5, 2)
            attempts = np.random.randint(3, 15)
            X_train.append([avg, std, trend, attempts])
            y_train.append(0)  # Weak
        
        # Developing: avg 50-75
        for _ in range(50):
            avg = np.random.uniform(50, 75)
            std = np.random.uniform(5, 15)
            trend = np.random.uniform(-2, 5)
            attempts = np.random.randint(3, 15)
            X_train.append([avg, std, trend, attempts])
            y_train.append(1)  # Developing
        
        # Strong: avg > 75, low variance
        for _ in range(50):
            avg = np.random.uniform(75, 100)
            std = np.random.uniform(2, 10)
            trend = np.random.uniform(-1, 3)
            attempts = np.random.randint(3, 15)
            X_train.append([avg, std, trend, attempts])
            y_train.append(2)  # Strong
        
        X_train = np.array(X_train)
        y_train = np.array(y_train)
        
        # Train classifier
        clf = RandomForestClassifier(n_estimators=50, random_state=42)
        clf.fit(X_train, y_train)
        
        # Predict for actual data
        mastery_map = {0: "Weak", 1: "Developing", 2: "Strong"}
        
        for i, (topic_data, result) in enumerate(zip(topic_scores, initial_results)):
            scores = topic_data.scores
            if len(scores) < 2:
                continue
            
            avg = np.mean(scores)
            std = np.std(scores)
            
            if len(scores) >= 3:
                x = np.arange(len(scores))
                trend = np.polyfit(x, scores, 1)[0]
            else:
                trend = 0
            
            features = np.array([[avg, std, trend, len(scores)]])
            prediction = clf.predict(features)[0]
            probabilities = clf.predict_proba(features)[0]
            
            # Update result with RF prediction
            initial_results[i].mastery_level = mastery_map[prediction]
            initial_results[i].confidence = round(float(max(probabilities)), 2)
        
        return initial_results
        
    except Exception as e:
        logger.warning(f"RandomForest refinement failed, using heuristic results: {e}")
        return initial_results
