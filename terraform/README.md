# Render deployment with Terraform

Terraform manages the two Render services that run the application in production. MongoDB Atlas is created by hand and stays outside Terraform. Render deploys automatically from the `main` branch; Terraform owns the service configuration (names, region, plan, build settings, environment variables, routes).

```mermaid
flowchart LR
    TF[Terraform<br/>main.tf + variables.tf] -->|Render API| API[Web service<br/>devops-proj-2<br/>Docker, free, oregon]
    TF -->|Render API| FE[Static site<br/>gestion-rh-frontend<br/>free, global CDN]
    GH[GitHub main branch] -->|auto-deploy on push| API
    GH -->|auto-deploy on push| FE
    FE -->|VITE_API_URL /api| API
    API -->|MONGO_URI| DB[(MongoDB Atlas<br/>managed by hand)]
    API -->|GROQ_API_KEY| AI[Groq API<br/>HR assistant]
```

## What Terraform manages

| Resource | Render name | Type | Details | Live URL |
| --- | --- | --- | --- | --- |
| `render_web_service.api` | `devops-proj-2` | Web service (Docker) | Free plan, region `oregon`, image `backend/Dockerfile.render` built from the repository root, health check `/health`, branch `main`, auto-deploy | https://devops-proj-2.onrender.com |
| `render_static_site.frontend` | `gestion-rh-frontend` | Static site | `frontend/`, `npm ci && npm run build`, publishes `dist`, rewrite `/*` → `/index.html`, branch `main`, auto-deploy | https://gestion-rh-frontend-z76l.onrender.com |

Both services belong to the Render project environment **Production**.

Environment variables set by Terraform (values are never stored in Git):

| Service | Variables |
| --- | --- |
| Backend | `NODE_ENV`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (the frontend URL), `AI_EMBEDDED`, `GROQ_API_KEY`, `GROQ_MODEL` |
| Frontend | `NODE_VERSION`, `SKIP_INSTALL_DEPS`, `VITE_API_URL` (the backend URL + `/api`) |

## Files

- `main.tf`: the Render provider, the two resources above and the outputs `api_url` and `frontend_url`.
- `variables.tf`: inputs. Their defaults match the live services, so a plain `terraform plan` needs only the secrets:

| Variable | Default | Notes |
| --- | --- | --- |
| `repository_url` | `https://github.com/amineleghouil/devops-proj` | Repository connected to Render |
| `repository_branch` | `main` | Branch Render deploys |
| `render_region` | `oregon` | Changing it recreates the backend |
| `api_service_name` | `devops-proj-2` | |
| `frontend_service_name` | `gestion-rh-frontend` | |
| `render_environment_id` | `evm-dc7fsmu7bikc73ccuhdg` | The Production environment |
| `api_url` | empty | Set to the backend URL so the frontend gets `VITE_API_URL` |
| `groq_model` | `openai/gpt-oss-120b` | |
| `mongo_uri`, `jwt_secret`, `groq_api_key` | none | **Secrets**; pass them as `TF_VAR_*` environment variables |

