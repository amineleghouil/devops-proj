export function getSession() {
  const token = localStorage.getItem("token");
  let user = null;

  try {
    const raw = localStorage.getItem("user");
    user = raw ? JSON.parse(raw) : null;
  } catch {
    user = null;
  }

  const isAuthenticated = Boolean(token && user && user.role && user.status === "active");
  const role = (user?.role || "").toLowerCase().trim();
  const isAdmin = role === "admin";
  const status = user?.status || null;

  return { token, user, isAuthenticated, role, isAdmin, status };
}

export function getDefaultPath() {
  const { isAuthenticated } = getSession();
  return isAuthenticated ? "/dashboard" : "/";
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

export const ADMIN_ONLY_PATHS = [
  "/employees",
  "/departments",
  "/positions",
  "/contracts",
  "/evaluations",
  "/documents",
];

export const AUTH_PATHS = [
  "/dashboard",
  "/leaves",
  "/absences",
  "/suggestions",
  "/settings",
  ...ADMIN_ONLY_PATHS,
];
