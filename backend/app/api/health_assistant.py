
from fastapi import APIRouter, Depends, HTTPException, status

from app.dependencies.auth import require_roles
from app.models.user import User, UserRole
from app.schemas.health_assistant import HealthQuestion, HealthAnswer
from app.services import ai

router = APIRouter(
    prefix="/health-assistant",
    tags=["Health Assistant"],
)


@router.post("/ask", response_model=HealthAnswer)
def ask_health_question(
    payload: HealthQuestion,
    user: User = Depends(require_roles(UserRole.PATIENT)),
):
    try:
        answer = ai.answer_health_question(
            payload.question,
            payload.language,
        )
    except ai.AIError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )

    return HealthAnswer(
        question=payload.question,
        answer=answer,
        language=payload.language,
    )
