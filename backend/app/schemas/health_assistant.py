
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class HealthQuestion(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    language: Literal["English", "Hindi", "Gujarati"] = "English"

    @field_validator("question")
    @classmethod
    def clean_question(cls, value):
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Please enter a valid health question.")
        return value


class HealthAnswer(BaseModel):
    question: str
    answer: str
    language: str
    disclaimer: str = (
        "This information is for health education only, "
        "not a medical diagnosis. Please consult a qualified healthcare professional."
    )
