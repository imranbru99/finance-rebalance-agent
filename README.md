# Basis Desk

Basis Desk is a personal finance worksheet. A person sets a target mix for cash, bonds, equities, and other in basis points. Those four numbers must sum to 10000. Holdings are stored as integer cents. A rebalancer measures drift and writes a class-level trade list. It does not connect to a brokerage, it does not call a market data API, and it does not recommend a security.

This is a worksheet. It is not personalized investment, tax, or legal advice.

Website: https://imrandev.bd

## Features

- **Enter the target.** Cash, bonds, equities, and other are stored as basis points. The server rejects a mix that does not sum to 10000.
- **Enter holdings in cents.** You type dollars. The database stores cents. Several holdings can share a class. The class total is what drift uses.
- **Measure drift.** Current basis points come from an integer split of 10000 across the class totals. Drift equals current basis points minus target basis points.
- **Draft lines outside tolerance.** The default band is 100 basis points. A class inside that band is skipped. Each remaining line is a buy or sell of the cents needed to reach the target slice.
- **Accept or dismiss.** The status becomes accepted or dismissed. Holding rows stay as you typed them. Nothing is sent to a broker.
- **Queue the same work.** An administrator can enqueue REBALANCE for one worksheet or for every worksheet. npm run jobs runs the same processor.

## Requirements

- Node.js 20 or newer
- No paid API keys

## Setup

```bash
npm install
npx prisma db push
npm run db:seed
npm run check
npm run build
```

`npm run check` confirms the integer math: basis points sum to 10000, the seeded household produces the expected buy and sell cents, and a 600 basis point tolerance skips classes inside the band.

Run the app:

```bash
npx next dev -p 3210
```

Open http://localhost:3210.

Process the job queue (the same processor the admin button uses):

```bash
npm run jobs
```

The seed leaves a pending `REBALANCE` job for the planning sample worksheet. `npm run jobs` turns that into a proposal when `rebalanceEnabled` is true.

## Logins

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@rebalance.test | Admin12345! |
| Staff | staff@rebalance.test | Staff12345! |
| User | user@rebalance.test | User12345! |

Staff can review worksheets, run jobs, and edit catalog content. Staff cannot edit role permissions, change a person's role, or delete a user. Those checks are stored in `RolePermission` and enforced again in the server actions.

## Math

- Target slices are basis points and must sum to 10000.
- Holding values are integer cents.
- Current basis points are an integer split of 10000 across class totals (largest remainder).
- Drift = current basis points − target basis points.
- The proposal amount is the cents required to reach the target slice for that class.
- A class is skipped when the absolute drift is less than or equal to `toleranceBps` (default 100).
- Accepting or dismissing a proposal records the decision. It does not change holding values and it does not send an order.

`rebalanceEnabled` is a setting. When it is false, new proposals are not created. The admin settings screen and the job result both say so.

## Routes

Public: `/`, `/worksheet`, `/features`, `/pricing`, `/blog`, `/blog/[slug]`, `/about`, `/contact`, `/disclaimer`, `/privacy`, `/terms`, `/login`, `/register`, `/403`, `/server-error`.

Desk: `/desk`, `/targets`, `/holdings`, `/holdings/new`, `/holdings/[id]`, `/runs`, `/runs/[id]`, `/notifications`, `/settings`.

Admin: `/admin`, `/admin/portfolios`, `/admin/portfolios/[id]`, `/admin/holdings`, `/admin/holdings/[id]`, `/admin/runs`, `/admin/runs/[id]`, `/admin/users`, `/admin/users/[id]`, `/admin/roles`, `/admin/audit`, `/admin/jobs`, `/admin/settings`, `/admin/blog`, `/admin/blog/new`, `/admin/blog/[id]`, `/admin/messages`, `/admin/testimonials`, `/admin/pricing`, `/admin/notifications`, `/admin/media`.

CSV (staff and admin): `/api/export/holdings`, `/api/export/runs`, `/api/export/trades`.

A thrown page error is handled by `src/app/error.tsx`. `/server-error` explains that failure. There is no `/500` route.

## Models

User, Role, Permission, RolePermission, Portfolio, TargetSlice, Holding, RebalanceRun, TradeProposal, Notification, AuditLog, MediaAsset, Setting, BlogPost, ContactMessage, Testimonial, PricingPlan, Job.

## Environment

Copy `.env.example` to `.env`. `JWT_SECRET` must be at least 32 characters. `DATABASE_URL` points at the SQLite file under `prisma/`.

## Contact
Imran Ahmed
Email: me@imrandev.bd
GitHub: https://github.com/imranbru99
