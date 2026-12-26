# SmartRoute AI — Deterministic LLM Fallback & Caching Gateway

SmartRoute AI is a production-grade request-routing gateway that intercepts incoming user queries with **pattern-based deterministic rules** (supporting typed placeholders like `{order_id}`, `{email}`, `{plan}`) before falling back to an LLM API.

- **Sub-15ms Deterministic Hits:** Cached rule evaluation cuts latency from ~500–800ms+ down to `<15ms`.
- **Auto-Rule Mining:** Clusters repeated LLM fallback queries and lets admins promote them into deterministic rules in one click.
- **RBAC & Live Cache Invalidation:** JWT-protected rule management (`admin` vs. `viewer`) with instant in-memory / Redis cache invalidation.
- **Zero-Config Local Mode:** Runs out of the box with no external API keys or database required (auto-falls back to simulated LLM & local JSON store when `LLM_API_KEY` / `DATABASE_URL` are unset).

---

## Architecture

```mermaid
flowchart LR
    Client["Client / Playground UI"] --> Gateway["Express API Gateway (POST /api/query)"]
    Gateway --> Cache["Rule Cache (In-Memory TTL / Redis)"]
    Cache --> Engine["Deterministic Rule Engine"]
    Engine -->|"Rule Match (<15ms)"| Resp1["Template Response + Saved Cost"]
    Engine -->|"No Match"| LLM["LLM Adapter (Gemini / OpenAI / Mock)"]
    LLM --> Resp2["LLM Response + Token Cost"]
    Resp1 --> Logger["Traffic Logger (Postgres / Local Store)"]
    Resp2 --> Logger
    Logger --> Miner["Auto-Rule Miner (GET /api/analytics/suggestions)"]
```

---

## Quick Start (Local Development)

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
The backend starts on `http://localhost:4000` and automatically seeds **10 sample rules** and **120 historical request logs**.

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:3000` to access the Observability Dashboard.

### 3. Docker Compose (Full Stack + Postgres + Redis)
```bash
docker-compose up --build
```

---

## Running Tests & Load Benchmarks

### Unit & Integration Tests (Jest + Supertest)
```bash
cd backend
npm test
```

### k6 Load Test
```bash
k6 run load-test.js
```

### Sample Benchmark Profile
| Route Path | Median Latency | p95 Latency | Token Cost / Req |
| :--- | :--- | :--- | :--- |
| **Deterministic Rule Hit** | `~1.8 ms` | `< 10 ms` | `$0.0000` (100% saved) |
| **LLM Fallback (Simulated/API)** | `~450 ms` | `~780 ms` | `~$0.0004` |

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/query` | Public | Route query through deterministic rules or LLM fallback |
| `POST` | `/api/auth/login` | Public | Issue JWT (`admin`/`admin123` or `viewer`/`viewer123`) |
| `GET` | `/api/rules` | `viewer`, `admin` | List all deterministic rules |
| `POST` | `/api/rules` | `admin` | Create a new rule and invalidate cache |
| `PUT` | `/api/rules/:id` | `admin` | Update an existing rule and invalidate cache |
| `PATCH` | `/api/rules/:id/toggle` | `admin` | Toggle rule active/inactive live |
| `DELETE` | `/api/rules/:id` | `admin` | Delete rule and invalidate cache |
| `POST` | `/api/rules/test` | `viewer`, `admin` | Test a pattern + template against a sample query |
| `GET` | `/api/analytics/overview` | Public | KPI summary, median latencies, and hourly time-series |
| `GET` | `/api/analytics/suggestions` | Public | Auto-mined rule suggestions from repeated LLM fallbacks |
| `GET` | `/health` | Public | Service health check |
| `GET` | `/metrics` | Public | Prometheus-compatible plain-text metrics |
