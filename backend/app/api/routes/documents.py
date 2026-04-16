import csv
import json
import io
import logging
from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from sqlalchemy import desc
from uuid import UUID

from app.db.session import get_db
from app.db.models.document import Document, Job, Result, DocumentStatus
from app.schemas.document import DocumentResponse, ProgressResponse, ResultUpdate
from app.workers.tasks import process_document

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/upload", response_model=DocumentResponse, status_code=202)
async def upload_document(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
) -> Any:
    """Upload a document and trigger processing."""
    file_bytes = await file.read()
    
    db_doc = Document(
        filename=file.filename,
        file_type=file.content_type or "application/pdf",
        file_size=len(file_bytes),
        status=DocumentStatus.QUEUED
    )
    db.add(db_doc)
    await db.flush()  # To get db_doc.id

    db_job = Job(
        document_id=db_doc.id,
        progress=0,
        current_stage="queued"
    )
    db.add(db_job)
    
    await db.commit()
    await db.refresh(db_doc)

    # Trigger Celery Task
    process_document.delay(str(db_doc.id))
    
    return db_doc

@router.get("/", response_model=List[DocumentResponse])
async def list_documents(
    skip: int = 0, limit: int = 100,
    search: str = None,
    status: DocumentStatus = None,
    db: AsyncSession = Depends(get_db)
) -> Any:
    """Retrieve all documents with optional filtering and search."""
    query = select(Document).options(selectinload(Document.job), selectinload(Document.result)).order_by(desc(Document.created_at)).offset(skip).limit(limit)
    
    if search:
        query = query.filter(Document.filename.ilike(f"%{search}%"))
    if status is not None:
        query = query.filter(Document.status == status)
        
    result = await db.execute(query)
    return result.scalars().all()

@router.get("/{id}", response_model=DocumentResponse)
async def get_document(
    id: UUID, db: AsyncSession = Depends(get_db)
) -> Any:
    """Get document details by ID, including jobs and results."""
    result = await db.execute(
        select(Document).options(selectinload(Document.job), selectinload(Document.result)).filter(Document.id == id)
    )
    doc = result.scalars().first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc

@router.get("/progress/{id}", response_model=ProgressResponse)
async def get_progress(
    id: UUID, db: AsyncSession = Depends(get_db)
) -> Any:
    """Poll endpoint for getting progress of a specific document."""
    # Find doc
    doc_res = await db.execute(select(Document).filter(Document.id == id))
    doc = doc_res.scalars().first()
    
    # Find job
    job_res = await db.execute(select(Job).filter(Job.document_id == id))
    job = job_res.scalars().first()
    
    if not doc or not job:
        raise HTTPException(status_code=404, detail="Document progress not found")
    
    return ProgressResponse(
        document_id=doc.id,
        progress=job.progress,
        current_stage=job.current_stage,
        status=doc.status
    )

@router.put("/{id}", response_model=DocumentResponse)
async def update_extracted_fields(
    id: UUID, update_data: ResultUpdate, db: AsyncSession = Depends(get_db)
) -> Any:
    """Update result fields."""
    result_q = await db.execute(select(Result).filter(Result.document_id == id))
    result = result_q.scalars().first()
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")
    
    if update_data.title is not None: result.title = update_data.title
    if update_data.category is not None: result.category = update_data.category
    if update_data.summary is not None: result.summary = update_data.summary
    if update_data.keywords is not None: result.keywords = update_data.keywords
        
    await db.commit()
    return await get_document(id, db)

@router.post("/finalize/{id}", response_model=DocumentResponse)
async def finalize_document(
    id: UUID, db: AsyncSession = Depends(get_db)
) -> Any:
    """Mark result as finalized."""
    result_q = await db.execute(select(Result).filter(Result.document_id == id))
    result = result_q.scalars().first()
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")
    
    result.finalized = True
    await db.commit()
    return await get_document(id, db)

@router.post("/retry/{id}", status_code=202)
async def retry_document(
    id: UUID, db: AsyncSession = Depends(get_db)
) -> Any:
    """Retry failed job."""
    doc_res = await db.execute(select(Document).filter(Document.id == id))
    doc = doc_res.scalars().first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    doc.status = DocumentStatus.QUEUED
    
    # Reset Job
    job_res = await db.execute(select(Job).filter(Job.document_id == id))
    job = job_res.scalars().first()
    if job:
        job.progress = 0
        job.current_stage = "retrying"
        job.error_message = None

    await db.commit()
    process_document.delay(str(doc.id))
    return {"message": "Retry queued"}

@router.get("/export/{id}")
async def export_results(
    id: UUID, format: str = "json", db: AsyncSession = Depends(get_db)
) -> Any:
    """Export result as JSON or CSV."""
    result_q = await db.execute(select(Result).filter(Result.document_id == id))
    res = result_q.scalars().first()
    if not res:
        raise HTTPException(status_code=404, detail="Result not found")

    data = {
        "title": res.title,
        "category": res.category,
        "summary": res.summary,
        "keywords": res.keywords,
        "finalized": res.finalized
    }

    if format.lower() == "json":
        return Response(content=json.dumps(data, indent=2), media_type="application/json", headers={"Content-Disposition": f"attachment; filename=result_{id}.json"})
    elif format.lower() == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(data.keys())
        # Keywords list to string
        data["keywords"] = ", ".join(data.get("keywords", [])) if data.get("keywords") else ""
        writer.writerow(data.values())
        return Response(content=output.getvalue(), media_type="text/csv", headers={"Content-Disposition": f"attachment; filename=result_{id}.csv"})
    else:
         raise HTTPException(status_code=400, detail="Invalid format")
