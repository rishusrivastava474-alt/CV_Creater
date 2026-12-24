from pydantic import BaseModel, EmailStr, Field, field_validator, ConfigDict
from typing import List, Dict, Any
import re

ALLOWED_QUALIFICATIONS = {"MBBS", "PG", "SuperSpeciality"}

class CandidateBase(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    address: str = Field(default="", max_length=3000)
    contact_number: str = Field(min_length=10, max_length=30)
    email_id: EmailStr
    qualification: List[str] = Field(default_factory=list)
    qualification_details: Dict[str, Any] = Field(default_factory=dict)
    languages_known: str = Field(default="", max_length=500)
    registration_number: str = Field(default="", max_length=100)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        return value.strip()

    @field_validator("contact_number")
    @classmethod
    def valid_phone(cls, value):
        cleaned = re.sub(r"[^0-9]", "", value)
        if not 10 <= len(cleaned) <= 15:
            raise ValueError("Enter a valid contact number (10–15 digits)")
        return value.strip()

    @field_validator("qualification")
    @classmethod
    def valid_qualifications(cls, values):
        invalid = set(values) - ALLOWED_QUALIFICATIONS
        if invalid:
            raise ValueError(f"Unsupported qualification: {', '.join(sorted(invalid))}")
        return list(dict.fromkeys(values))

class CandidateCreate(CandidateBase):
    pass

class CandidateUpdate(CandidateBase):
    pass

class CandidateOut(BaseModel):
    id: int
    name: str
    address: str
    contact_number: str
    email_id: str
    qualification: str
    qualification_details: Dict[str, Any] = Field(default_factory=dict)
    languages_known: str
    registration_number: str
    model_config = ConfigDict(from_attributes=True)

class ResumePDFRequest(BaseModel):
    candidate_id: int
    template_name: str = "Modern Medical"
