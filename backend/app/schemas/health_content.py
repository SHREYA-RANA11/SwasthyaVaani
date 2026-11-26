
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class HealthContentCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    category: str = Field(min_length=2, max_length=100)
    language: str = Field(default="English", max_length=50)
    summary: Optional[str] = Field(default=None, max_length=500)
    content: str = Field(min_length=10)
    is_published: bool = False


class HealthContentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    category: Optional[str] = Field(default=None, min_length=2, max_length=100)
    language: Optional[str] = Field(default=None, max_length=50)
    summary: Optional[str] = Field(default=None, max_length=500)
    content: Optional[str] = Field(default=None, min_length=10)
    is_published: Optional[bool] = None


class HealthContentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: str
    language: str
    summary: Optional[str]
    content: str
    is_published: bool
    created_by_id: Optional[int]
    created_at: datetime
    updated_at: datetime
