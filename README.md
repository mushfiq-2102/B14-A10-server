# LifeDrop — Blood Donation Application (Server)

**Live API URL:** https://your-server-url.vercel.app  <!-- replace after deployment -->
**Client repository:** https://github.com/your-username/blood-donation-client

## Purpose

REST API for the LifeDrop blood donation application. It handles authentication,
role-based access control, donation requests, donor search, funding payments, the
admin statistics, and the AI blood donation chatbot.

## Key features

- **Modular structure:** `routes -> controller -> service -> repository -> model`
  inside `src/modules/<name>`.
- **Better Auth + MongoDB adapter** for accounts, with server-owned `role`
  (`DONOR` default, `VOLUNTEER`, `ADMIN`) and `status` (`active`, `blocked`) fields.
- **JWT verification** on every private route. `GET /api/v1/auth/token` exchanges
  a valid session for a 15-minute JWT (signed with `JWT_SECRET`); `requireRole`
  verifies it and reloads the role and status from the database, so a role change
  or block applies immediately.
- **Donation requests:** create (active donors only), list with pagination and
  status filter, details, edit/delete (owner donor or admin), status updates
  (inprogress -> done/canceled), and donate (pending -> inprogress), using atomic
  state transitions.
- **Users (admin):** paginated list with status filter, block/unblock, change role.
- **Profile:** `GET/PATCH /api/v1/users/me` (email is never editable).
- **Public donor search** and **public pending requests**.
- **Funding:** SSLCommerz checkout, server-side validation of the payment
  (`val_id`, amount, currency), idempotent completion, paginated funding list.
- **Admin/Volunteer statistics** built with MongoDB aggregation (totals, requests
  by status, and requests per day, week, and month).
- **Gemini chatbot** grounded on a blood donation FAQ, with a medical-advice disclaimer.

## API overview

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/v1/auth/token` | session cookie |
| GET/PATCH | `/api/v1/users/me` | any signed-in role |
| GET | `/api/v1/donors` | public |
| GET | `/api/v1/donation-requests/pending` | public |
| POST | `/api/v1/donation-requests` | donor |
| GET | `/api/v1/donation-requests` | donor (own), volunteer/admin (all) |
| GET | `/api/v1/donation-requests/:id` | any signed-in role |
| PATCH/DELETE | `/api/v1/donation-requests/:id` | owner donor, admin |
| PATCH | `/api/v1/donation-requests/:id/status` | owner donor, volunteer, admin |
| PATCH | `/api/v1/donation-requests/:id/donate` | any signed-in role |
| GET/POST | `/api/v1/fundings`, `/api/v1/fundings/init` | any signed-in role |
| GET | `/api/v1/admin/dashboard/summary` | admin, volunteer |
| GET | `/api/v1/admin/users` | admin |
| PATCH | `/api/v1/admin/users/:id/role`, `/status` | admin |
| POST | `/api/v1/chats/general` | any signed-in role |

## Environment variables

Copy `.env.example` to `.env`. MongoDB credentials (`DB_USER`, `DB_PASS`, `DB_HOST`, or a full `DB_URI` for a local database), auth secrets, payment keys,
and the Gemini key are read from the environment only and are never committed.

## Run locally

```bash
npm install
cp .env.example .env   # fill in the values
npm run dev            # http://localhost:5000
```

Other scripts: `npm run build`, `npm start`, `npm run typecheck`.

## npm packages used

- `express` — HTTP server
- `mongodb` — MongoDB driver
- `better-auth`, `@better-auth/mongo-adapter` — authentication
- `jose` — JWT signing and verification
- `sslcommerz-lts` — SSLCommerz payments
- `@google/genai` — Gemini chatbot
- `dotenv` — environment variables
- `typescript`, `tsx`, `@types/express`, `@types/node` — tooling

## Admin access

Make a user an admin by editing the `role` field of that user in the `user`
collection to `ADMIN`.
