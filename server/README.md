# Whisprr server

The REST API and Socket.IO server. See the [main README](../README.md) for setup and limitations.

## Structure

- `src/config`: environment variables, database and helplines.
- `src/routes`: URLs, with the access rule for each route.
- `src/controllers`: requests and responses.
- `src/services`: sign-in, messages, crisis phrases, alerts and chatbot.
- `src/models`: Mongoose schemas.
- `src/middleware`: authentication, rate limits, validation, uploads and errors.
- `scripts`: setup, administrator creation and synthetic data.
- `tests`: Jest tests against a local MongoDB.
- `evaluation`: synthetic data, scripts and results for the [evaluation](evaluation/README.md).

## API

All paths start with `/api`. A request needs `Authorization: Bearer <token>`, except where the table says "public".

| Path | Purpose | Access |
| --- | --- | --- |
| `/auth` | Register, sign in, profile, password | Register, sign-in and token refresh are public |
| `/messages` | Private messages and conversations | Signed-in users |
| `/groups` | Groups and group messages | The list is public, messages need membership |
| `/counselors` | Counsellor list and applications | The list is public, approval needs an administrator |
| `/resources` | Resource library | Public resources are public, approval needs an administrator |
| `/notifications` | Notifications of the user | Signed-in users |
| `/chatbot` | Chatbot replies | Signed-in users |
| `/moderation` | Alerts, reports, blocks, flagged messages | Helplines are public, flagged messages need an administrator or an approved counsellor |
| `/calls` | Call signalling, no user interface | Signed-in users |
| `/admin` | Users, reports, statistics | Administrators |

Errors have the form `{ "error": "text" }`.
`GET /health` shows if the server runs.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run setup` | Create `.env` with random secrets |
| `npm run create-admin` | Create an administrator from `ADMIN_USERNAME` and `ADMIN_PASSWORD` |
| `npm run seed` | Add synthetic data to a local database |
| `npm run seed:clear` | **Delete all data** in the local database, then add synthetic data |
| `npm run dev` / `npm start` | Start the server |
| `npm test` / `npm run lint` | Run the checks |

Tests accept a local `MONGODB_URI_TEST` only, because they delete data.
