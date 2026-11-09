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

