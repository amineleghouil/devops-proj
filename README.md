# Gestion RH

An academic HR management application with a React frontend, an Express API, MongoDB, and a separate AI service. Docker Compose runs all four containers locally; GitHub Actions checks the backend and AI tests, frontend build, and container builds.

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

## Presentation data

The presentation seed adds five fictional employee accounts, departments, positions, contracts, leave requests and attendance examples. It inserts missing demo records only and stops if a demo email, employee number or department name belongs to an existing record. It does not update existing passwords. By default it targets only the local Docker database and requires an active demo admin:

```sh
# Set a local demo password of at least 10 characters; do not commit it.
export DEMO_EMPLOYEE_PASSWORD='choose-a-local-demo-password'
docker compose exec -e DEMO_EMPLOYEE_PASSWORD backend node scripts/seedPresentation.js
```

The script prints the five `example.test` login addresses. Use the password set above for newly created demo employees. Running the script again leaves existing records unchanged. Dates are relative to the first run; they are not refreshed by later runs. The data is fictional. The local run writes only to the local MongoDB volume. Cloud seeding requires the explicit opt-in described in the Render deployment guide.

## Email and backup

Activation and password-reset emails require `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_SERVICE` in `.env`. Without SMTP credentials those email-dependent flows cannot send messages. Set `CLIENT_URL` to the URL recipients will use.

The archive in `mongo-backup/gestion_rh.archive` is not imported automatically and may contain real data. To restore it intentionally, first back up any existing database, inspect the archive and MongoDB tools compatibility, then follow MongoDB's `mongorestore` instructions. A restore can overwrite or conflict with existing records.

## HR guide assistant

The authenticated **Assistant RH** page answers questions using a small, curated application guide in `ai/knowledge/hr-guide.json`. The backend authenticates users and forwards questions to the AI container, which retrieves guide sections and sends them with the question to Groq. It does not search employee records or uploaded documents. Avoid submitting confidential or personal information. It may be wrong and cannot determine company policy or leave balances.

To enable it locally, set `GROQ_API_KEY` in the ignored root `.env` file and run `docker compose up -d --build`. `GROQ_MODEL` is optional and defaults to `openai/gpt-oss-120b`; set it to `openai/gpt-oss-20b` if your Groq account or rate limits require it. The key is supplied only to the AI container. Questions without matching guide sections receive a local fallback, while a missing key produces a configuration message. Tests mock Groq, so CI does not need a real API key or call the external service. The AI service is reachable only inside the Compose network; if it is unavailable, the rest of the application can still run.

## Development and tests

With Node.js 22 installed, run `npm ci` in both `backend` and `frontend`. Set `MONGO_URI` and `JWT_SECRET` for the backend, run `npm run dev` in each directory, and run `npm start` in `ai` with `GROQ_API_KEY` in its environment. The backend defaults to the AI service at `http://localhost:5001`; override `AI_SERVICE_URL` if necessary. Vite proxies `/api` to `localhost:5000` during development.

Run backend tests with `npm test` in `backend`, using a dedicated test database via `MONGO_URI` and a test `JWT_SECRET`; tests must not point at data you need. Run `npm test` in `ai` and `npm run build` in `frontend`. GitHub Actions performs these checks plus container builds.

The [Render Terraform configuration](terraform/README.md) deploys the frontend and a backend image that includes the AI assistant. The backend requires a Groq API key in its Render environment; MongoDB Atlas is configured separately.

For a distinction between reconstructed commit dates and actual pull request merges, see the [DevOps project timeline](docs/devops-timeline.md).
