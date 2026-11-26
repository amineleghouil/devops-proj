import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getSession, ADMIN_ONLY_PATHS } from "./auth/session";

const ProtectedRoute = ({ allowedRoles }) => {
  const location = useLocation();
  const { isAuthenticated, role } = getSession();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const needsAdmin = Boolean(allowedRoles) || ADMIN_ONLY_PATHS.includes(location.pathname);
  const roles = allowedRoles || ["admin"];

  if (needsAdmin && !roles.includes(role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
