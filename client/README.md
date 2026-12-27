# Whisprr client

The app for users and counsellors. See the [main README](../README.md) for setup and limitations.

- `src/app`: pages. `(auth)` is sign-in, `(main)` is for users, `counselor` is for counsellors.
- `src/components`: views that the user and counsellor pages share.
- `src/components/safety`: prototype notice, helplines and crisis banner.
- `src/lib/api.ts`: all API calls. Components do not call the API in another way.
- `src/lib/crisis-contacts.ts`: helpline numbers. Keep them the same as in the server.

`NEXT_PUBLIC_API_URL` sets the API address. The default is `http://localhost:5000/api`.
