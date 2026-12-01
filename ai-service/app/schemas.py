from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class LanguageInfo(BaseModel):
    code: str
    name: str
    native_name: str
    script: str


class TranscribeRequest(BaseModel):
    audio_base64: Optional[str] = None
    sample_rate: int = 16000
    hint_language: Optional[str] = None
    demo_text: Optional[str] = None
    demo_language: Optional[str] = None


class TranscribeResponse(BaseModel):
    text: str
    detected_language: str
    language_confidence: float
    asr_confidence: float
    provider: str
    is_ai_generated: bool = True
    is_demo: bool = False
    duration_ms: int = 0


class LanguageDetectRequest(BaseModel):
    text: str


class LanguageDetectResponse(BaseModel):
    language_code: str
    language_name: str
    confidence: float


class MetadataCandidate(BaseModel):
    mp_id: str
    mp_code: str
    full_name: str
    party_short: str
    constituency: str
    seat_number: Optional[str] = None
    voiceprint_score: Optional[float] = None
    roster_scheduled: bool = False
    chair_announced: bool = False


class DiarizeIdentifyRequest(BaseModel):
    audio_base64: Optional[str] = None
    transcript_text: Optional[str] = None
    diarization_label: str = "SPEAKER_00"
    candidates: List[MetadataCandidate] = Field(default_factory=list)


class DiarizeIdentifyResponse(BaseModel):
    diarization_label: str
    mp_id: Optional[str] = None
    mp_name: str = "UNKNOWN SPEAKER"
    is_unknown_speaker: bool = True
    verification_status: str = "UNKNOWN"  # VERIFIED | CORROBORATED | UNVERIFIED | UNKNOWN
    confidence: float = 0.0
    evidence_summary: str
    diarization_only: bool = True


class TranslateRequest(BaseModel):
    text: str
    source_language: str = "en"
    target_languages: List[str] = Field(default_factory=lambda: ["ta", "hi", "en"])
    preserve_parliamentary_terms: bool = True


class TranslationItem(BaseModel):
    target_language: str
    translated_text: str
    confidence: float
    preserved_terms: List[Dict[str, str]] = Field(default_factory=list)
    provider: str
    is_ai_generated: bool = True


class TranslateResponse(BaseModel):
    source_language: str
    source_text: str
    translations: List[TranslationItem]


class PipelineChunkRequest(BaseModel):
    house_code: str = "LOK_SABHA"
    session_id: Optional[str] = None
    audio_base64: Optional[str] = None
    demo_text: Optional[str] = None
    demo_language: Optional[str] = None
    diarization_label: str = "SPEAKER_01"
    target_languages: List[str] = Field(default_factory=lambda: ["ta", "hi", "en", "bn", "te"])
    candidates: List[MetadataCandidate] = Field(default_factory=list)


class PipelineChunkResponse(BaseModel):
    house_code: str
    speech_detected: bool
    transcript: TranscribeResponse
    speaker: DiarizeIdentifyResponse
    translations: List[TranslationItem]
