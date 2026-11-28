
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator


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

    @model_validator(mode="after")
    def validate_update(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")

        required_fields = {"title", "category", "language", "content"}

        for field in required_fields:
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")

        return self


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
