# Sweety — Personal glucose journal

A small full-stack take-home built with React, Express and PostgreSQL. A user can register, log in, record and manage up to four readings per day, and view daily, month-to-date and previous-month summaries. The application stores readings only; it does not interpret them or recommend treatment. All demo data is synthetic.

## Prerequisites and quick start

- Node.js 22 LTS (20.19+ or 22.12+), npm, and a local PostgreSQL server (version 15+ recommended).
- In pgAdmin or psql, create an empty database named `sweety`. For instance, from psql: `CREATE DATABASE sweety;`.
- Extract the archive and open a terminal in the `sweety` folder.

```sh
npm ci
```

Copy `.env.example` to `.env` (Windows PowerShell: `Copy-Item .env.example .env`, macOS/Linux: `cp .env.example .env`). Update the local PostgreSQL username/password/host and generate a random JWT secret:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste that result as JWT_SECRET in .env. Do not commit .env. The API creates tables at startup; no manual schema import is needed. Use two terminals from the project root:

```sh
npm run server
```

```sh
npm run client
```

Open http://localhost:5173. The frontend proxies /api requests to the API at port 3001. To create a synthetic account with a few example readings:

```sh
npm run seed
```

Demo login: demo@example.com / demo-password. The seed only creates the demo account if it is absent.

## Checks

```sh
npm test
npm run build
```

The tests exercise the real Express endpoints with Supertest and the same SQL schema through PGlite (embedded PostgreSQL), so they do not need a separate database. The normal app uses node-postgres against a regular PostgreSQL server. Test coverage includes login, bcrypt hashes, user isolation, invalid values, unique slots, four-per-day limit, edit/delete, empty reports and date boundaries.

## Architecture

```text
React form and report views
         | JSON /api (Bearer token)
         v
Express routing + JWT authentication + validation
         | parameterized SQL; scope every reading query to user_id
         v
PostgreSQL: users, readings
```

Routes:

| Method | Endpoint | Use |
|---|---|---|
| POST | /api/auth/signup | Register and return JWT |
| POST | /api/auth/login | Verify user and return JWT |
| GET/POST | /api/readings | View own readings / add one |
| PUT/DELETE | /api/readings/:id | Update/delete own reading |
| GET | /api/reports?type=daily&date=2026-10-15 | Daily; also month-to-date and previous-month |

One unique database key on (user_id, reading_date, slot) prevents duplicates even under concurrent requests. With four allowed slots, at most four records can exist per day. Passwords are bcrypt-hashed. Every reading operation uses the JWT's authenticated ID, not a user ID supplied in a request. Reports return null statistics for an empty period, not false zeroes. The interface formats averages to one decimal.

## Demo checklist

1. Sign up and sign in, then add readings of 100 and 120 to two distinct slots.
2. Daily report: count 2, min 100, max 120, mean 110.0.
3. Edit the first reading and confirm the report updates; delete it and confirm the count.
4. Add the same slot on the same date twice: must be rejected.
5. Create another user and verify the original user's readings are invisible.
6. Select a date and switch between report periods. Previous month is the full calendar month before the selected date, including year rollover.
7. Capture actual screenshots or a 2–3 minute recording from your own fresh run.

## Notes

- Calendar days and future-date validation consistently use UTC. This avoids mixing client and server time zones, and is labeled on the screen. A production app would support the user's configured time zone.
- Access tokens live only in React memory, expire after two hours, and are cleared on sign out or reload. This is a local prototype; production requires HTTPS, secure session lifecycle and monitoring.
- The base requirements take priority. Charts, pagination, Docker, Redis, doctor roles and background jobs are left out intentionally.
- Before real deployment, add password reset, audit/retention policy, a production rate-limit store and review for healthcare privacy requirements. No medical guidance is provided.
