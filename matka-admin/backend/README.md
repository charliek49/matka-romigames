# Matka Backend API

Production-ready backend starter for admin panel + customer app.

## Stack

- Node.js + Express + TypeScript
- Prisma ORM
- SQLite by default (easy local setup), switchable to Postgres with env change + Prisma datasource update
- JWT auth
- Role based access (`SUPER_ADMIN`, `ADMIN`, `USER`)
- Wallet ledger + bet settlement

## Features Included

- User registration/login
- Profile endpoints
- Game listing
- Bet placement and history
- Wallet summary and transaction history
- Deposit/withdraw request flow
- Admin panel APIs:
  - dashboard stats
  - user list and block/unblock
  - create/update games
  - approve/reject transactions
  - declare result and settle pending bets

## Quick Start

```bash
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run dev
```

Server URL:

- `http://localhost:5000`
- Health endpoint: `GET /api/v1/health`

## Default Seed Admin

- Mobile: `9999999999`
- Password: `Admin@123`

Change seed credentials via env variables:

- `SEED_ADMIN_MOBILE`
- `SEED_ADMIN_PASSWORD`
- `SEED_ADMIN_NAME`

## Main API Routes

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/users/me`
- `PATCH /api/v1/users/me`
- `GET /api/v1/games`
- `GET /api/v1/games/:gameId`
- `POST /api/v1/bets/place`
- `GET /api/v1/bets/my`
- `GET /api/v1/wallet/summary`
- `GET /api/v1/wallet/transactions`
- `POST /api/v1/wallet/deposit-request`
- `POST /api/v1/wallet/withdraw-request`
- `GET /api/v1/results`

Admin routes (requires `ADMIN` or `SUPER_ADMIN` token):

- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/users`
- `PATCH /api/v1/admin/users/:userId/status`
- `GET /api/v1/admin/games`
- `POST /api/v1/admin/games`
- `PATCH /api/v1/admin/games/:gameId`
- `GET /api/v1/admin/transactions`
- `POST /api/v1/admin/transactions/:transactionId/approve`
- `POST /api/v1/admin/transactions/:transactionId/reject`
- `GET /api/v1/admin/bets`
- `POST /api/v1/admin/results/declare`

## Deployment

### Docker

```bash
docker compose up --build -d
```

### VM/Node Deploy

```bash
npm ci
npm run build
npm run prisma:deploy
npm run seed
npm run start
```

## White Label Readiness Notes

- Multi-tenant support is not enabled in this version (single operator).
- To sell as white label, add `tenantId` in all business tables and enforce tenant-level data isolation.
