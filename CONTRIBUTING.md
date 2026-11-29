# Contributing to Slonest

Thank you for your interest in contributing to **Slonest** (_Slow the scroll, bring out their best._).  
Whether you are fixing a bug, improving accessibility, refining documentation, or building features across the monorepo, contributions are welcome.

## Core Contributors

- **Gilang Nanda Saputra** ([@gilngns](https://github.com/gilngns)) — Team Lead (Techcomfest) · `nsgilang62@gmail.com`
- **Azka Marta Viqar** ([@azbytex](https://github.com/azbytex)) — Core Maintainer · `azkamv4@gmail.com`

## Repository Layout

Slonest is organized as an npm workspaces + Turborepo monorepo:

| Workspace            | Stack                                              | Purpose                                                          |
| -------------------- | -------------------------------------------------- | ---------------------------------------------------------------- |
| `apps/frontend`      | Next.js 15, React 19, Tailwind CSS, Socket.IO      | Landing page, Parent & Child modes, `/simulasi`, Memory Book PWA |
| `apps/backend`       | Fastify 5, Socket.IO, Drizzle ORM, PostgreSQL      | Backend API and real-time room service                           |
| `apps/ai`            | FastAPI, Ollama (`qwen2.5:3b`), Python 3.12 (`uv`) | Streaming AI story generation and YOLOv8n ONNX export            |
| `packages/contracts` | JavaScript, Zod, JSDoc                             | Shared Socket.IO event names and schemas                         |

See [docs/monorepo.md](docs/monorepo.md) for the full architecture overview.

## Getting Started

### Prerequisites

- **Node.js** `22.12+` (see `.nvmrc`) and **npm** `10+`
- **Docker** (optional, for local PostgreSQL and Ollama)
- **Python** `3.12+` and **[uv](https://docs.astral.sh/uv/)** (only if working on `apps/ai`)

### Local Setup

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/azbytex/slonest_frontend.git
   cd slonest_frontend
   ```
2. Install workspace dependencies:
   ```bash
   npm install
   ```
3. Copy the environment templates you need:
   ```bash
   cp apps/frontend/.env.example apps/frontend/.env
   cp apps/backend/.env.example apps/backend/.env
   cp apps/ai/.env.example apps/ai/.env
   ```
4. Start PostgreSQL and Ollama (if needed):
   ```bash
   npm run infra:up
   ```
5. Run the app you are working on:
   ```bash
   npm run dev:frontend
   # or run all workspaces:
   npm run dev
   ```

## Before Submitting a Pull Request

1. Create a descriptive branch from `main` (e.g., `feat/parent-timer`, `fix/landing-assets`, `docs/setup-guide`).
2. Keep changes scoped to the task and avoid committing `.env` files, secrets, `*.zip` archives, or large model weights (`*.pt`).
3. Follow [Conventional Commits](https://www.conventionalcommits.org/) for commit messages (`feat:`, `fix:`, `docs:`, `chore:`, `perf:`, `refactor:`).
4. Run the relevant verification checks from the repository root:
   ```bash
   npm run lint
   npm run typecheck
   npm run test
   npm run format:check
   npm run build
   ```
5. Open a Pull Request describing **what changed**, **why**, and **how it was tested** (include screenshots for UI changes).

## Questions or Security Issues

- For bugs and feature proposals, open an issue in this repository.
- For security vulnerabilities, please follow [SECURITY.md](SECURITY.md) instead of filing a public issue.
- Contributions to this project are licensed under the [MIT License](LICENSE).
