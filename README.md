# eco_tracker1

Eco Tracker is a web-based sustainability platform that helps users monitor their carbon footprint, electricity consumption, water usage, and waste management while encouraging eco-friendly habits through environmental insights and analytics.

## Setup

1. Create a Supabase project and open its SQL Editor.
2. Run [`supabase/schema.sql`](./supabase/schema.sql) to create the user and environmental-record tables.
3. Create a local `.env` file. Set `SUPABASE_URL` to the Project URL shown in Supabase Project Settings > API (it looks like `https://<project-ref>.supabase.co`) and `SUPABASE_SERVICE_ROLE_KEY` to that same project's **service_role** key. Replace `SESSION_SECRET` with a long random value. The project URL must be real, not a value such as `your_project_id.supabase.co`. Never put the service-role key in browser code or commit `.env`.
4. Install dependencies and start the server:

   ```powershell
   npm install
   npm start
   ```

5. Open `http://localhost:3000`.

If registration reports `getaddrinfo ENOTFOUND`, the configured project hostname cannot be resolved. Verify `SUPABASE_URL` in `.env`, check that your terminal or hosting environment does not override it with another placeholder value, and restart the server after correcting it.

The Express server serves the existing `templetes` directory, handles session-based authentication, and connects to Supabase using the server-only service-role key. Registration stores bcrypt password hashes. All environmental data APIs scope records to the signed-in user; administrator endpoints check the user's database role.

To grant an account administrator access, register it normally and then update its role in Supabase SQL Editor:

```sql
update public.users set role = 'admin' where email = 'admin@example.com';
```

## Frontend/API connections

The browser submits same-origin JSON requests, so session cookies are sent automatically:

| Frontend behavior | API |
| --- | --- |
| Create account / sign in / sign out | `POST /api/register`, `POST /api/login`, `POST /api/logout` |
| Load and update the profile | `GET /api/me`, `PUT /api/profile` |
| Save category records | `POST /api/carbon`, `/api/electricity`, `/api/water`, `/api/waste` |
| Dashboard totals and activity list | `GET /api/dashboard`, `GET /api/history` |
| Admin statistics, users, and records | `GET /api/admin/summary`, `/api/admin/users`, `/api/admin/records` |

This setup uses Express's in-memory session store, which is suitable only for local development. Use a persistent session store and HTTPS before deploying to multiple server instances or production. On Render, set `NODE_ENV=production`; the app trusts Render's single proxy hop so secure session cookies work over HTTPS.
