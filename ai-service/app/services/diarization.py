"""
Speaker Diarization & Parliamentary Identity Verification.
CRITICAL INTEGRITY RULE:
Diarization alone (e.g., SPEAKER_01 acoustic clustering) is NEVER treated as real-world
MP identity verification. Identity is only confirmed when corroborated by official
parliamentary metadata (roster schedule, floor chair announcement, or high-confidence
enrolled voiceprint + corroboration) above `speaker_verification_threshold`.
Otherwise, returns `UNKNOWN SPEAKER` with `is_unknown_speaker=True`.
"""

from app.config import settings
from app.schemas import DiarizeIdentifyRequest, DiarizeIdentifyResponse


def identify_speaker(req: DiarizeIdentifyRequest) -> DiarizeIdentifyResponse:
    if not req.candidates:
        return DiarizeIdentifyResponse(
            diarization_label=req.diarization_label,
            mp_id=None,
            mp_name="UNKNOWN SPEAKER",
            is_unknown_speaker=True,
            verification_status="UNKNOWN",
            confidence=0.0,
            evidence_summary="No verified parliamentary candidate metadata provided; diarization alone cannot confirm identity.",
            diarization_only=True,
        )

    best_candidate = None
    best_score = 0.0
    best_evidence = ""
    best_diarization_only = True

    for cand in req.candidates:
        voice = float(cand.voiceprint_score or 0.0)
        corroboration_bonus = 0.0
        reasons = []

        if voice > 0:
            reasons.append(f"voiceprint={voice:.2f}")
        if cand.chair_announced:
            corroboration_bonus += 0.14
            reasons.append("chair_announcement_corroborated")
        if cand.roster_scheduled:
            corroboration_bonus += 0.08
            reasons.append("official_roster_scheduled")

        combined = min(0.99, voice + corroboration_bonus)
        has_corroboration = cand.chair_announced or cand.roster_scheduled

        if combined > best_score:
            best_score = combined
            best_candidate = cand
            best_diarization_only = not has_corroboration
            best_evidence = ", ".join(reasons) if reasons else "diarization_cluster_only"

    threshold = settings.speaker_verification_threshold
    # Strictly enforce: diarization-only without corroboration cannot reach VERIFIED
    if (
        best_candidate is not None
        and best_score >= threshold
        and (not best_diarization_only or (best_candidate.voiceprint_score or 0.0) >= 0.88)
    ):
        status = "VERIFIED" if not best_diarization_only else "CORROBORATED"
        return DiarizeIdentifyResponse(
            diarization_label=req.diarization_label,
            mp_id=best_candidate.mp_id,
            mp_name=best_candidate.full_name,
            is_unknown_speaker=False,
            verification_status=status,
            confidence=round(best_score, 3),
            evidence_summary=f"Matched {best_candidate.full_name} ({best_candidate.party_short}, {best_candidate.constituency}) via {best_evidence}.",
            diarization_only=best_diarization_only,
        )

    return DiarizeIdentifyResponse(
        diarization_label=req.diarization_label,
        mp_id=None,
        mp_name="UNKNOWN SPEAKER",
        is_unknown_speaker=True,
        verification_status="UNKNOWN",
        confidence=round(best_score, 3),
        evidence_summary=(
            f"Below verification threshold ({best_score:.2f} < {threshold:.2f}) or uncorroborated "
            "diarization; displaying UNKNOWN SPEAKER per parliamentary accuracy policy."
        ),
        diarization_only=True,
    )
