import time
import json
import random
from uuid import UUID
from app.workers.celery_app import celery_app
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.db.models.document import Document, Job, Result, DocumentStatus
from app.core.config import settings
import redis

sync_engine = create_engine(settings.DATABASE_URL.replace("postgresql+asyncpg", "postgresql"))
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=sync_engine)

redis_client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)

def publish_event(doc_id: str, status: str, progress: int, stage: str, error: str = None):
    # Worker: Publish events to channel "document_progress"
    payload = {
        "document_id": doc_id,
        "status": status,
        "progress": progress,
        "stage": stage,
        "error": error
    }
    redis_client.publish("document_progress", json.dumps(payload))

@celery_app.task(name="app.workers.tasks.process_document", bind=True)
def process_document(self, document_id: str):
    doc_uuid = UUID(document_id)
    
    # 1. Publish "job_queued"
    publish_event(document_id, DocumentStatus.QUEUED.value, 0, "job_queued")

    try:
        with SessionLocal() as db:
            doc = db.query(Document).filter(Document.id == doc_uuid).first()
            if not doc:
                return

            # 2. Update DB status -> processing
            doc.status = DocumentStatus.PROCESSING
            db.commit()

            # 3. Publish "job_started"
            publish_event(document_id, DocumentStatus.PROCESSING.value, 5, "job_started")
            time.sleep(1)

            # 4. Stage: document_parsing_started (progress 30)
            publish_event(document_id, DocumentStatus.PROCESSING.value, 30, "document_parsing_started")
            time.sleep(2)

            # 5. Stage: document_parsing_completed
            publish_event(document_id, DocumentStatus.PROCESSING.value, 40, "document_parsing_completed")
            time.sleep(1)

            # 6. Stage: field_extraction_started
            publish_event(document_id, DocumentStatus.PROCESSING.value, 50, "field_extraction_started")
            time.sleep(2)

            mock_categories = ["invoice", "report", "form"]
            title = doc.filename
            category = random.choice(mock_categories)
            summary = "This is a mock summary extracted from the document using simulated AI models."
            keywords = ["mock", category, "extracted", "data"]

            # 7. Update progress to 70
            publish_event(document_id, DocumentStatus.PROCESSING.value, 70, "field_extraction_in_progress")
            
            # 8. Store results in DB
            result = db.query(Result).filter(Result.document_id == doc_uuid).first()
            if not result:
                result = Result(
                    document_id=doc_uuid, 
                    title=title, 
                    category=category, 
                    summary=summary, 
                    keywords=keywords
                )
                db.add(result)
            else:
                result.title = title
                result.category = category
                result.summary = summary
                result.keywords = keywords
            db.commit()

            # 9. Stage: field_extraction_completed
            publish_event(document_id, DocumentStatus.PROCESSING.value, 90, "field_extraction_completed")
            time.sleep(1)

            # 10. Stage: job_completed (update progress to 100, update document status to completed)
            doc.status = DocumentStatus.COMPLETED
            db.commit()
            publish_event(document_id, DocumentStatus.COMPLETED.value, 100, "job_completed")

    except Exception as e:
        with SessionLocal() as db:
            doc = db.query(Document).filter(Document.id == doc_uuid).first()
            if doc:
                doc.status = DocumentStatus.FAILED
                db.commit()
        
        # publish "job_failed" and error
        publish_event(document_id, DocumentStatus.FAILED.value, 0, "job_failed", str(e))
        raise e
