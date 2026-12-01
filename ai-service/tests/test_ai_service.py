from fastapi.testclient import TestClient
from app.main import app
from app.schemas import MetadataCandidate

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["supported_languages_count"] >= 14


def test_language_detection_tamil_and_hindi():
    res_ta = client.post("/api/v1/language/detect", json={"text": "மாண்புமிகு சபாநாயகர் அவர்களே"})
    assert res_ta.status_code == 200
    assert res_ta.json()["language_code"] == "ta"

    res_hi = client.post("/api/v1/language/detect", json={"text": "माननीय अध्यक्ष महोदय प्रश्न काल"})
    assert res_hi.status_code == 200
    assert res_hi.json()["language_code"] == "hi"


def test_diarization_only_returns_unknown_speaker():
    res = client.post(
        "/api/v1/diarize/identify",
        json={
            "diarization_label": "SPEAKER_02",
            "candidates": [
                {
                    "mp_id": "mp-1",
                    "mp_code": "LS18-001",
                    "full_name": "Sample MP",
                    "party_short": "DMK",
                    "constituency": "Thoothukkudi",
                    "voiceprint_score": 0.62,
                    "roster_scheduled": False,
                    "chair_announced": False,
                }
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_unknown_speaker"] is True
    assert data["mp_name"] == "UNKNOWN SPEAKER"


def test_corroborated_speaker_verifies():
    res = client.post(
        "/api/v1/diarize/identify",
        json={
            "diarization_label": "SPEAKER_01",
            "candidates": [
                {
                    "mp_id": "mp-1",
                    "mp_code": "LS18-001",
                    "full_name": "Kanimozhi Karunanidhi",
                    "party_short": "DMK",
                    "constituency": "Thoothukkudi",
                    "voiceprint_score": 0.81,
                    "roster_scheduled": True,
                    "chair_announced": True,
                }
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_unknown_speaker"] is False
    assert data["verification_status"] == "VERIFIED"


def test_translation_preserves_parliamentary_terms():
    res = client.post(
        "/api/v1/translate",
        json={
            "text": "Honourable Speaker, during Question Hour in Lok Sabha we discuss the Consolidated Fund of India.",
            "source_language": "en",
            "target_languages": ["ta", "hi"],
            "preserve_parliamentary_terms": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    ta = next(t for t in data["translations"] if t["target_language"] == "ta")
    assert "மக்களவை" in ta["translated_text"]
    assert len(ta["preserved_terms"]) >= 2
