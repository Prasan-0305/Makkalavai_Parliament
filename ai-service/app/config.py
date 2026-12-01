from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    port: int = 8000
    ai_provider: str = "demo"
    openai_api_key: str = ""
    bhashini_api_key: str = ""
    bhashini_user_id: str = ""
    indictrans_endpoint: str = ""
    speaker_verification_threshold: float = 0.78
    diarization_min_corroboration: float = 0.72

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
