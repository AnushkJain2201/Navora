# Navora

**An AI travel companion for historical landmarks in India and Egypt.**
Point your camera at a monument to find out what it is, ask questions about its history, and plan a day-by-day trip with a cost estimate that respects your budget.

> **Live demo:** [Navora](https://navorahistory.in) &nbsp;|&nbsp; **Demo video:** [Click here](https://drive.google.com/file/d/1b1WnS7y6wDOLGj27RYCY6f7nb_STELjT/view?usp=sharing)

## Screenshots

| Home | Chat | 
|---|---|
| ![Home](docs/images/landing-page.png) | ![Chat](docs/images/chat-streaming.png) 

| Planned trip | Scanned landmark |
|---|---|
| ![Planned trip](docs/images/planned-trip.png) | ![Scanned landmark](docs/images/scan-result.png) 

## What it does

- **Scan a landmark.** Take a photo and the vision model identifies the monument and its notable features. Your scan history is kept, and the photos stay private to you.
- **Ask about history.** A chat assistant answers questions grounded in a landmark knowledge base (retrieval-augmented generation). Answers stream in word by word and show the sources they used. Conversations are saved and get automatic titles.
- **Plan a trip.** Give a destination, number of days, travellers and budget. Navora produces a day-by-day itinerary with themes, a route on a map and a cost breakdown, then tells you whether it fits your budget. Saved trips live on a My Trips page.
- **Find what's nearby.** Geospatial search returns landmarks close to a location.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, TypeScript (strict), Tailwind CSS v4, shadcn/ui, Leaflet |
| Backend | Spring Boot 3.5, Java 17, Spring Security with JWT, JPA, Flyway, springdoc (OpenAPI), Actuator |
| AI service | Python, FastAPI, LangChain, LangGraph, OpenAI (`gpt-4o-mini`, `gpt-4o`, `text-embedding-3-small`) |
| Data | PostgreSQL with pgvector and PostGIS, RustFS (S3-compatible object storage) |
| Infrastructure | Docker, Docker Compose, Caddy (automatic HTTPS), GitHub Actions, GitHub Container Registry |

## Architecture

```mermaid
flowchart LR
    user([Browser]) -->|HTTPS| caddy[Caddy]
    caddy --> nginx["Frontend<br/>nginx + React"]
    nginx -->|"/api"| backend["Backend<br/>Spring Boot"]
    backend --> ai["AI service<br/>FastAPI + LangGraph"]
    backend --> pg[("PostgreSQL<br/>pgvector + PostGIS")]
    backend --> s3[("RustFS")]
    ai --> pg
    ai --> openai{{OpenAI}}
```

The backend is the only public API. The AI service is reachable only inside the Docker network. See [docs/architecture.md](docs/architecture.md) for the request flows, CI/CD pipeline and design decisions.

## Engineering highlights

- **Retrieval-augmented chat with streaming.** Server-sent events flow from the AI service through Spring Boot and an unbuffered proxy to the browser, with transactional rollback if a stream fails.
- **Reliable cost estimates.** The model estimates individual costs, but code does the arithmetic and the budget comparison, because language models are unreliable at maths.
- **Production hardening.** Per-user rate limits on AI endpoints and per-IP limits on login, layered timeouts, private image access with owner checks, secrets required at startup, and request size limits.
- **CI/CD.** GitHub Actions runs frontend, AI service and backend (against a real Postgres) tests plus a Docker build check, then publishes images to GHCR on merge.
- **Reproducible deployment.** One Compose file and one script deploy the whole stack behind Caddy with automatic HTTPS.

## Run it locally

Requirements: Docker Desktop and an OpenAI API key.

```bash
git clone https://github.com/anushkjain2201/Navora.git
cd Navora

# Create a .env file in the repo root with your settings (see .env.example)
# At minimum: OPENAI_API_KEY and JWT_SECRET (32+ characters)

docker compose up -d --build
```

Open <http://localhost:5173>. The API documentation is served by the backend through Swagger UI in development.

To run the tests:

```bash
cd backend && JWT_SECRET=local-test-secret-at-least-32-characters-long ./mvnw test   # needs the Postgres container running
cd ai-service && pytest
cd frontend && npm test
```

## Deploy

The `deploy/` folder holds the production setup: `docker-compose.prod.yml`, a `Caddyfile`, an `.env.prod.example` template and `deploy.sh`.

```bash
cp deploy/.env.prod.example deploy/.env   # fill in domain and secrets
./deploy/deploy.sh                        # pulls the latest images and restarts what changed
```

Images are built by CI and published to GitHub Container Registry. The images are built for x86 (amd64) servers.

## Project structure

```
Navora/
  frontend/     React app and the nginx config used in its image
  backend/      Spring Boot API
  ai-service/   FastAPI service: RAG, vision, trip planning
  infra/        Postgres image (pgvector + PostGIS) and landmark seed data
  deploy/       Production compose, Caddy and deploy script
  docs/         Architecture notes
  .github/      CI workflows
```

## Roadmap

- Multi-language answers
- Offline-friendly landmark packs
- More destinations beyond India and Egypt

## Author

Built by Anushk Jain.