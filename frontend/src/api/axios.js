import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});


// Intercepteur de réponses : gère l'expiration du token
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Ne pas rediriger si la requête concerne la connexion ou si l'on est déjà sur la page de login
    const url = error.config?.url || "";
    const isAuthRoute =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/forgot-password") ||
      url.includes("/auth/reset-password");
    const isLoginPage = typeof window !== "undefined" && window.location.pathname === "/login";

    if (error.response && error.response.status === 401 && !isAuthRoute && !isLoginPage) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.replace("/login");
    }
    return Promise.reject(error);
  }
);
export default api;
