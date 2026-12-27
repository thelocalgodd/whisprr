# Whisprr

Whisprr is a third-year student prototype for pseudonymous peer support.

> **Whisprr is not a counselling service or an emergency service.**
> It has no clinical validation. Nobody watches it all the time.
> Do not use it with real users or real personal data.
> In Ghana, call the Mental Health Authority on **0800 678 678** or **112** for an emergency.

## What it does

- Accounts with a username and a password. It asks for no name, email address or phone number.
- Private chats with counsellors that an administrator approved.
- Support groups and a resource library.
- An automated chatbot. It uses an AI service only if the server has a key.
- A crisis phrase check that shows helplines and saves an alert for administrators.
- An admin app for users, counsellor applications and flagged messages.

## Architecture

| Folder | Purpose | Stack | Local port |
| --- | --- | --- | --- |
| [client](client) | App for users and counsellors | Next.js 15, React 19, Tailwind 4 | 3000 |
| [admin](admin) | App for administrators | Next.js 15, React 19, Tailwind 4 | 3001 |
| [server](server) | REST API and Socket.IO | Express 4, Mongoose 9, MongoDB | 5000 |

```text
client ──┐
         ├── HTTP ──> server ──> MongoDB
admin ───┘              └──────> Groq API (optional, chatbot only)
```

The browser apps never receive a secret. The server makes all AI calls.
The browser apps ask the server for new messages every 4 seconds.
The server also has Socket.IO events, but the browser apps do not use them.

## Setup

You need Node.js 20.19 or later and a local MongoDB server.

```bash
npm install

cd server
npm run setup          # creates server/.env with random secrets
ADMIN_USERNAME=localadmin ADMIN_PASSWORD='choose-12-or-more' npm run create-admin
npm run seed           # optional synthetic data, local databases only
npm run dev            # http://localhost:5000
```

In a second and a third terminal:

```bash
npm run dev -w client                  # http://localhost:3000
npm run dev -w admin -- --port 3001    # http://localhost:3001
```

The server does not start if a required variable is missing.
[server/.env.example](server/.env.example) lists all variables.
To use a different API address, copy `.env.example` to `.env.local` in `client` and `admin`.

## Checks

```bash
npm test -w server     # needs a local MongoDB; deletes its test databases
npm run lint -w server && npm run lint -w client && npm run lint -w admin
npm run build -w client && npm run build -w admin
```

## Privacy and the encryption trade-off

Whisprr encrypts message text with AES-256-GCM before it stores it.
**This is not end-to-end encryption.** The server holds the key and can read messages.

End-to-end encryption would stop the server from reading text.
Then the server could not find crisis phrases or show flagged messages to moderators.
It would also need key management on each device. That change is too large for this prototype.

- Administrators and approved counsellors can read flagged messages.
- A message is flagged if a user reports it or if it has a crisis phrase.
- The sender does not see who reported a message. Counsellors do not see reports about themselves.
- MongoDB deletes messages after 30 days.
- With a Groq key, chatbot text goes to Groq, a third party. Whisprr does not store it.

## Known limitations

**Safety**

- The crisis detector is a list of phrase rules for English and Pidgin. On held-out synthetic text it missed 64 of 90 crisis sentences, and all indirect ones. See the [evaluation](server/evaluation/README.md).
- It also reacts to text that is not a crisis: 11 of 90 other sentences in the same test.
- It does not check group names, session titles or resource text.
- Alerts wait in the admin app. Nobody receives a call, a text message or an email.
- Approval of a counsellor is a manual decision. There is no identity, licence or background check.
- A block stops private messages only. Blocked people still see each other in shared groups.
- A report covers one message. The browser app has no report for a user or a group.

**Privacy and security**

- Accounts are pseudonymous, not anonymous. Message content, IP addresses and times can identify a person.
- Usernames, times, group membership, profiles and notifications are not encrypted.
- Verification documents are stored without encryption.
- The browser keeps the access token in `localStorage`. A script injection could read it.
- Sign-out removes the token from the browser. The token stays valid on the server for up to one day.
- There is no password recovery.
- There is no change of encryption key. Messages from versions before AES-256-GCM are not readable.

**Functions**

- Private groups have no invitations. Groups that need approval accept no new members.
- Voice calls have no user interface. The API part has no media server.
- `npm audit` reports `next` and the `postcss` copy inside it. The fix needs Next.js 16.

## Secrets

Never commit `.env` files.
Early commits contained database credentials. The author replaced them and removed them from the Git history.

## Paper

[paper/whisprr.pdf](paper/whisprr.pdf) describes the design, the safety analysis and the evaluation. [paper/web](paper/web) has the web page.
`paper/build.sh` builds both from `paper/whisprr.tex`. It needs tectonic, pandoc 3 and poppler.
