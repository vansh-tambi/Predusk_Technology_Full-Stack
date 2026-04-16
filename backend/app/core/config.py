from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "Document Extraction System"
    API_V1_STR: str = "/api"
    
    POSTGRES_USER: str = "devuser"
    POSTGRES_PASSWORD: str = "devpassword"
    POSTGRES_DB: str = "doc_extractor"
    
    # Needs to match the docker-compose service name if running in docker
    DATABASE_URL: str = "postgresql+asyncpg://devuser:devpassword@postgres:5432/doc_extractor"
    REDIS_URL: str = "redis://redis:6379/0"
    
    CELERY_BROKER_URL: str = "redis://redis:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://redis:6379/0"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding='utf-8')

settings = Settings()
