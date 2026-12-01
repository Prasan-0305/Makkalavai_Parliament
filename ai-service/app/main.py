from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.schemas import (
    DiarizeIdentifyRequest,
    DiarizeIdentifyResponse,
    LanguageDetectRequest,
    LanguageDetectResponse,
    PipelineChunkRequest,
    PipelineChunkResponse,
    TranscribeRequest,
    TranscribeResponse,
    TranslateRequest,
    TranslateResponse,
)
from app.services.asr import detect_language_from_text, transcribe_audio
from app.services.diarization import identify_speaker
from app.services.glossary import LANGUAGE_MAP, PARLIAMENTARY_GLOSSARY, SUPPORTED_LANGUAGES
from app.services.translator import translate_text

app = FastAPI(
    title="MAKKALAVAI AI Speech & Translation Service",
    description="Real-time ASR, Indic Language Detection, Speaker Diarization + Metadata Corroboration, and Constitutional Glossary Translation.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "makkalavai-ai-service",
        "ai_provider": settings.ai_provider,
        "supported_languages_count": len(SUPPORTED_LANGUAGES),
        "verification_threshold": settings.speaker_verification_threshold,
        "external_keys_configured": {
            "openai": bool(settings.openai_api_key),
            "bhashini": bool(settings.bhashini_api_key),
            "indictrans": bool(settings.indictrans_endpoint),
        },
    }


@app.get("/api/v1/languages")
async def get_languages():
    return {"languages": SUPPORTED_LANGUAGES, "glossary_terms_count": len(PARLIAMENTARY_GLOSSARY)}


@app.post("/api/v1/asr/transcribe", response_model=TranscribeResponse)
async def asr_transcribe(req: TranscribeRequest):
    return await transcribe_audio(req)


@app.post("/api/v1/language/detect", response_model=LanguageDetectResponse)
async def detect_language(req: LanguageDetectRequest):
    code, conf = detect_language_from_text(req.text)
    info = LANGUAGE_MAP.get(code, {"name": "English"})
    return LanguageDetectResponse(language_code=code, language_name=info["name"], confidence=conf)


@app.post("/api/v1/diarize/identify", response_model=DiarizeIdentifyResponse)
async def diarize_and_identify(req: DiarizeIdentifyRequest):
    return identify_speaker(req)


@app.post("/api/v1/translate", response_model=TranslateResponse)
async def translate(req: TranslateRequest):
    return await translate_text(req)


@app.post("/api/v1/pipeline/process-chunk", response_model=PipelineChunkResponse)
async def process_chunk(req: PipelineChunkRequest):
    transcript = await transcribe_audio(
        TranscribeRequest(
            audio_base64=req.audio_base64,
            demo_text=req.demo_text,
            demo_language=req.demo_language,
        )
    )
    speaker = identify_speaker(
        DiarizeIdentifyRequest(
            audio_base64=req.audio_base64,
            transcript_text=transcript.text,
            diarization_label=req.diarization_label,
            candidates=req.candidates,
        )
    )
    trans_resp = await translate_text(
        TranslateRequest(
            text=transcript.text,
            source_language=transcript.detected_language,
            target_languages=req.target_languages,
            preserve_parliamentary_terms=True,
        )
    )
    return PipelineChunkResponse(
        house_code=req.house_code,
        speech_detected=bool(transcript.text.strip()),
        transcript=transcript,
        speaker=speaker,
        translations=trans_resp.translations,
    )
