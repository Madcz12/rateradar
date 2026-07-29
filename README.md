# RateRadar

Logistics forecasting platform — pnpm + Turborepo monorepo.

## Structure

```
apps/
  frontend/   React 18 + Vite + Tailwind (Vitest)
  backend/    NestJS + Jest
  ml/         FastAPI + Uvicorn (pytest, Ruff) — managed with uv
packages/
  eslint-config/        ESLint 9 shared flat config
  typescript-config/   shared tsconfig bases
.docker/postgres/init.sql
docker-compose.yml     PostgreSQL 15 + PostGIS
```

## Getting started

```bash
pnpm install                  # install JS/TS workspaces
cd apps/ml && uv lock && cd -# pin Python deps for the ML service
docker compose up -d          # start PostgreSQL + PostGIS
pnpm dev                      # run all three dev servers via Turbo
pnpm test                     # run all test suites
pnpm lint                     # run all JS/TS linters
pnpm --filter ml lint         # run Ruff for the ML service
```

Ports: frontend `3000`, backend `3001`, ML `3002`, PostgreSQL `5432`.
See `.env.example` for environment variables.

## Tools

- **Node 20+**, **pnpm 11** (enable via `corepack enable pnpm`)
- **Python 3.12+** with [uv](https://docs.astral.sh/uv/)
- **Docker** (for PostgreSQL/PostGIS)