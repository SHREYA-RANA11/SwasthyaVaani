cat > app/api/documents.py <<'PY'
import uuid
from pathlib import Path

from fastapi import (
    APIRouter, Depends, File, Form, HTTPException, UploadFile, status
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.medical_document import MedicalDocument
from app.models.user import User, UserRole


router = APIRouter(prefix="/documents", tags=["Medical Documents"])

ALLOWED_TYPES = {
    "discharge_summary",
    "medical_report",
    "other",
}


def get_document_directory() -> Path:
    directory = Path(settings.UPLOAD_DIR) / "medical_documents"
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def get_accessible_document(
    document_id: int,
    current_user: User,
    db: Session,
) -> MedicalDocument:
    document = db.query(MedicalDocument).filter(
        MedicalDocument.id == document_id
    ).first()

    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    if (
        current_user.role == UserRole.PATIENT
        and document.patient_id != current_user.id
    ):
        raise HTTPException(status_code=404, detail="Document not found")

    return document


@router.post("/", status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    document_type: str = Form(...),
    title: str = Form(...),
    description: str = Form(""),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != UserRole.PATIENT:
        raise HTTPException(
            status_code=403,
            detail="Only patients can upload their own documents",
        )

    if document_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid document type",
        )

    if not title.strip():
        raise HTTPException(status_code=400, detail="Title is required")

    # Read at most the configured limit plus one byte.
    max_size = settings.MAX_UPLOAD_MB * 1024 * 1024
    data = await file.read(max_size + 1)

    if not data:
        raise HTTPException(status_code=400, detail="Empty file")

    if len(data) > max_size:
        raise HTTPException(status_code=413, detail="File exceeds upload limit")

    # Validate actual PDF signature, not just filename or MIME type.
    if not data.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Only valid PDF files are allowed")

    original_name = (file.filename or "document.pdf").replace("\\", "/").split("/")[-1]
    if not original_name.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="File must have a .pdf extension")

    stored_name = f"{uuid.uuid4().hex}.pdf"
    directory = get_document_directory()
    file_path = directory / stored_name

    document = MedicalDocument(
        patient_id=current_user.id,
        title=title.strip(),
        document_type=document_type,
        original_filename=original_name[:255],
        stored_filename=stored_name,
        content_type="application/pdf",
        description=description.strip() or None,
    )

    try:
        file_path.write_bytes(data)
        db.add(document)
        db.commit()
        db.refresh(document)
    except Exception:
        db.rollback()
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="Could not save document")

    return {
        "id": document.id,
        "title": document.title,
        "document_type": document.document_type,
        "filename": document.original_filename,
        "created_at": document.created_at,
        "message": "Document uploaded successfully",
    }


@router.get("/")
def list_documents(
    patient_id: int = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(MedicalDocument)

    if current_user.role == UserRole.PATIENT:
        query = query.filter(
            MedicalDocument.patient_id == current_user.id
        )
    elif patient_id is not None:
        query = query.filter(
            MedicalDocument.patient_id == patient_id
        )

    documents = query.order_by(
        MedicalDocument.created_at.desc()
    ).all()

    return [
        {
            "id": doc.id,
            "patient_id": doc.patient_id,
            "title": doc.title,
            "document_type": doc.document_type,
            "filename": doc.original_filename,
            "content_type": doc.content_type,
            "description": doc.description,
            "created_at": doc.created_at,
        }
        for doc in documents
    ]


@router.get("/{document_id}/file")
def download_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = get_accessible_document(document_id, current_user, db)

    directory = get_document_directory().resolve()
    file_path = (directory / document.stored_filename).resolve()

    if file_path.parent != directory or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Document file not found")

    return FileResponse(
        path=file_path,
        media_type="application/pdf",
        filename=document.original_filename or "document.pdf",
    )


@router.delete("/{document_id}")
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = get_accessible_document(document_id, current_user, db)

    if (
        current_user.role == UserRole.HEALTHCARE_WORKER
        or (
            current_user.role == UserRole.PATIENT
            and document.patient_id != current_user.id
        )
    ):
        raise HTTPException(status_code=403, detail="You cannot delete this document")

    directory = get_document_directory().resolve()
    file_path = (directory / document.stored_filename).resolve()

    if file_path.parent != directory:
        raise HTTPException(status_code=400, detail="Invalid stored file path")

    db.delete(document)
    db.commit()

    file_path.unlink(missing_ok=True)

    return {"message": "Document deleted successfully"}
PY