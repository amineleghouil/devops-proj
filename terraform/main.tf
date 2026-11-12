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
  name              = "gestion-rh-api"
  plan              = "free"
  region            = var.render_region
  health_check_path = "/health"

  runtime_source = {
    docker = {
      repo_url        = var.repository_url
      branch          = var.repository_branch
      auto_deploy     = true
      context         = "./backend"
      dockerfile_path = "./backend/dockerfile"
    }
  }

  env_vars = {
    NODE_ENV   = { value = "production" }
    MONGO_URI  = { value = var.mongo_uri }
    JWT_SECRET = { value = var.jwt_secret }
    CLIENT_URL = { value = render_static_site.frontend.url }
  }
}

