# Urbaser Connect — Employee Intranet

A React + TypeScript employee portal with a Node.js, Express and MongoDB backend,
JWT authentication, role-based access control and an admin dashboard that manages
everything the portal shows.

The portal keeps the original charcoal-and-lime design, orbital hero, collapsible
sidebar and responsive layouts. What changed is where its content comes from: news,
applications, documents, the people directory and most of the on-screen copy are now
database records an administrator edits in the admin dashboard, not arrays in the
source.

```
intranet-ui/
├── src/                  React + TypeScript single-page app
│   ├── portal/           The employee portal (unchanged design, API-driven)
│   ├── admin/            Admin dashboard — 12 modules
│   ├── auth/             Login page and route guards
│   ├── lib/              API client, auth context, options, toasts
│   └── types/            Shared API types
└── server/               Express + TypeScript + Mongoose API
    ├── src/
    │   ├── config/       Environment validation, database connection
    │   ├── models/       10 Mongoose models
    │   ├── services/     Business logic
    │   ├── controllers/  HTTP handlers
    │   ├── routes/       Route definitions with permission guards
    │   ├── middleware/   Auth, RBAC, CSRF, validation, errors, rate limits
    │   ├── validators/   Zod request schemas
    │   └── seed/         Permissions, roles, super admin, demo content
    └── tests/            100 integration tests (Vitest + Supertest)
```

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB 6 or later, running locally or reachable by URI

## Setup

### 1. Database

Start MongoDB. With Homebrew on macOS:

```sh
brew services start mongodb-community
```

Or with Docker:

```sh
docker run -d --name intranet-mongo -p 27017:27017 -v intranet-mongo:/data/db mongo:7
```

No manual schema setup is needed — Mongoose creates the collections and indexes on
first connection.

### 2. API

```sh
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and set, at a minimum:

```ini
MONGODB_URI=mongodb://127.0.0.1:27017/intranet

# Generate each one with:
#   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...

# The first administrator, created by the seed script
SUPER_ADMIN_EMAIL=admin@yourcompany.com
SUPER_ADMIN_PASSWORD=ChooseAStrongPassword123
```

Seed the permissions, the five system roles, the super admin and the portal options:

```sh
npm run seed
```

To also load the portal's original demo content — 9 services, 8 news articles with
tags, 135 documents across three countries and the four directory people — run:

```sh
npm run seed:demo
```

Both are idempotent: running them again changes nothing, and an existing super
admin's password is never reset.

Then start the API:

```sh
npm run dev          # http://127.0.0.1:4000
```

### 3. Frontend

In a second terminal, from the repository root:

```sh
npm install
npm run dev          # http://127.0.0.1:5173
```

The dev server proxies `/api` and `/uploads` to the API, so the browser sees one
origin and the httpOnly session cookie works without any CORS concessions.

Open http://127.0.0.1:5173 for the portal and sign in at `/login` with the
`SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` from your `.env`.

## What the admin dashboard manages

| Module | What it controls |
| --- | --- |
| Dashboard | Live counts, recent content and the activity feed |
| User Management | Accounts, roles, status, directory visibility |
| Role Management | Roles and their permission sets, including custom roles |
| Permissions | The catalog of every permission the API enforces |
| Service Management | The portal's application tiles, their tabs and visibility |
| Application Options | Portal copy, page size and feature flags, read at runtime |
| Content Management | The portal's Documents section (folders per country) |
| News Management | Articles, publication, scheduling, revisions |
| Tags Management | Tags, their colours and usage counts |
| Media Library | Uploads, alternative text, reference-checked deletion |
| Activity Logs | The audit trail, including failed sign-ins |
| Settings | Your account, password change, effective permissions |

Navigation is filtered by the signed-in user's permissions, and every protected
operation is checked again on the server.

### Default roles

| Role | Can do |
| --- | --- |
| Super Admin | Everything, including creating roles and assigning permissions |
| Admin | Services, options, content, news, tags, media, audit log; user management only when granted |
| Content Manager | Create and publish content and news, manage tags and media |
| Editor | Edit content and news, but **not** publish without `content.publish` / `news.publish` |
| Viewer | Read-only access to the modules it is permitted to see |

## Testing

```sh
cd server
npm test
```

100 integration tests run against a separate `intranet_test` database
(`MONGODB_URI_TEST`), covering authentication, RBAC and privilege escalation,
services, application options, content, news with dynamic tags, media uploads,
CSRF, CORS, input scrubbing and the dashboard. See `TESTING.md` for the results.

```sh
cd server && npm run typecheck   # API
npx tsc --noEmit                 # frontend (from the repository root)
```

## Production build

```sh
cd server && npm run build && npm start     # dist/server.js
npm run build                               # frontend → dist/
```

See `DEPLOYMENT.md` for serving both behind one origin, and `API.md` for the
endpoint reference.

## Notes

- Secrets live in environment variables only. Application Options rejects any key
  that looks like a credential, so configuration cannot become a secret store.
- Uploaded files are written by a storage driver (local disk by default) and only
  their metadata is stored in MongoDB. The driver is swappable — see
  `server/src/utils/storage.ts`.
- Published content is the only thing the public API returns. Drafts, scheduled
  items and disabled services are filtered out server-side, not hidden in the UI.
