# Whisprr admin

The app for administrators. See the [main README](../README.md) for setup and limitations.

- Create the first administrator with `npm run create-admin` in `server`. The API cannot create one.
- `src/lib/api.ts` holds all API calls.
- `NEXT_PUBLIC_API_URL` sets the API address. The default is `http://localhost:5000/api`.
- Run it on port 3001: `npm run dev -- --port 3001`. The server allows that address by default.
