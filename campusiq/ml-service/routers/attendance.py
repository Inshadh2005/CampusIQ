"""
AttendanceAI Router - Timetable Parsing & Attendance Prediction
================================================================
Endpoints:
- POST /ml/parse-timetable: Parse timetable PDF → structured schedule
- POST /ml/predict-attendance: Predict end-of-semester attendance %
"""

import re
import logging
from typing import List, Optional

import numpy as np
from fastapi import APIRouter, File, UploadFile, HTTPException
from pydantic import BaseModel, Field

from models.model_loader import ModelRegistry
from utils.pdf_parser import extract_text_from_pdf, extract_tables_from_pdf
from utils.text_cleaner import clean_text

logger = logging.getLogger("campusiq-ml.attendance")
router = APIRouter()


# ──────────────────────────────────────────────
# Request/Response Models
# ──────────────────────────────────────────────

class TimetableEntry(BaseModel):
    day: str = Field(..., description="Day of the week")
    time: str = Field(..., description="Time slot (e.g., '09:00-10:00')")
    subject: str = Field(..., description="Subject/course name")
    room: str = Field(default="", description="Room/venue")
    instructor: str = Field(default="", description="Instructor name")


class ParseTimetableResponse(BaseModel):
    entries: List[TimetableEntry]
    total_classes_per_week: int
    raw_text: str = Field(default="", description="Extracted raw text (truncated)")
    parsing_confidence: float = Field(default=0.0, description="Confidence in parsing accuracy")


class PredictAttendanceRequest(BaseModel):
    current_percentage: float = Field(
        ..., ge=0, le=100, description="Current attendance percentage"
    )
    classes_attended: int = Field(..., ge=0, description="Classes attended so far")
    total_classes_held: int = Field(..., ge=0, description="Total classes held so far")
    classes_remaining: int = Field(..., ge=0, description="Classes remaining in semester")
    total_classes_semester: int = Field(..., ge=0, description="Total classes in semester")
    subject: Optional[str] = Field(None, description="Subject name")
    historical_attendance: Optional[List[float]] = Field(
        None, description="Historical weekly attendance rates"
    )


class PredictAttendanceResponse(BaseModel):
    predicted_final_percentage: float = Field(
        ..., description="Predicted end-of-semester attendance %"
    )
    classes_can_miss: int = Field(
        ..., description="Number of classes student can still miss (to stay above 75%)"
    )
    risk_level: str = Field(
        ..., description="Risk level: safe/warning/critical"
    )
    minimum_required: float = Field(
        ..., description="Minimum attendance needed in remaining classes to reach 75%"
    )
    recommendation: str = Field(..., description="Actionable recommendation")
    scenarios: List[dict] = Field(default_factory=list, description="What-if scenarios")


# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────

