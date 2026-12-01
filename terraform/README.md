# Render and MongoDB Atlas deployment

This academic demo uses one free Render static site, one free Render web service, and a manually created free MongoDB Atlas cluster. The backend image includes the HR assistant, so it does not expose a separate AI service. It does not create a database or deploy Docker Compose to Render. Complete the steps in order. Keep the local Docker stack separate from the cloud database.

## Prerequisites

1. Install Terraform (1.5 or later); see https://developer.hashicorp.com/terraform/install. Connect your GitHub repository to your Render workspace and push the deployment changes to the branch you intend to deploy. The default repository is `amineleghouil/devops-proj`; verify Render is connected to that repository.
2. Create a free Atlas cluster and a dedicated database user. Add your own current IP temporarily to the Atlas network access list for seeding. Add the backend service's shared outbound CIDR ranges from Render's service **Connect > Outbound** panel once the service exists. Before those ranges are available, the first deploy can fail its database health check; after allowlisting them, redeploy. See https://render.com/docs/outbound-ip-addresses. Render's ranges are shared with other customers, so use a strong, database-scoped Atlas user and synthetic data.
3. Get the Atlas driver connection string and use `gestion_rh` as the database name. URL-encode special characters in the database password. Create a Render API key, find your workspace owner ID, and have your Groq API key ready. Never commit them or paste them into chat.

## Configure and deploy

From this directory, set these environment variables in your terminal. Use your own values; the Atlas string includes the database username and password. `TF_VAR_jwt_secret` must be a long, random secret (for example, generate one using `openssl rand -hex 32`). Keep these values private.

```sh
export RENDER_API_KEY='your-render-api-key'
export RENDER_OWNER_ID='your-render-owner-id'
export TF_VAR_mongo_uri='mongodb+srv://USER:PASSWORD@CLUSTER/gestion_rh?retryWrites=true&w=majority'
export TF_VAR_jwt_secret='your-long-random-secret'
export TF_VAR_groq_api_key='your-groq-api-key'
terraform init
terraform fmt -check
terraform validate
terraform plan
```

Inspect the plan: the web service must be `free` and there must be no paid resources. Once the repository is connected and pushed, apply it:

```sh
terraform apply
```

The initial frontend build has no API URL. After the first apply, configure the API URL and apply again. This updates the static site, which rebuilds with the correct URL:

```sh
export TF_VAR_api_url="$(terraform output -raw api_url)"
terraform plan
terraform apply
```

Use `terraform output -raw frontend_url` to find the site. The backend receives that frontend URL as `CLIENT_URL` on initial creation. If the backend failed to start before its Render outbound ranges were added to Atlas, trigger a redeploy in the Render dashboard after updating the Atlas access list.

Run the demo seed once from the project root, using a unique email and password for the cloud demo:

```sh
cd ../backend
export MONGO_URI="$TF_VAR_mongo_uri"
export DEMO_ADMIN_EMAIL='admin@example.test'
export DEMO_ADMIN_PASSWORD='choose-a-demo-password'
npm ci
node scripts/seedDemo.js
```

The admin seed preserves existing records and will not reset an existing password. To add the five fictional presentation accounts after the admin exists, use the same terminal session and cloud demo database:

```sh
export DEMO_EMPLOYEE_PASSWORD='choose-a-separate-demo-password'
export ALLOW_REMOTE_PRESENTATION_SEED=true
node scripts/seedPresentation.js
unset ALLOW_REMOTE_PRESENTATION_SEED
```

The presentation seed requires the `gestion_rh` database name, fails on identity collisions, and does not modify existing records. It only allows an Atlas SRV URI when the explicit opt-in is set. Keep passwords and connection strings out of Git and shared terminals. Remove your local IP from the Atlas allowlist when it is no longer needed. Visit the frontend and log in with the demo credentials. Render can redeploy automatically on Git pushes; the GitHub Actions tests run independently and do not gate deployment.

The backend calls Groq directly for assistant questions and sends no MongoDB records to it. `TF_VAR_groq_model` can override the default model. Never commit the Groq key.

Terraform's local state contains secrets in plaintext even when inputs are marked sensitive. Never commit, share, or upload the state or saved plan files; protect the machine and keep a secure backup of the state. If credentials are compromised, rotate them. Review any plan before applying; destroying resources removes the Render services but not the separately managed Atlas cluster.

## Free-tier limitations

The API sleeps after inactivity, so startup can take about a minute. The in-process attendance cron does not run while the API sleeps. Free Render services block common SMTP ports, so email activation and password reset need a compatible alternative. Monitor usage to avoid exceeding included build and bandwidth limits; paid overages can apply if a payment method is present. See https://render.com/docs/free.

The Render Terraform provider v1.9.1 has an open issue where updates to free web services can fail with a maintenance-mode error, even when maintenance mode is not configured: https://github.com/render-oss/terraform-provider-render/issues/80. The two-step setup above avoids updating the backend just to connect the frontend. If a later backend configuration update hits this issue, do not switch to a paid plan or destroy the service automatically; check the issue for a fixed provider or update the affected settings in Render and reconcile Terraform deliberately.
