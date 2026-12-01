variable "repository_url" {
  description = "GitHub repository connected to the Render workspace."
  type        = string
  default     = "https://github.com/amineleghouil/devops-proj"
}

variable "repository_branch" {
  description = "Branch Render deploys automatically."
  type        = string
  default     = "main"
}

variable "render_region" {
  description = "Render backend region (cannot be changed in place; changing it recreates the service)."
  type        = string
  default     = "oregon"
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

variable "groq_api_key" {
  description = "Groq API key for the HR guide assistant."
  type        = string
  sensitive   = true
}

variable "groq_model" {
  description = "Groq model used by the assistant."
  type        = string
  default     = "openai/gpt-oss-120b"
}

variable "api_service_name" {
  description = "Name of the Render web service running the API."
  type        = string
  default     = "devops-proj-2"
}

variable "frontend_service_name" {
  description = "Name of the Render static site serving the frontend."
  type        = string
  default     = "gestion-rh-frontend"
}

variable "render_environment_id" {
  description = "Render project environment the services belong to (null to leave them outside any project)."
  type        = string
  default     = "evm-dc7fsmu7bikc73ccuhdg"
}
