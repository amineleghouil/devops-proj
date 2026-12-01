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