- `.terraform.lock.hcl`: pins the `render-oss/render` provider (`~> 1.9.1`) with checksums for macOS and Linux.
- `terraform.tfstate`: local state, **git-ignored** (see [State and secrets](#state-and-secrets)).

## Prerequisites

- Terraform 1.5 or later, or Docker with the official image (no installation needed):

  ```sh
  alias terraform='docker run --rm -it -v "$PWD:/w" -w /w -e RENDER_API_KEY -e RENDER_OWNER_ID -e TF_VAR_mongo_uri -e TF_VAR_jwt_secret -e TF_VAR_groq_api_key -e TF_VAR_api_url hashicorp/terraform:1.9'
  ```

- A Render API key (Render → Account Settings → API Keys) and the workspace owner ID (`tea-…`, shown in the Render dashboard URL or by `GET https://api.render.com/v1/owners`).
- The MongoDB Atlas connection string with the `gestion_rh` database name, the JWT secret and the Groq API key.

Set them in your terminal only. Never commit them or paste them into chat or tickets.

```sh
cd terraform
export RENDER_API_KEY='your-render-api-key'
export RENDER_OWNER_ID='your-owner-id'
export TF_VAR_mongo_uri='mongodb+srv://USER:PASSWORD@CLUSTER/gestion_rh?retryWrites=true&w=majority'
export TF_VAR_jwt_secret="$(openssl rand -hex 32)"   # or the value already set on Render
export TF_VAR_groq_api_key='your-groq-api-key'
export TF_VAR_api_url='https://devops-proj-2.onrender.com'
```

Use the same `TF_VAR_jwt_secret` as the one already on Render; a new value logs every user out.

## Everyday use

```sh
terraform init
terraform fmt -check
terraform validate
terraform plan
```

With the live services unchanged, the plan ends with:

```
No changes. Your infrastructure matches the configuration.
```

To change something (for example a variable or a build setting), edit the `.tf` files, run `terraform plan`, read the diff, then `terraform apply`. `terraform output` prints the two URLs.

CI runs `terraform fmt -check`, `terraform init -backend=false` and `terraform validate` on every push and pull request (job `terraform` in `.github/workflows/ci.yml`).

## How the existing services came under Terraform

The services were first created in the Render dashboard, then imported so Terraform manages them instead of creating duplicates:

```sh
terraform import render_web_service.api srv-dc7gntmc6qcc73daoad0
terraform import render_static_site.frontend srv-dc7gqge1egvs73bcr1dg
```

The configuration was then aligned with the live values (service names, region `oregon`, the Production environment, Dockerfile path) until `terraform plan` showed **0 to add, 0 to destroy** and only intended updates (`CLIENT_URL`, `SKIP_INSTALL_DEPS`, branch `main`). After those were applied, the plan shows no changes.

## Starting from zero (new Render account)

Remove the defaults that point at the existing services (`api_service_name`, `render_environment_id`, or set it to `null`), then:

1. Connect the GitHub repository to the Render workspace and push `main`.
2. In Atlas, create a free cluster, a database user limited to `gestion_rh`, and allow network access from `0.0.0.0/0`. Render's free services have no fixed outbound IP; for this academic demo the database relies on a strong, database-scoped password and synthetic data.
3. `terraform apply` without `TF_VAR_api_url`: this creates both services, but the frontend is built without an API URL.
4. `export TF_VAR_api_url="$(terraform output -raw api_url)"`, then `terraform apply` again: the static site rebuilds and calls the backend.
5. Seed the demo data from the project root, as described in the main [README](../README.md) (`backend/scripts/seedDemo.js`, then `backend/scripts/seedPresentation.js` with `ALLOW_REMOTE_PRESENTATION_SEED=true`).

## Known issue: provider bug with free web services

Render Terraform provider v1.9.1 has an open issue where updating a **free** web service fails with `maintenance mode can only be configured for non-free tier services`: https://github.com/render-oss/terraform-provider-render/issues/80.

In this project the static site updated normally, and the backend update was refused. Workaround used:

1. Make the same change on the backend in the Render dashboard or through the Render API (here: branch → `main` and adding `CLIENT_URL`).
2. Resync Terraform's state and check that the code and Render agree:

   ```sh
   terraform apply -refresh-only
   terraform plan    # No changes
   ```

Never switch to a paid plan or destroy the service to get around this error.

## State and secrets

- `terraform.tfstate` is stored locally and is git-ignored (`*.tfstate`, `*.tfvars` in `.gitignore`). It contains the secrets in plain text even though the variables are marked `sensitive`.
- Keep a private backup of it. Without it, Terraform no longer knows it manages the services (they can be imported again as shown above).
- If a key or password leaks, rotate it at its source (Render, Groq, Atlas), update the `TF_VAR_*` value and run `terraform apply`.

## Presentation demo (about 2 minutes)

1. Open `main.tf` and walk through the two resources and the environment variables.
2. Run `terraform plan`: "No changes. Your infrastructure matches the configuration." The code describes exactly what runs on Render.
3. Show the `terraform` job passing in GitHub Actions (format and validation on every push).
4. Optional: change a harmless value (for example `NODE_VERSION = "22"` → `"22.12"` on the static site), run `terraform plan` to show a one-line diff, then revert the change without applying.

## Free-tier limits

- The backend sleeps after 15 minutes without traffic; the first request then takes 30–60 seconds. The `Keep Render API awake` workflow (`.github/workflows/keep-alive.yml`) pings `/health` every 10 minutes to prevent this.
- Free instances share 750 hours a month per workspace, enough for one always-on service.
- Free services block outgoing SMTP ports, so activation and password-reset emails need another provider.
- See https://render.com/docs/free.
