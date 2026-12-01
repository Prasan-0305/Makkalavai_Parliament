<<<<<<< HEAD
# MAKKALAVAI

> **Every Voice. Every Language. One Parliament.**

MAKKALAVAI is an AI-powered Indian Parliamentary Monitoring Platform enabling citizens across linguistic backgrounds to follow **Lok Sabha** and **Rajya Sabha** proceedings in real time with interactive chamber seating maps, animated speaking MP cartoon avatars, verified speaker corroboration, and constitutional-grade multilingual translation across 15 Indian languages.

---

## Project Structure

```text
makkalavai/
├── frontend/          # React + Vite + TypeScript + Tailwind CSS + Framer Motion + Socket.IO
├── backend/           # Node.js + Express + TypeScript + Prisma ORM + Socket.IO + JWT + Zod
├── ai-service/        # Python FastAPI (ASR, Language Detection, Diarization+Verification, Translation)
├── database/          # Verified MP CSV datasets & local PostgreSQL data directory
├── docs/              # Architecture & contract documentation
├── scripts/           # Unified local full-stack runner & PGlite PostgreSQL server
├── docker-compose.yml # Production/containerized PostgreSQL, Redis, AI, Backend, Frontend
└── .env.example       # Environment variable template
```

---

## Implemented Pages

1. **Landing Page** (`/`)
2. **Main Dashboard** (`/dashboard`)
3. **Lok Sabha Live** (`/live/lok-sabha`)
4. **Rajya Sabha Live** (`/live/rajya-sabha`)
5. **All MPs Directory** (`/mps`)
6. **MP Profile** (`/mps/:id`)
7. **Parliamentary Seating Map** (`/seating-map`)
8. **Live Translation Workbench** (`/translation`)
9. **Speech Archives** (`/archives`)
10. **Analytics** (`/analytics`)
11. **Admin Dashboard** (`/admin`)
12. **Login & Citizen Registration** (`/login`)
13. **About MAKKALAVAI** (`/about`)

---

## Quick Start (Local Development — Zero External DB Required)

MAKKALAVAI includes a built-in persistent PGlite PostgreSQL server for local development when Docker or system PostgreSQL is not installed. Its default data directory is `%LOCALAPPDATA%\MAKKALAVAI\pglite` on Windows; set `MAKKALAVAI_PGLITE_DATA_DIR` to use another directory. Local startup applies the Prisma schema and seeds development data automatically. The local Prisma connection is configured for PGlite's single-connection server.

### 1. Run the Complete Stack
From `e:\makkalavai`:
```bash
node scripts/dev-all.mjs
```
This starts:
- **PostgreSQL**: `127.0.0.1:5432`
- **Python FastAPI AI Service**: `http://127.0.0.1:8000` (`/docs` for Swagger)
- **Backend API & Socket.IO**: `http://localhost:4000`
- **Frontend Web App**: `http://localhost:5173`

### 2. Development Seeded Credentials
- **Admin**: `admin@makkalavai.gov.in` / `Makkalavai@2026`
- **Moderator**: `reviewer@makkalavai.gov.in` / `Reviewer@2026`
- **Citizen**: `citizen@makkalavai.gov.in` / `Citizen@2026`

---

## Deploy to a VPS with Docker Compose

The Compose stack serves the frontend and backend through Caddy, which obtains and renews HTTPS certificates automatically. Only ports 80 and 443 are public; PostgreSQL, Redis, the backend, and the AI service stay on the private Compose network.

1. Point a DNS `A` record for your app domain to the VPS public IPv4 address. If you publish an `AAAA` record, it must point to a working IPv6 address on the VPS.
2. Install Docker Engine and the Docker Compose plugin on the VPS, then allow inbound TCP ports 80 and 443 (and UDP 443 for HTTP/3) in the VPS firewall/security group.
3. Copy the project to the VPS and create `.env.production` from `.env.production.example`. Set `DOMAIN` to the exact DNS name and use distinct, randomly generated values for `POSTGRES_PASSWORD` and `JWT_SECRET`. Keep this file private and out of source control.
4. From the project directory on the VPS, start the services:

   ```bash
   docker compose --env-file .env.production up -d --build
   ```

5. Check service status and logs:

   ```bash
   docker compose --env-file .env.production ps
   docker compose --env-file .env.production logs -f backend caddy
   ```

   When DNS has propagated and Caddy has issued a certificate, open `https://<your-domain>` and verify `https://<your-domain>/api/health`.

The first backend start applies the Prisma schema with `prisma db push`. The database and uploaded files persist in Docker volumes. Back up these volumes before upgrades or maintenance. Do not publish the database port to the internet.

The included seed script creates known development accounts and passwords; do not run it on a public deployment as-is. The AI integration defaults to demo mode. Configure and test any real AI provider credentials before changing that behavior.

To update after changing the source, run `docker compose --env-file .env.production up -d --build` again. To inspect deployment logs, use `docker compose --env-file .env.production logs -f`.

## Configure a YouTube Video Feed

Sign in to the app with an administrator or moderator account, open **Admin → Streams & Sessions**, select the relevant house, enter the video URL, and identify the channel or publisher accurately. Use a specific HTTPS video link such as `https://www.youtube.com/watch?v=VIDEO_ID` or `https://youtu.be/VIDEO_ID`; a channel page or `/live` handle URL is not enough to embed a specific video. Set the status to **Online — show video**, save, then open or refresh the corresponding Live page.

The app embeds YouTube's privacy-enhanced player and does not download or restream videos. A video must be public and allow embedding; YouTube or the publisher may restrict playback in some locations or prevent embedding. Only configure videos you are authorized to display.

---

## Verification & Tests

- **AI Service (`ai-service/`)**: `python -m pytest -v`
- **Backend (`backend/`)**: `npm run build && npm test`
- **Frontend (`frontend/`)**: `npm run build`
=======
# Makkalavai_Parliament
short it in 350 characters MAKKALAVAI is an AI-powered Indian Parliament monitoring platform that makes Lok Sabha and Rajya Sabha proceedings accessible through real-time speech transcription, multilingual translation, interactive seating maps, animated MP avatars, and searchable MP profiles. Every Voice. Every Language. One Parliament.
>>>>>>> 433635d684dae812ba8187fda2088e020dcc8d62
