# MAKKALAVAI — Architecture & Verification Reference

## 1. System Overview
MAKKALAVAI consists of four coordinated layers:
1. **Frontend (`frontend/`)**: React 19 + Vite + TypeScript + Tailwind CSS + Framer Motion + Zustand + Recharts + Socket.IO Client.
2. **Backend (`backend/`)**: Node.js + Express + TypeScript + Prisma ORM + Socket.IO + Zod + JWT RBAC + Multer uploads.
3. **AI Service (`ai-service/`)**: Python FastAPI service exposing `/api/v1/asr/transcribe`, `/api/v1/language/detect`, `/api/v1/diarize/identify`, `/api/v1/translate`, and `/api/v1/pipeline/process-chunk`.
4. **PostgreSQL (`database/` & `backend/prisma/`)**: 17 normalized Prisma models (`User`, `Role`, `MP`, `PoliticalParty`, `Constituency`, `State`, `ParliamentHouse`, `ParliamentSession`, `ParliamentSeat`, `SpeakerEvent`, `Speech`, `Transcript`, `Translation`, `MPAttendance`, `MPAvatar`, `LiveStream`, `AdminAuditLog`).

## 2. Socket.IO Real-Time Event Contract
- `session:status`
- `speaker:changed`
- `speaker:unknown`
- `speech:started`
- `speech:ended`
- `transcript:updated`
- `translation:updated`
- `seat:highlight`
- `stream:status`

## 3. Integrity & Verification Policies
- **Diarization ≠ Identity Verification**: Diarization labels alone cannot confirm an MP identity. Uncorroborated or sub-threshold turns emit `speaker:unknown` and render `UNKNOWN SPEAKER` without highlighting a seat or displaying a cartoon avatar.
- **Illustrative Seating Disclosure**: Hemicycle coordinates are labeled Illustrative unless explicitly verified (`isVerified = true`) by an Admin.
- **Demo Mode Separation**: Development simulated stream events are tagged `isDemo = true` and never presented as live parliamentary broadcasts.
