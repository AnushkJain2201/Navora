# Navora architecture
 
## System overview
 
```mermaid
flowchart LR
    user([Visitor's browser])
    subgraph host["Single Linux server (Docker Compose)"]
        caddy["Caddy<br/>HTTPS, security headers"]
        nginx["Frontend container<br/>nginx + React build"]
        backend["Backend<br/>Spring Boot 3.5, Java 17<br/>JWT auth, rate limiting"]
        ai["AI service<br/>FastAPI, LangChain, LangGraph"]
        pg[("PostgreSQL<br/>pgvector + PostGIS")]
        s3[("RustFS<br/>S3-compatible photo storage")]
    end
    openai{{"OpenAI API<br/>gpt-4o-mini, gpt-4o,<br/>text-embedding-3-small"}}
 
    user -->|HTTPS| caddy --> nginx
    nginx -->|"/api/*"| backend
    backend -->|REST + SSE| ai
    backend --> pg
    backend -->|scan photos| s3
    ai --> pg
    ai --> openai
```
 
Only Caddy is exposed to the internet (ports 80 and 443). Everything else lives on a private Docker network.
 
## Streaming chat (RAG)
 
```mermaid
sequenceDiagram
    participant B as Browser
    participant N as nginx
    participant S as Spring Boot
    participant A as AI service
    participant P as PostgreSQL
    participant O as OpenAI
 
    B->>N: POST /api/chat/ask/stream (JWT)
    N->>S: proxy (buffering off)
    S->>S: rate limit check, load chat history
    S->>A: POST /ask/stream
    A->>P: vector search over landmark embeddings
    A->>O: prompt + retrieved context
    O-->>A: tokens
    A-->>S: SSE events (token, sources, done)
    S-->>B: SSE events, relayed as they arrive
    S->>P: save the answer and its sources
```
 
If the stream fails midway, the transaction rolls back, so no half-saved answer is stored.
 
## Scan: identify a landmark from a photo
 
```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Spring Boot
    participant A as AI service
    participant O as OpenAI vision
    participant R as RustFS
    participant P as PostgreSQL
 
    B->>S: POST /api/scans/identify (photo + location)
    S->>A: photo
    A->>O: identify landmark
    O-->>A: name, features, confidence
    A-->>S: result
    S->>R: store photo (private)
    S->>P: save scan with image key
    S-->>B: result + nearby landmarks
    B->>S: GET scan image (JWT, owner-checked)
```
 
## CI/CD
 
```mermaid
flowchart LR
    pr["Pull request"] --> ci
    subgraph ci["GitHub Actions"]
        fe["Frontend<br/>lint, test, build"]
        ais["AI service<br/>tests"]
        be["Backend<br/>Maven tests + Postgres"]
        dk["Docker build check"]
    end
    ci --> merge["Merge to main"]
    merge --> pub["Publish job<br/>push images to GHCR"]
    pub --> srv["Server: deploy.sh<br/>pull images, restart changed services"]
```
 
## Data model (high level)
 
- **users**, with hashed passwords and JWT-based sessions
- **landmarks**, with PostGIS coordinates and pgvector embeddings
- **scans**, with the stored image key, the identification result and a description
- **chat_sessions / chat_messages**, with auto-generated titles and the sources used for each answer
- **trips**, with days, themes and cost estimates
 
Schema changes are versioned with Flyway migrations.
 
## Key design decisions
 
| Decision | Why |
|---|---|
| Spring Boot as the only public API, AI service kept private | One place for auth, rate limits and persistence. The AI service never trusts the internet. |
| Trip costs: the model estimates, code sums and compares to the budget | Language models are unreliable at arithmetic, so the totals are computed in code. |
| Streaming over SSE with unbuffered proxying | Answers appear word by word instead of after a long wait. |
| Layered timeouts (DB, OpenAI client, backend, nginx) | A stuck dependency fails fast and visibly instead of hanging. |
| Private scan photos behind an owner-checked endpoint | Users can only ever load their own images. |
| In-memory rate limiter in the backend | Protects the OpenAI bill. A multi-instance setup would move counters to Redis. |
| Caddy in front | Automatic HTTPS, which browsers require for camera and geolocation. |
 