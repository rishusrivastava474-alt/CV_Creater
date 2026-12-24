from sqlalchemy import Column, Integer, String, Text, DateTime, JSON
from sqlalchemy.sql import func
from .database import Base

class Candidate(Base):
    __tablename__ = "candidates"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    address = Column(Text, nullable=False, default="")
    contact_number = Column(String(30), nullable=False, index=True)
    email_id = Column(String(254), nullable=False, index=True)
    qualification = Column(Text, nullable=False, default="")
    qualification_details = Column(JSON, nullable=False, default=dict)
    languages_known = Column(String(500), nullable=False, default="")
    registration_number = Column(String(100), nullable=False, default="", index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

class ExportRecord(Base):
    __tablename__ = "resume_exports"
    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    template_name = Column(String(100), nullable=False)
    candidate_count = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
