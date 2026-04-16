from typing import Optional, List
from pydantic import BaseModel, UUID4
from datetime import datetime
from app.db.models.document import DocumentStatus

# --- Jobs ---
class JobBase(BaseModel):
    progress: int
    current_stage: str
    error_message: Optional[str] = None

class JobResponse(JobBase):
    id: UUID4
    document_id: UUID4
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# --- Results ---
class ResultBase(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    summary: Optional[str] = None
    keywords: Optional[List[str]] = None
    finalized: bool = False

class ResultUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    summary: Optional[str] = None
    keywords: Optional[List[str]] = None

class ResultResponse(ResultBase):
    id: UUID4
    document_id: UUID4
    created_at: datetime

    class Config:
        from_attributes = True

# --- Documents ---
class DocumentBase(BaseModel):
    filename: str
    file_type: str
    file_size: int

class DocumentResponse(DocumentBase):
    id: UUID4
    status: DocumentStatus
    created_at: datetime
    updated_at: datetime
    
    job: Optional[JobResponse] = None
    result: Optional[ResultResponse] = None

    class Config:
        from_attributes = True

class ProgressResponse(BaseModel):
    document_id: UUID4
    progress: int
    current_stage: str
    status: DocumentStatus
