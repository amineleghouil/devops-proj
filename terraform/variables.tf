variable "repository_url" {
  description = "GitHub repository connected to the Render workspace."
  type        = string
  default     = "https://github.com/Amine-Rahmani-19112002/gestion-rh"
}

variable "repository_branch" {
  description = "Branch Render deploys automatically."
  type        = string
  default     = "main"
}

variable "render_region" {
  description = "Render backend region."
  type        = string
  default     = "frankfurt"
}

variable "mongo_uri" {
  description = "MongoDB Atlas connection string including the gestion_rh database name."
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "Random secret for signing login tokens."
  type        = string
  sensitive   = true
}

variable "api_url" {
  description = "Public API URL; set this to the api_url output after the first apply."
  type        = string
  default     = ""
}
