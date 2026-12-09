
from typing import Literal

from pydantic import BaseModel, Field, field_validator


SupportedLanguage = Literal[
    "English",
    "Hindi",
    "Gujarati",
    "Marathi",
    "Bengali",
    "Tamil",
    "Telugu",
    "Kannada",
    "Malayalam",
    "Punjabi",
    "Odia",
    "Assamese",
]


class HealthQuestion(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    language: SupportedLanguage = "English"

    @field_validator("question")
    @classmethod
    def clean_question(cls, value):
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Please enter a valid health question.")
        return value


class PrescriptionSource(BaseModel):
    prescription_id: int
    prescription_title: str
    prescription_date: str | None = None


class HealthAnswer(BaseModel):
    question: str
    answer: str
    language: str
    sources: list[PrescriptionSource] = Field(default_factory=list)
    disclaimer: str = (
        "This information is for health education only, "
        "not a medical diagnosis. Verify medication instructions "
        "with a qualified healthcare professional."
    )
