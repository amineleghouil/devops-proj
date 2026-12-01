terraform {
  required_version = ">= 1.5.0"

  required_providers {
    render = {
      source  = "render-oss/render"
      version = "~> 1.9.1"
    }
  }
}

# Set RENDER_API_KEY and RENDER_OWNER_ID in your environment.
provider "render" {}

resource "render_web_service" "api" {
  name              = var.api_service_name
  plan              = "free"
  environment_id    = var.render_environment_id
  region            = var.render_region
  health_check_path = "/health"

  runtime_source = {
    docker = {
      repo_url        = var.repository_url
      branch          = var.repository_branch
      auto_deploy     = true
      context         = "."
      dockerfile_path = "backend/Dockerfile.render"
    }
  }

  env_vars = {
    NODE_ENV     = { value = "production" }
    MONGO_URI    = { value = var.mongo_uri }
    JWT_SECRET   = { value = var.jwt_secret }
    CLIENT_URL   = { value = render_static_site.frontend.url }
    AI_EMBEDDED  = { value = "true" }
    GROQ_API_KEY = { value = var.groq_api_key }
    GROQ_MODEL   = { value = var.groq_model }
  }
}

resource "render_static_site" "frontend" {
  name           = var.frontend_service_name
  environment_id = var.render_environment_id
  repo_url       = var.repository_url
  branch         = var.repository_branch
  root_directory = "frontend"
  build_command  = "npm ci && npm run build"
  publish_path   = "dist"
  auto_deploy    = true

  env_vars = {
    NODE_VERSION      = { value = "22" }
    SKIP_INSTALL_DEPS = { value = "true" }
    VITE_API_URL      = { value = var.api_url == "" ? "" : "${trimsuffix(var.api_url, "/")}/api" }
  }

  routes = [{
    type        = "rewrite"
    source      = "/*"
    destination = "/index.html"
  }]
}

output "frontend_url" {
  value = render_static_site.frontend.url
}

output "api_url" {
  value = render_web_service.api.url
}
