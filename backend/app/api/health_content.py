
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.health_content import HealthContent
from app.models.user import User, UserRole
from app.schemas.health_content import (
    HealthContentCreate,
    HealthContentUpdate,
    HealthContentOut,
)

router = APIRouter(
    prefix="/health-content",
    tags=["Healthcare Content Repository"],
)


@router.get("/", response_model=list[HealthContentOut])
def list_health_content(
    category: Optional[str] = None,
    language: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = db.query(HealthContent)

    # Patients can only see published content.
    if user.role == UserRole.PATIENT:
        query = query.filter(HealthContent.is_published.is_(True))

    if category:
        query = query.filter(HealthContent.category == category)

    if language:
        query = query.filter(HealthContent.language == language)

    return query.order_by(HealthContent.created_at.desc()).all()


@router.get("/{content_id}", response_model=HealthContentOut)
def get_health_content(
    content_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    article = db.query(HealthContent).filter(
        HealthContent.id == content_id
    ).first()

    if article is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Healthcare content not found",
        )

    if user.role == UserRole.PATIENT and not article.is_published:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Healthcare content not found",
        )

    return article


@router.post(
    "/",
    response_model=HealthContentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_health_content(
    body: HealthContentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(
        require_roles(UserRole.HEALTHCARE_WORKER, UserRole.ADMIN)
    ),
):
    if body.language not in {"English", "Hindi", "Gujarati"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Supported languages are English, Hindi and Gujarati",
        )

    article = HealthContent(
        **body.model_dump(),
        created_by_id=user.id,
    )

    db.add(article)
    db.commit()
    db.refresh(article)

    return article


@router.put("/{content_id}", response_model=HealthContentOut)
def update_health_content(
    content_id: int,
    body: HealthContentUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(
        require_roles(UserRole.HEALTHCARE_WORKER, UserRole.ADMIN)
    ),
):
    article = db.query(HealthContent).filter(
        HealthContent.id == content_id
    ).first()

    if article is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Healthcare content not found",
        )

    changes = body.model_dump(exclude_unset=True)

    if (
        "language" in changes
        and changes["language"] not in {"English", "Hindi", "Gujarati"}
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Supported languages are English, Hindi and Gujarati",
        )

    for field, value in changes.items():
        setattr(article, field, value)

    db.commit()
    db.refresh(article)

    return article


@router.delete("/{content_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_health_content(
    content_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(
        require_roles(UserRole.HEALTHCARE_WORKER, UserRole.ADMIN)
    ),
):
    article = db.query(HealthContent).filter(
        HealthContent.id == content_id
    ).first()

    if article is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Healthcare content not found",
        )

    db.delete(article)
    db.commit()
    return None
