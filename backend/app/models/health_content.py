
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)

from app.core.database import Base


class HealthContent(Base):
    __tablename__ = "health_contents"

    id = Column(Integer, primary_key=True, index=True)

    title = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False)
    language = Column(String(50), nullable=False, default="English")

    summary = Column(String(500), nullable=True)
    content = Column(Text, nullable=False)

    is_published = Column(Boolean, default=False, nullable=False)

    created_by_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
