# Server scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `setup.js` | `npm run setup` | Creates folders and a `.env` file with random secrets |
| `createAdmin.js` | `npm run create-admin` | Creates an administrator from `ADMIN_USERNAME` and `ADMIN_PASSWORD` (12 characters or more) |
| `seedDatabase.js` | `npm run seed` | Adds synthetic data |
| `seedDatabase.js` | `npm run seed:clear` | **Deletes all data**, then adds synthetic data |

The seed script stops if `MONGODB_URI` is not a local database.
All seeded people, messages and resources are synthetic.
Seeded usernames include `admin1`, `counselor1` and `user1`.
The script prints one random password for all of them. Set `SEED_PASSWORD` to choose it.
