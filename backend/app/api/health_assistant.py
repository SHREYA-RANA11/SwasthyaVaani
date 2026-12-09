from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.dependencies.auth import require_roles
from app.models.prescription import Prescription
from app.models.user import User, UserRole
from app.schemas.health_assistant import HealthQuestion, HealthAnswer
from app.services import ai

import os
import tempfile
from fastapi import Response
from app.services.gujarati_tts import generate_gujarati_audio
router = APIRouter(
prefix="/health-assistant",
    tags=["Health Assistant"],)
from pydantic import BaseModel, Field
class GujaratiSpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
@router.post("/ask", response_model=HealthAnswer)
def ask_health_question(
    payload: HealthQuestion,
    user: User = Depends(require_roles(UserRole.PATIENT)),
    db: Session = Depends(get_db),
):
    # Retrieve only prescriptions belonging to this patient
    # that have been reviewed by a healthcare professional.
    prescriptions = (
        db.query(Prescription)
        .options(joinedload(Prescription.medications))
        .filter(
            Prescription.patient_id == user.id,
            Prescription.status == "processed",
            Prescription.needs_review.is_(False),
            Prescription.reviewed_by_id.isnot(None),
            Prescription.reviewed_at.isnot(None),
        )
        .order_by(Prescription.created_at.desc())
        .all()
    )

    if not prescriptions:
        return HealthAnswer(
            question=payload.question,
            answer=(
                "I couldn't find a healthcare-worker-verified prescription "
                "in your account. Please ask your healthcare professional "
                "to review your uploaded prescription."
            ),
            language=payload.language,
        )

    prescription_context = []
    source_prescriptions = []

    for rx in prescriptions:
        complete_medicines = []
        incomplete_medicines = []

        for med in rx.medications:
            valid = (
                bool(med.name)
                and bool(med.dose)
                and med.frequency_per_day is not None
                and med.frequency_per_day >= 0
            )

            if valid and med.frequency_per_day > 0:
                valid = (
                    bool(med.times)
                    and len(med.times) == med.frequency_per_day
                    and all(bool(t) for t in med.times)
                )

            if valid:
                complete_medicines.append({
                    "name": med.name,
                    "dose": med.dose,
                    "frequency_per_day": med.frequency_per_day,
                    "times": med.times,
                    "duration_days": med.duration_days,
                    "food": med.food,
                    "instructions": med.instructions_simple,
                    "original_instructions": med.instructions_original,
                })
            else:
                incomplete_medicines.append({
                    "name": med.name,
                    "missing_or_unclear": True,
                })

        if not complete_medicines:
            continue

        prescription_context.append({
            "prescription_id": rx.id,
            "prescription_title": rx.title,
            "prescription_date": (
                rx.created_at.isoformat() if rx.created_at else None
            ),
            "diagnosis": rx.diagnosis,
            "medicines": complete_medicines,
            "incomplete_medicines": incomplete_medicines,
            "safety_instruction": (
                "Do not infer or invent any missing medication details. "
                "If asked about an incomplete medicine, explain that its "
                "instructions need healthcare-professional verification."
            ),
        })

        source_prescriptions.append(rx)

    if not prescription_context:
        return HealthAnswer(
            question=payload.question,
            answer=(
                "Your verified prescription does not currently contain "
                "complete medication details that I can safely explain. "
                "Please ask your doctor or pharmacist to verify them."
            ),
            language=payload.language,
        )

    try:
        print(
            f"Calling prescription AI for patient {user.id} "
            f"using {len(prescription_context)} verified prescription(s)."
        )

        answer = ai.answer_prescription_question(
            payload.question,
            payload.language,
            prescription_context,
        )

    except ai.AIError as exc:
        print(f"Prescription AI error: {exc}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The AI health assistant is temporarily unavailable.",
        )

    return HealthAnswer(
        question=payload.question,
        answer=answer,
        language=payload.language,
        sources=[
            {
                "prescription_id": rx.id,
                "prescription_title": rx.title,
                "prescription_date": (
                    rx.created_at.isoformat() if rx.created_at else None
                ),
            }
            for rx in source_prescriptions
        ],
    )
@router.post("/speak")
def speak_gujarati(
    payload: GujaratiSpeechRequest,
    user: User = Depends(require_roles(UserRole.PATIENT)),
):
    temp_path = None

    try:
        # Create a temporary WAV file
        fd, temp_path = tempfile.mkstemp(suffix=".wav")
        os.close(fd)

        generate_gujarati_audio(
            payload.text,
            temp_path,
        )

        with open(temp_path, "rb") as audio_file:
            audio_data = audio_file.read()

        return Response(
            content=audio_data,
            media_type="audio/wav",
        )

    except FileNotFoundError:
        raise HTTPException(
            status_code=503,
            detail="Gujarati TTS model is unavailable.",
        )

    except Exception as exc:
        print(f"Gujarati TTS error: {exc}")
        raise HTTPException(
            status_code=500,
            detail="Unable to generate Gujarati speech.",
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)