@router.post("/ml/parse-timetable", response_model=ParseTimetableResponse)
async def parse_timetable(file: UploadFile = File(...)):
    """
    Parse a timetable PDF to extract structured schedule data.
    
    Uses spaCy + regex patterns to identify:
    - Day of week (Monday-Sunday)
    - Time slots (HH:MM-HH:MM or HH:MM AM/PM)
    - Subject/course names
    - Room/venue information
    """
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    try:
        file_bytes = await file.read()
        
        if len(file_bytes) == 0:
            raise HTTPException(status_code=400, detail="Empty file uploaded")
        
        # Extract text from PDF
        raw_text = extract_text_from_pdf(file_bytes)
        
        if not raw_text.strip():
            raise HTTPException(
                status_code=422,
                detail="Could not extract text from PDF"
            )
        
        # Also try table extraction
        tables = extract_tables_from_pdf(file_bytes)
        
        # Load spaCy for NLP assistance
        registry = ModelRegistry()
        nlp = registry.get_spacy_model()
        
        entries = []
        confidence_scores = []
        
        # Strategy 1: Parse from extracted tables
        if tables:
            table_entries = _parse_from_tables(tables)
            entries.extend(table_entries)
            if table_entries:
                confidence_scores.append(0.85)
        
        # Strategy 2: Parse from raw text using regex + spaCy
        text_entries = _parse_from_text(raw_text, nlp)
        
        # Merge entries (avoid duplicates)
        existing_keys = {
            (e.day.lower(), e.time, e.subject.lower()) for e in entries
        }
        for entry in text_entries:
            key = (entry.day.lower(), entry.time, entry.subject.lower())
            if key not in existing_keys:
                entries.append(entry)
                existing_keys.add(key)
        
        if text_entries:
            confidence_scores.append(0.7)
        
        # Calculate confidence
        parsing_confidence = max(confidence_scores) if confidence_scores else 0.3
        
        # Sort by day and time
        day_order = {
            "monday": 0, "tuesday": 1, "wednesday": 2,
            "thursday": 3, "friday": 4, "saturday": 5, "sunday": 6
        }
        entries.sort(key=lambda e: (
            day_order.get(e.day.lower(), 7),
            e.time
        ))
        
        return ParseTimetableResponse(
            entries=entries,
            total_classes_per_week=len(entries),
            raw_text=raw_text[:2000],
            parsing_confidence=round(parsing_confidence, 2),
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Timetable parsing failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Timetable parsing failed: {str(e)}")


@router.post("/ml/predict-attendance", response_model=PredictAttendanceResponse)
async def predict_attendance(request: PredictAttendanceRequest):
    """
    Predict end-of-semester attendance percentage.
    
    Uses LogisticRegression model with features:
    - current_percentage
    - classes_remaining  
    - total_classes
    - historical attendance trend
    
    Returns prediction + actionable scenarios.
    """
    try:
        from sklearn.linear_model import LogisticRegression
        from sklearn.preprocessing import StandardScaler
        
        # Validate inputs
        if request.total_classes_semester == 0:
            raise HTTPException(status_code=400, detail="Total classes cannot be zero")
        
        if request.total_classes_held > request.total_classes_semester:
            raise HTTPException(
                status_code=400,
                detail="Classes held cannot exceed total semester classes"
            )
        
        # ── Feature Engineering ──
        current_pct = request.current_percentage
        classes_remaining = request.classes_remaining
        total_classes = request.total_classes_semester
        classes_attended = request.classes_attended
        classes_held = request.total_classes_held
        
        # Calculate attendance rate
        if classes_held > 0:
            attendance_rate = classes_attended / classes_held
        else:
            attendance_rate = 0.75  # Default assumption
        
        # Predict using attendance rate projection
        # Assume student continues at current rate
        predicted_future_attended = int(classes_remaining * attendance_rate)
        predicted_total_attended = classes_attended + predicted_future_attended
        predicted_final_pct = (predicted_total_attended / total_classes) * 100
        
        # If historical data available, use trend-adjusted prediction
        if request.historical_attendance and len(request.historical_attendance) >= 3:
            hist = np.array(request.historical_attendance)
            # Linear trend
            x = np.arange(len(hist))
            slope, intercept = np.polyfit(x, hist, 1)
            
            # Project trend forward
            future_weeks = classes_remaining // 5  # Approximate weeks
            projected_rate = intercept + slope * (len(hist) + future_weeks // 2)
            projected_rate = np.clip(projected_rate / 100, 0, 1)
            
            # Blend current rate with trend
            blended_rate = 0.6 * attendance_rate + 0.4 * projected_rate
            predicted_future_attended = int(classes_remaining * blended_rate)
            predicted_total_attended = classes_attended + predicted_future_attended
            predicted_final_pct = (predicted_total_attended / total_classes) * 100
        
        # ── Train LogisticRegression for risk classification ──
        # Synthetic training data for risk classification
        np.random.seed(42)
        n_samples = 200
        
        # Features: [current_pct, attendance_rate, classes_remaining_ratio]
        X_train = np.column_stack([
            np.random.uniform(30, 100, n_samples),  # current_pct
            np.random.uniform(0.3, 1.0, n_samples),  # attendance_rate
            np.random.uniform(0.1, 0.8, n_samples),  # classes_remaining_ratio
        ])
        
        # Labels: 0=critical (<65%), 1=warning (65-75%), 2=safe (>75%)
        y_train = np.where(
            X_train[:, 0] * X_train[:, 1] < 60, 0,
            np.where(X_train[:, 0] * X_train[:, 1] < 75, 1, 2)
        )
        
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        
        clf = LogisticRegression(random_state=42, max_iter=200)
        clf.fit(X_train_scaled, y_train)
        
        # Predict risk for current student
        remaining_ratio = classes_remaining / total_classes if total_classes > 0 else 0
        X_student = np.array([[current_pct, attendance_rate, remaining_ratio]])
        X_student_scaled = scaler.transform(X_student)
        
        risk_prediction = clf.predict(X_student_scaled)[0]
        risk_map = {0: "critical", 1: "warning", 2: "safe"}
        risk_level = risk_map.get(risk_prediction, "warning")
        
        # ── Calculate classes that can be missed ──
        # To maintain 75% attendance
        threshold = 0.75
        min_needed = int(np.ceil(threshold * total_classes))
        classes_can_miss = max(
            0, (classes_attended + classes_remaining) - min_needed
        )
        # But can't miss more than remaining
        classes_can_miss = min(classes_can_miss, classes_remaining)
        
        # Minimum required percentage in remaining classes
        needed_from_remaining = max(0, min_needed - classes_attended)
        if classes_remaining > 0:
            min_required_pct = (needed_from_remaining / classes_remaining) * 100
        else:
            min_required_pct = 0
        
        # ── Generate scenarios ──
        scenarios = []
        
        # Scenario 1: Attend all remaining
        scenario_all = {
            "description": "Attend all remaining classes",
            "predicted_final": round(
                ((classes_attended + classes_remaining) / total_classes) * 100, 1
            ),
            "feasible": True,
        }
        scenarios.append(scenario_all)
        
        # Scenario 2: Miss 1 per week
        missed_per_week = classes_remaining // 12 if classes_remaining > 12 else 1
        scenario_miss_some = {
            "description": f"Miss ~{missed_per_week} class(es) per week",
            "predicted_final": round(
                ((classes_attended + classes_remaining - missed_per_week * 4) / total_classes) * 100, 1
            ),
            "feasible": True,
        }
        scenarios.append(scenario_miss_some)
        
        # Scenario 3: Continue at current rate
        scenario_current = {
            "description": "Continue at current attendance rate",
            "predicted_final": round(predicted_final_pct, 1),
            "feasible": True,
        }
        scenarios.append(scenario_current)
        
        # ── Generate recommendation ──
        if risk_level == "critical":
            recommendation = (
                f"⚠️ CRITICAL: Your attendance is at risk. You must attend at least "
                f"{needed_from_remaining} of the remaining {classes_remaining} classes "
                f"({min_required_pct:.0f}%) to reach 75%. Prioritize attendance immediately."
            )
        elif risk_level == "warning":
            recommendation = (
                f"⚡ WARNING: You can miss at most {classes_can_miss} more classes. "
                f"Try to maintain attendance above {min_required_pct:.0f}% for remaining classes."
            )
        else:
            recommendation = (
                f"✅ SAFE: You're on track. You can afford to miss up to "
                f"{classes_can_miss} more classes while maintaining 75% attendance."
            )
        
        return PredictAttendanceResponse(
            predicted_final_percentage=round(min(predicted_final_pct, 100), 1),
            classes_can_miss=classes_can_miss,
            risk_level=risk_level,
            minimum_required=round(min(min_required_pct, 100), 1),
            recommendation=recommendation,
            scenarios=scenarios,
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Attendance prediction failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Attendance prediction failed: {str(e)}")


# ──────────────────────────────────────────────
# Helper Functions
# ──────────────────────────────────────────────

def _parse_from_tables(tables: list) -> List[TimetableEntry]:
    """Parse timetable entries from extracted tables."""
    entries = []
    
    days_pattern = re.compile(
        r"(monday|tuesday|wednesday|thursday|friday|saturday|sunday)",
        re.IGNORECASE
    )
    time_pattern = re.compile(
        r"(\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?)\s*[-–to]+\s*(\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?)"
    )
    
    for table in tables:
        # Detect if first row is header
        if not table:
            continue
        
        header = table[0] if table else []
        
        # Check if it's a day-based table (days as columns)
        day_columns = {}
        for i, cell in enumerate(header):
            if cell and days_pattern.search(str(cell)):
                day_columns[i] = days_pattern.search(str(cell)).group(1).capitalize()
        
        if day_columns:
            # Table with days as columns
            for row in table[1:]:
                time_slot = ""
                if row and row[0]:
                    time_match = time_pattern.search(str(row[0]))
                    if time_match:
                        time_slot = f"{time_match.group(1)}-{time_match.group(2)}"
                    else:
                        time_slot = str(row[0]).strip()
                
                for col_idx, day in day_columns.items():
                    if col_idx < len(row) and row[col_idx]:
                        subject = str(row[col_idx]).strip()
                        if subject and subject.lower() not in ["", "-", "free", "break", "lunch"]:
                            entries.append(TimetableEntry(
                                day=day,
                                time=time_slot,
                                subject=subject,
                                room="",
                            ))
        else:
            # Table with day/time/subject as rows
            for row in table:
                if not row or len(row) < 2:
                    continue
                
                row_text = " ".join(str(cell) for cell in row if cell)
                
                day_match = days_pattern.search(row_text)
                time_match = time_pattern.search(row_text)
                
                if day_match and time_match:
                    # Extract subject (remaining text after day and time)
                    remaining = row_text
                    remaining = days_pattern.sub("", remaining)
                    remaining = time_pattern.sub("", remaining)
                    subject = remaining.strip(" -|,")
                    
                    if subject:
                        entries.append(TimetableEntry(
                            day=day_match.group(1).capitalize(),
                            time=f"{time_match.group(1)}-{time_match.group(2)}",
                            subject=subject,
                            room="",
                        ))
    
    return entries


def _parse_from_text(text: str, nlp) -> List[TimetableEntry]:
    """Parse timetable entries from raw text using regex + spaCy."""
    entries = []
    
    # Patterns
    days_pattern = re.compile(
        r"\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b",
        re.IGNORECASE
    )
    time_pattern = re.compile(
        r"(\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?)\s*[-–to]+\s*(\d{1,2}[:.]\d{2}\s*(?:AM|PM|am|pm)?)"
    )
    room_pattern = re.compile(
        r"\b(?:Room|Hall|Lab|LH|CR|Auditorium)\s*[-:]?\s*([A-Z0-9][-A-Z0-9/]*)",
        re.IGNORECASE
    )
    
    # Process line by line
    lines = text.split("\n")
    current_day = None
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
        
        # Check for day
        day_match = days_pattern.search(line)
        if day_match:
            current_day = day_match.group(1).capitalize()
        
        # Check for time slot
        time_match = time_pattern.search(line)
        if time_match and current_day:
            time_slot = f"{time_match.group(1)}-{time_match.group(2)}"
            
            # Extract subject: text between time and room/end
            after_time = line[time_match.end():].strip(" -|,:")
            
            # Check for room
            room = ""
            room_match = room_pattern.search(after_time)
            if room_match:
                room = room_match.group(0)
                after_time = after_time[:room_match.start()].strip(" -|,:")
            
            subject = after_time.strip()
            
            # Use spaCy to clean up subject name
            if subject and len(subject) > 2:
                doc = nlp(subject)
                # Take the main noun chunk or the whole text
                noun_chunks = list(doc.noun_chunks)
                if noun_chunks:
                    subject = " ".join(chunk.text for chunk in noun_chunks)
                
                entries.append(TimetableEntry(
                    day=current_day,
                    time=time_slot,
                    subject=subject[:100],  # Limit length
                    room=room,
                ))
    
    return entries
