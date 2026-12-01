# Gestion RH

An academic HR management application with a React frontend, an Express API, and MongoDB. Docker Compose runs the complete application locally; GitHub Actions checks the backend tests, frontend build, and container builds.

## Prerequisites

- Docker with the Compose plugin.
- Ports 8080 available, or choose a different `APP_PORT` in `.env`.

## Start the demonstration

1. Copy `.env.example` to `.env` and change `JWT_SECRET` and `DEMO_ADMIN_PASSWORD`. The example values are for local development only. Set `CLIENT_URL` to the browser-facing URL if you change the port or host.
2. Start the stack:

   ```sh
   docker compose up -d --build --wait
   ```

3. Create the synthetic demo data explicitly:

   ```sh
   docker compose exec backend node scripts/seedDemo.js
   ```

4. Open <http://localhost:8080> and sign in using `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD` from `.env`. The seed also adds a demo department, position, and employee. Running it again leaves existing records and credentials unchanged; changing the password in `.env` does not reset an existing account.

Use `docker compose ps` to check health, `docker compose logs -f` to inspect logs, and `docker compose down` to stop the stack. MongoDB data remains in the named volume across restarts. `docker compose down -v` deletes that volume and its data.

The MongoDB service is internal to Compose and has no authentication; this setup is intended for local academic demonstrations, not direct production deployment. Attendance geolocation and IP rules are application defaults and may mark a demonstration clock-in as anomalous.

## Email and backup

Activation and password-reset emails require `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_SERVICE` in `.env`. Without SMTP credentials those email-dependent flows cannot send messages. Set `CLIENT_URL` to the URL recipients will use.

The archive in `mongo-backup/gestion_rh.archive` is not imported automatically and may contain real data. To restore it intentionally, first back up any existing database, inspect the archive and MongoDB tools compatibility, then follow MongoDB's `mongorestore` instructions. A restore can overwrite or conflict with existing records.

## Development and tests

With Node.js 22 installed, run `npm ci` in both `backend` and `frontend`. Set `MONGO_URI` and `JWT_SECRET` for the backend, then run `npm run dev` in each directory. Vite proxies `/api` to `localhost:5000` during development.

Run backend tests with `npm test` in `backend`, using a dedicated test database via `MONGO_URI` and a test `JWT_SECRET`; tests must not point at data you need. Run `npm run build` in `frontend` to verify the frontend. The GitHub Actions workflow provides its own MongoDB service and performs both checks plus container builds.

Terraform and automated deployment are future phases: choose a hosting provider, budget, registry, and Terraform state storage before implementing them.
