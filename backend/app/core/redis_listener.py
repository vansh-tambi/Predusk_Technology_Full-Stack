import asyncio
import json
import logging
from redis.asyncio import Redis
from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.db.models.document import Document, Job, DocumentStatus
from sqlalchemy.future import select

logger = logging.getLogger(__name__)

async def redis_listener():
    """Subscribe to Redis channel and update DB latest progress."""
    try:
        redis_client = Redis.from_url(settings.REDIS_URL, decode_responses=True)
        pubsub = redis_client.pubsub()
        await pubsub.subscribe("document_progress")
        logger.info("Subscribed to Redis channel: document_progress")

        async for message in pubsub.listen():
            if message['type'] == 'message':
                try:
                    payload = json.loads(message['data'])
                    doc_id = payload.get("document_id")
                    status = payload.get("status")
                    progress = payload.get("progress")
                    stage = payload.get("stage")
                    error = payload.get("error")

                    if not doc_id:
                        continue
                    
                    async with AsyncSessionLocal() as db:
                        # Find Job
                        result = await db.execute(select(Job).filter(Job.document_id == doc_id))
                        job = result.scalars().first()
                        
                        if job:
                            job.progress = progress
                            job.current_stage = stage
                            if error:
                                job.error_message = error
                        
                        # Note: The worker already sets document status when interacting with DB where explicitly requested,
                        # but as a fallback, the listener can also update the document status if needed.
                        doc_result = await db.execute(select(Document).filter(Document.id == doc_id))
                        doc = doc_result.scalars().first()
                        if doc and status:
                             doc.status = status
                             
                        await db.commit()
                            
                except Exception as e:
                    logger.error(f"Error processing redis message: {e}")
                    
    except Exception as e:
        logger.error(f"Redis listener failed: {e}")
        # Retry loop could be implemented here

def start_redis_listener():
    loop = asyncio.get_event_loop()
    loop.create_task(redis_listener())
